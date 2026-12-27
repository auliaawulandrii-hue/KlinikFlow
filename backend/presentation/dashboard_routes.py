from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.business_logic.dashboard_service import DashboardService
from backend.data_access.dashboard_repository import DashboardRepository
from backend.database.connection import get_db
from backend.presentation.auth_dependencies import require_roles
from backend.schemas.dashboard import DashboardSummary


router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user=Depends(require_roles("admin", "doctor", "staff")),
):
    return DashboardService(DashboardRepository(db)).get_summary()
