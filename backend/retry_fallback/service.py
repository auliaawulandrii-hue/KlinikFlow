"""Bounded retry for read-only evaluation, with privacy-safe JSON Lines logging."""
import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock
from time import sleep
from uuid import uuid4

from pydantic import ValidationError

from backend.business_logic.ai_evaluator import IAIEvaluator
from backend.schemas.ai_evaluator import AIEvaluationResponse


class TransientEvaluationError(Exception):
    """A temporary evaluator/provider failure that can safely be retried."""


class EvaluationUnavailable(Exception):
    """Both safe retry and fallback have failed."""


class InvalidEvaluationOutput(Exception):
    """The evaluator returned data that violates its response contract."""


class JsonAttemptLogger:
    _lock = Lock()

    def __init__(self, path: Path | None = None):
        self.path = path or (Path(__file__).resolve().parents[2] / "logs" / "ai_evaluator.jsonl")

    def record(self, request_id, attempt, status, error=None, fallback=False):
        # Never record exception messages, patient notes, credentials, or request payloads.
        entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "service": "ai_evaluator",
            "request_id": request_id,
            "attempt": attempt,
            "status": status,
            "error": type(error).__name__ if error is not None else None,
            "fallback_active": fallback,
        }
        try:
            with self._lock:
                self.path.parent.mkdir(parents=True, exist_ok=True)
                with self.path.open("a", encoding="utf-8") as file:
                    file.write(json.dumps(entry, ensure_ascii=False) + "\n")
        except OSError:
            logging.getLogger(__name__).warning("Unable to write evaluator attempt log")


class EvaluationRetryService:
    """Run at most four primary attempts. Retry only explicitly temporary errors."""
    MAX_RETRIES = 3
    BASE_DELAY_SECONDS = 0.5
    RETRYABLE = (TransientEvaluationError, TimeoutError, ConnectionError)

    def __init__(self, primary: IAIEvaluator, fallback: IAIEvaluator, logger=None, sleeper=sleep):
        self.primary = primary
        self.fallback = fallback
        self.logger = logger if logger is not None else JsonAttemptLogger()
        self.sleeper = sleeper

    @staticmethod
    def _validate(evaluator, data, source, attempts):
        raw = evaluator.evaluate(data)
        result = AIEvaluationResponse.model_validate(raw)
        return result.model_copy(update={
            "source": source, "attempts": attempts, "fallback_used": source == "fallback"
        })

    def evaluate(self, data):
        request_id = uuid4().hex
        for attempt in range(1, self.MAX_RETRIES + 2):
            try:
                result = self._validate(self.primary, data, "primary", attempt)
            except self.RETRYABLE as exc:
                self.logger.record(request_id, attempt, "retryable_failure", exc)
                if attempt <= self.MAX_RETRIES:
                    self.sleeper(self.BASE_DELAY_SECONDS * 2 ** (attempt - 1))
                continue
            except ValidationError as exc:
                self.logger.record(request_id, attempt, "invalid_output", exc)
                raise InvalidEvaluationOutput("Evaluator output violates its contract") from None
            except Exception as exc:
                self.logger.record(request_id, attempt, "non_retryable_failure", exc)
                raise
            self.logger.record(request_id, attempt, "success")
            return result

        self.logger.record(request_id, attempt, "fallback_activated", fallback=True)
        try:
            result = self._validate(self.fallback, data, "fallback", attempt)
        except Exception as exc:
            self.logger.record(request_id, attempt, "fallback_failed", exc, fallback=True)
            raise EvaluationUnavailable("Evaluation currently unavailable") from None
        self.logger.record(request_id, attempt, "fallback_success", fallback=True)
        return result
