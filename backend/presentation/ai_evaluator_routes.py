from fastapi import APIRouter, Depends

from backend.business_logic.ai_evaluator import MockAIEvaluator
from backend.schemas.ai_evaluator import (
    AIEvaluationRequest,
    AIEvaluationResponse
)
from backend.presentation.auth_dependencies import require_roles


router = APIRouter(
    prefix="/api/ai-evaluator",
    tags=["AI Evaluator"]
)

evaluator = MockAIEvaluator()


@router.post(
    "/evaluate",
    response_model=AIEvaluationResponse
)
def evaluate_documentation(
    data: AIEvaluationRequest,
    current_user=Depends(require_roles("admin", "doctor"))
):
    return evaluator.evaluate(data.model_dump())
