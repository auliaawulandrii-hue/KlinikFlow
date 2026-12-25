
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from backend.database.connection import get_db

from backend.schemas.registration import (
    RegistrationCreate,
    RegistrationUpdate,
    RegistrationResponse
)

from backend.data_access.registration_repository import (
    RegistrationRepository
)

from backend.data_access.repository import PatientRepository

from backend.data_access.schedule_repository import ScheduleRepository

from backend.business_logic.registration_service import (
    RegistrationService
)

from backend.presentation.auth_dependencies import require_roles


router = APIRouter(
    prefix="/api/registrations",
    tags=["Registrations"]
)


def get_registration_service(
    db: Session = Depends(get_db)
):
    registration_repository = RegistrationRepository(db)
    patient_repository = PatientRepository(db)
    schedule_repository = ScheduleRepository(db)

    return RegistrationService(
        registration_repository,
        patient_repository,
        schedule_repository
    )


# CREATE REGISTRATION
@router.post(
    "",
    status_code=201,
    response_model=RegistrationResponse
)
def create_registration(
    data: RegistrationCreate,
    service: RegistrationService = Depends(
        get_registration_service
    ),
    current_user=Depends(
        require_roles("admin", "staff")
    )
):
    return service.create_registration(
        data.model_dump()
    )


# GET ALL REGISTRATIONS
@router.get(
    "",
    response_model=list[RegistrationResponse]
)
def get_registrations(
    service: RegistrationService = Depends(
        get_registration_service
    ),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_all_registrations()


# GET REGISTRATION BY ID
@router.get(
    "/{registration_id}",
    response_model=RegistrationResponse
)
def get_registration(
    registration_id: int,
    service: RegistrationService = Depends(
        get_registration_service
    ),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_registration(registration_id)


# GET REGISTRATIONS BY PATIENT
@router.get(
    "/patient/{patient_id}",
    response_model=list[RegistrationResponse]
)
def get_registrations_by_patient(
    patient_id: int,
    service: RegistrationService = Depends(
        get_registration_service
    ),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_by_patient(patient_id)


# GET REGISTRATIONS BY SCHEDULE
@router.get(
    "/schedule/{schedule_id}",
    response_model=list[RegistrationResponse]
)
def get_registrations_by_schedule(
    schedule_id: int,
    service: RegistrationService = Depends(
        get_registration_service
    ),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_by_schedule(schedule_id)


# UPDATE REGISTRATION
@router.put(
    "/{registration_id}",
    response_model=RegistrationResponse
)
def update_registration(
    registration_id: int,
    data: RegistrationUpdate,
    service: RegistrationService = Depends(
        get_registration_service
    ),
    current_user=Depends(
        require_roles("admin", "staff")
    )
):
    update_data = data.model_dump(exclude_unset=True)

    if not update_data:
        return service.get_registration(registration_id)

    return service.update_registration(
        registration_id,
        update_data
    )


# DELETE REGISTRATION
@router.delete(
    "/{registration_id}",
    status_code=204
)
def delete_registration(
    registration_id: int,
    service: RegistrationService = Depends(
        get_registration_service
    ),
    current_user=Depends(
        require_roles("admin", "staff")
    )
):
    service.delete_registration(registration_id)

    return Response(status_code=204)
