
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from backend.database.connection import get_db

from backend.schemas.doctor import (
    DoctorCreate,
    DoctorResponse
)

from backend.data_access.doctor_repository import (
    DoctorRepository
)

from backend.business_logic.doctor_service import (
    DoctorService
)

from backend.presentation.auth_dependencies import (
    require_roles
)


router = APIRouter(
    prefix="/api/doctors",
    tags=["Doctors"]
)


def get_doctor_service(
    db: Session = Depends(get_db)
):
    repository = DoctorRepository(db)

    return DoctorService(repository)


# CREATE DOCTOR
@router.post(
    "",
    status_code=201,
    response_model=DoctorResponse
)
def create_doctor(
    data: DoctorCreate,
    service: DoctorService = Depends(
        get_doctor_service
    ),
    current_user=Depends(
        require_roles("admin")
    )
):
    return service.create_doctor(
        data.model_dump()
    )


# GET ALL DOCTORS
@router.get(
    "",
    response_model=list[DoctorResponse]
)
def get_doctors(
    service: DoctorService = Depends(
        get_doctor_service
    ),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_all_doctors()


# GET DOCTOR BY ID
@router.get(
    "/{doctor_id}",
    response_model=DoctorResponse
)
def get_doctor(
    doctor_id: int,
    service: DoctorService = Depends(
        get_doctor_service
    ),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):
    return service.get_doctor(doctor_id)


# UPDATE DOCTOR
@router.put(
    "/{doctor_id}",
    response_model=DoctorResponse
)
def update_doctor(
    doctor_id: int,
    data: DoctorCreate,
    service: DoctorService = Depends(
        get_doctor_service
    ),
    current_user=Depends(
        require_roles("admin")
    )
):
    return service.update_doctor(
        doctor_id,
        data.model_dump()
    )


# DELETE DOCTOR
@router.delete(
    "/{doctor_id}",
    status_code=204
)
def delete_doctor(
    doctor_id: int,
    service: DoctorService = Depends(
        get_doctor_service
    ),
    current_user=Depends(
        require_roles("admin")
    )
):
    service.delete_doctor(doctor_id)

    return Response(status_code=204)
