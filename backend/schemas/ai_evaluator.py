from typing import Literal
from pydantic import BaseModel, Field


class AIEvaluationRequest(BaseModel):
    diagnosis: str = Field(min_length=1, max_length=5000)
    treatment: str = Field(min_length=1, max_length=5000)
    notes: str | None = Field(default=None, max_length=5000)


class GradingSummary(BaseModel):
    """Kelengkapan dokumentasi, bukan kemiripan klinis atau akurasi diagnosis."""
    grade: Literal["A", "B", "C", "D"]
    similarity_score: float = Field(ge=0.0, le=1.0)
    notes: str = Field(min_length=1)


class AIEvaluationCheck(BaseModel):
    field: str
    complete: bool
    weight: int = Field(ge=0, le=100)
    message: str


class AIEvaluationResponse(GradingSummary):
    score: int = Field(ge=0, le=100)
    status: str
    checks: list[AIEvaluationCheck]
    summary: str
    disclaimer: str
    evaluator: str
    source: Literal["primary", "fallback"] = "primary"
    attempts: int = Field(default=1, ge=1, le=4)
    fallback_used: bool = False
