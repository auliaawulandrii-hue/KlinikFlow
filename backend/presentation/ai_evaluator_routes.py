from fastapi import APIRouter, Depends, HTTPException

from backend.business_logic.ai_evaluator import IAIEvaluator, MockAIEvaluator, LocalFallbackEvaluator
from backend.retry_fallback.service import (
    EvaluationRetryService, InvalidEvaluationOutput, EvaluationUnavailable,
)
from backend.schemas.ai_evaluator import AIEvaluationRequest, AIEvaluationResponse
from backend.presentation.auth_dependencies import require_roles


router = APIRouter(prefix="/api/ai-evaluator", tags=["AI Evaluator"])


def get_evaluation_service() -> EvaluationRetryService:
    # Composition root: a different evaluator can be injected without changing service.
    primary: IAIEvaluator = MockAIEvaluator()
    fallback: IAIEvaluator = LocalFallbackEvaluator()
    return EvaluationRetryService(primary, fallback)


@router.post("/evaluate", response_model=AIEvaluationResponse)
def evaluate_documentation(
    data: AIEvaluationRequest,
    current_user=Depends(require_roles("admin", "doctor")),
    service: EvaluationRetryService = Depends(get_evaluation_service),
):
    try:
        return service.evaluate(data.model_dump())
    except InvalidEvaluationOutput:
        raise HTTPException(status_code=502, detail={
            "code": "invalid_evaluation_output",
            "message": "Format hasil evaluasi tidak valid."
        }) from None
    except EvaluationUnavailable:
        raise HTTPException(status_code=503, detail="Layanan evaluasi belum tersedia.") from None
