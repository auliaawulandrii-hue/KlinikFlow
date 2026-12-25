
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from backend.database.connection import get_db

from backend.schemas.visit import (
    VisitCreate,
    VisitUpdate,
    VisitResponse
)

from backend.data_access.visit_repository import VisitRepository
from backend.data_access.registration_repository import RegistrationRepository
from backend.data_access.queue_repository import QueueRepository

from backend.business_logic.visit_service import VisitService

from backend.presentation.auth_dependencies import require_roles
from backend.presentation.queue_websocket import queue_manager


router = APIRouter(
    prefix="/api/visits",
    tags=["Visits"]
)


def get_visit_service(
    db: Session = Depends(get_db)
):
    visit_repository = VisitRepository(db)
    registration_repository = RegistrationRepository(db)
    queue_repository = QueueRepository(db)

    return VisitService(
        visit_repository,
        registration_repository,
        queue_repository
    )


# CREATE VISIT
@router.post(
    "",
    status_code=201,
    response_model=VisitResponse
)
async def create_visit(
    data: VisitCreate,
    service: VisitService = Depends(get_visit_service),
    current_user=Depends(
        require_roles("doctor")
    )
):
    visit = await run_in_threadpool(service.create_visit, data.model_dump())
    await queue_manager.broadcast({"event": "visit_created", "visit_id": visit.id})
    return visit


# GET ALL VISITS
@router.get(
    "",
    response_model=list[VisitResponse]
)
def get_visits(
    service: VisitService = Depends(get_visit_service),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_all_visits()


# GET VISIT BY ID
@router.get(
    "/{visit_id}",
    response_model=VisitResponse
)
def get_visit(
    visit_id: int,
    service: VisitService = Depends(get_visit_service),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_visit(visit_id)


# GET VISIT BY REGISTRATION
@router.get(
    "/registration/{registration_id}",
    response_model=VisitResponse
)
def get_visit_by_registration(
    registration_id: int,
    service: VisitService = Depends(get_visit_service),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_by_registration(registration_id)


# UPDATE VISIT
@router.patch(
    "/{visit_id}",
    response_model=VisitResponse
)
async def update_visit(
    visit_id: int,
    data: VisitUpdate,
    service: VisitService = Depends(get_visit_service),
    current_user=Depends(
        require_roles("admin", "doctor")
    )
):
    update_data = data.model_dump(exclude_unset=True)

    if not update_data:
        return await run_in_threadpool(service.get_visit, visit_id)

    visit = await run_in_threadpool(service.update_visit, visit_id, update_data)
    await queue_manager.broadcast({"event": "visit_updated", "visit_id": visit.id})
    return visit
