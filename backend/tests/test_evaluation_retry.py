import json
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from backend.business_logic.ai_evaluator import IAIEvaluator, MockAIEvaluator, LocalFallbackEvaluator
from backend.schemas.ai_evaluator import GradingSummary, AIEvaluationResponse
from backend.retry_fallback.service import (
    EvaluationRetryService, JsonAttemptLogger, TransientEvaluationError,
    InvalidEvaluationOutput, EvaluationUnavailable,
)
from backend.main import app
from backend.presentation.auth_dependencies import get_current_user
from backend.presentation.ai_evaluator_routes import get_evaluation_service


DATA = {"diagnosis": "Dokumentasi uji", "treatment": "Tindakan uji", "notes": None}


class PlannedEvaluator(IAIEvaluator):
    def __init__(self, effects):
        self.effects = iter(effects)
        self.calls = 0

    def evaluate(self, data):
        self.calls += 1
        effect = next(self.effects)
        if isinstance(effect, Exception):
            raise effect
        return MockAIEvaluator().evaluate(data) if effect is None else effect


def setup_service(tmp_path, effects, fallback=None):
    primary = PlannedEvaluator(effects)
    delays = []
    path = tmp_path / "attempts.jsonl"
    service = EvaluationRetryService(primary, fallback or LocalFallbackEvaluator(), JsonAttemptLogger(path), delays.append)
    return service, primary, delays, path


def entries(path):
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]


def test_success_first_attempt(tmp_path):
    service, primary, delays, path = setup_service(tmp_path, [None])
    result = service.evaluate(DATA)
    assert result.score == 90 and result.grade == "A"
    assert result.similarity_score == 0.9 and result.source == "primary"
    assert result.attempts == primary.calls == 1 and not delays
    assert entries(path)[0]["status"] == "success"


def test_transient_failure_then_success(tmp_path):
    service, primary, delays, path = setup_service(tmp_path, [TimeoutError("sensitive"), ConnectionError("secret"), None])
    result = service.evaluate(DATA)
    assert result.attempts == primary.calls == 3
    assert delays == [0.5, 1.0] and result.source == "primary"
    assert [e["status"] for e in entries(path)] == ["retryable_failure", "retryable_failure", "success"]
    assert "secret" not in path.read_text() and "sensitive" not in path.read_text()


def test_exhausted_retries_with_fallback_success(tmp_path):
    service, primary, delays, path = setup_service(tmp_path, [TransientEvaluationError("test")] * 4)
    result = service.evaluate(DATA)
    assert result.source == "fallback" and result.fallback_used and result.attempts == 4
    assert result.evaluator == "LocalFallbackEvaluator" and result.score == 90
    assert primary.calls == 4 and delays == [0.5, 1.0, 2.0]
    logs = entries(path)
    assert [e["attempt"] for e in logs[:4]] == [1, 2, 3, 4]
    assert [e["status"] for e in logs[-2:]] == ["fallback_activated", "fallback_success"]
    assert logs[-1]["fallback_active"]
    assert all({"timestamp", "service", "request_id", "attempt", "status", "error", "fallback_active"} <= row.keys() for row in logs)


def test_exhausted_retries_and_failed_fallback(tmp_path):
    service, primary, delays, path = setup_service(tmp_path, [TimeoutError()] * 4, PlannedEvaluator([RuntimeError("private")]))
    with pytest.raises(EvaluationUnavailable):
        service.evaluate(DATA)
    assert primary.calls == 4 and delays == [0.5, 1.0, 2.0]
    assert entries(path)[-1]["status"] == "fallback_failed"
    assert "private" not in path.read_text()


def test_nonretryable_failure(tmp_path):
    service, primary, delays, path = setup_service(tmp_path, [ValueError("test")])
    with pytest.raises(ValueError):
        service.evaluate(DATA)
    assert primary.calls == 1 and not delays
    assert entries(path)[0]["status"] == "non_retryable_failure"


@pytest.mark.parametrize("invalid", [{"grade": "E"}, {"similarity_score": -0.1}, {"similarity_score": 1.1}, {"notes": ""}])
def test_grading_contract_invalid(invalid):
    data = dict(grade="A", similarity_score=0.9, notes="Evaluasi administratif")
    data.update(invalid)
    with pytest.raises(ValidationError):
        GradingSummary.model_validate(data)


def test_invalid_provider_output_no_retry(tmp_path):
    service, primary, delays, path = setup_service(tmp_path, [{"score": 200}])
    with pytest.raises(InvalidEvaluationOutput):
        service.evaluate(DATA)
    assert primary.calls == 1 and not delays
    assert entries(path)[0]["status"] == "invalid_output"


def test_evaluator_polymorphism():
    for evaluator in (MockAIEvaluator(), LocalFallbackEvaluator()):
        result = AIEvaluationResponse.model_validate(evaluator.evaluate(DATA))
        assert result.score == 90 and result.grade == "A"


def test_endpoint_success_and_retry_fallback_with_rbac(tmp_path):
    service, _primary, _delays, _path = setup_service(tmp_path, [TimeoutError()] * 4)
    app.dependency_overrides[get_evaluation_service] = lambda: service
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(role="doctor", id=999, is_active=True)
    try:
        with TestClient(app) as client:
            response = client.post("/api/ai-evaluator/evaluate", json=DATA)
            assert response.status_code == 200
            result = AIEvaluationResponse.model_validate(response.json())
            assert result.source == "fallback" and result.attempts == 4
            assert client.post("/api/ai-evaluator/evaluate", json={}).status_code == 422
            app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(role="staff", id=999, is_active=True)
            assert client.post("/api/ai-evaluator/evaluate", json=DATA).status_code == 403
    finally:
        app.dependency_overrides.pop(get_evaluation_service, None)
        app.dependency_overrides.pop(get_current_user, None)



@pytest.mark.parametrize("data,grade", [
    ({"diagnosis": "abc", "treatment": "abc", "notes": None}, "A"),
    ({"diagnosis": "abc", "treatment": "", "notes": "abc"}, "B"),
    ({"diagnosis": "", "treatment": "abc", "notes": ""}, "C"),
    ({"diagnosis": "", "treatment": "", "notes": ""}, "D"),
])
def test_all_grades_are_reachable(data, grade):
    assert MockAIEvaluator().evaluate(data)["grade"] == grade


def test_endpoint_invalid_provider_output(tmp_path):
    service, primary, delays, _path = setup_service(tmp_path, [{"score": -1}])
    app.dependency_overrides[get_evaluation_service] = lambda: service
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(role="admin", id=999, is_active=True)
    try:
        with TestClient(app) as client:
            response = client.post("/api/ai-evaluator/evaluate", json=DATA)
            assert response.status_code == 502
            assert response.json()["detail"]["code"] == "invalid_evaluation_output"
            assert primary.calls == 1 and not delays
    finally:
        app.dependency_overrides.pop(get_evaluation_service, None)
        app.dependency_overrides.pop(get_current_user, None)
