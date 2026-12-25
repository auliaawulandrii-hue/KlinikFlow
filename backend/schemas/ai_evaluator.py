from pydantic import BaseModel, Field


class AIEvaluationRequest(BaseModel):
    diagnosis: str = Field(min_length=1, max_length=5000)
    treatment: str = Field(min_length=1, max_length=5000)
    notes: str | None = Field(default=None, max_length=5000)


class AIEvaluationCheck(BaseModel):
    field: str
    complete: bool
    weight: int
    message: str


class AIEvaluationResponse(BaseModel):
    score: int
    status: str
    checks: list[AIEvaluationCheck]
    summary: str
    disclaimer: str
    evaluator: str
