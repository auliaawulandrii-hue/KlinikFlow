
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from backend.database.connection import get_db

from backend.schemas.queue import (
    QueueCreate,
    QueueStatusUpdate,
    QueueResponse
)

from backend.data_access.queue_repository import QueueRepository
from backend.data_access.registration_repository import RegistrationRepository
from backend.data_access.visit_repository import VisitRepository

from backend.business_logic.queue_service import QueueService

from backend.presentation.auth_dependencies import require_roles
from backend.presentation.queue_websocket import queue_manager


router = APIRouter(
    prefix="/api/queues",
    tags=["Queues"]
)


def get_queue_service(
    db: Session = Depends(get_db)
):
    queue_repository = QueueRepository(db)
    registration_repository = RegistrationRepository(db)

    return QueueService(
        queue_repository,
        registration_repository,
        VisitRepository(db)
    )


# CREATE QUEUE
@router.post(
    "",
    status_code=201,
    response_model=QueueResponse
)
async def create_queue(
    data: QueueCreate,
    service: QueueService = Depends(get_queue_service),
    current_user=Depends(
        require_roles("admin", "staff")
    )
):
    queue = await run_in_threadpool(service.create_queue, data.model_dump())
    await queue_manager.broadcast({
        "event": "queue_created",
        "queue_id": queue.id
    })
    return queue


# GET ALL QUEUES
@router.get(
    "",
    response_model=list[QueueResponse]
)
def get_queues(
    service: QueueService = Depends(get_queue_service),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_all_queues()


# GET QUEUE BY ID
@router.get(
    "/{queue_id}",
    response_model=QueueResponse
)
def get_queue(
    queue_id: int,
    service: QueueService = Depends(get_queue_service),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_queue(queue_id)


# GET QUEUES BY SCHEDULE
@router.get(
    "/schedule/{schedule_id}",
    response_model=list[QueueResponse]
)
def get_queues_by_schedule(
    schedule_id: int,
    service: QueueService = Depends(get_queue_service),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_by_schedule(schedule_id)


# UPDATE QUEUE STATUS
@router.patch(
    "/{queue_id}/status",
    response_model=QueueResponse
)
async def update_queue_status(
    queue_id: int,
    data: QueueStatusUpdate,
    service: QueueService = Depends(get_queue_service),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    queue = await run_in_threadpool(service.update_queue_status, queue_id, data.status)
    await queue_manager.broadcast({
        "event": "queue_status_updated",
        "queue_id": queue.id,
        "status": queue.status
    })
    return queue
