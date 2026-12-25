
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from backend.database.connection import get_db

from backend.schemas.schedule import (
    ScheduleCreate,
    ScheduleResponse
)

from backend.data_access.schedule_repository import (
    ScheduleRepository
)

from backend.data_access.doctor_repository import (
    DoctorRepository
)

from backend.business_logic.schedule_service import (
    ScheduleService
)

from backend.presentation.auth_dependencies import (
    require_roles
)


router = APIRouter(
    prefix="/api/schedules",
    tags=["Schedules"]
)


def get_schedule_service(
    db: Session = Depends(get_db)
):
    schedule_repository = ScheduleRepository(db)
    doctor_repository = DoctorRepository(db)

    return ScheduleService(
        schedule_repository,
        doctor_repository
    )


# CREATE SCHEDULE
@router.post(
    "",
    status_code=201,
    response_model=ScheduleResponse
)
def create_schedule(
    data: ScheduleCreate,
    service: ScheduleService = Depends(
        get_schedule_service
    ),
    current_user=Depends(
        require_roles("admin", "staff")
    )
):
    return service.create_schedule(
        data.model_dump()
    )


# GET ALL SCHEDULES
@router.get(
    "",
    response_model=list[ScheduleResponse]
)
def get_schedules(
    service: ScheduleService = Depends(
        get_schedule_service
    ),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_all_schedules()


# GET SCHEDULE BY ID
@router.get(
    "/{schedule_id}",
    response_model=ScheduleResponse
)
def get_schedule(
    schedule_id: int,
    service: ScheduleService = Depends(
        get_schedule_service
    ),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_schedule(schedule_id)


# GET SCHEDULES BY DOCTOR
@router.get(
    "/doctor/{doctor_id}",
    response_model=list[ScheduleResponse]
)
def get_schedules_by_doctor(
    doctor_id: int,
    service: ScheduleService = Depends(
        get_schedule_service
    ),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_schedules_by_doctor(
        doctor_id
    )


# UPDATE SCHEDULE
@router.put(
    "/{schedule_id}",
    response_model=ScheduleResponse
)
def update_schedule(
    schedule_id: int,
    data: ScheduleCreate,
    service: ScheduleService = Depends(
        get_schedule_service
    ),
    current_user=Depends(
        require_roles("admin", "staff")
    )
):
    return service.update_schedule(
        schedule_id,
        data.model_dump()
    )


# DELETE SCHEDULE
@router.delete(
    "/{schedule_id}",
    status_code=204
)
def delete_schedule(
    schedule_id: int,
    service: ScheduleService = Depends(
        get_schedule_service
    ),
    current_user=Depends(
        require_roles("admin")
    )
):
    service.delete_schedule(schedule_id)

    return Response(status_code=204)
