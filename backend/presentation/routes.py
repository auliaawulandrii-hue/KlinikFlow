from fastapi import APIRouter, Response

from backend.schemas.patient import (
    PatientCreate,
    PatientResponse
)

from backend.data_access.repository import (
    PatientRepository
)

from backend.business_logic.service import (
    PatientService
)


router = APIRouter(
    prefix="/api/patients",
    tags=["Patients"]
)

repository = PatientRepository()
service = PatientService(repository)


@router.post(
    "",
    status_code=201,
    response_model=PatientResponse
)
def create_patient(data: PatientCreate):
    return service.create_patient(
        data.model_dump()
    )


@router.get(
    "",
    response_model=list[PatientResponse]
)
def get_patients():
    return service.get_all_patients()


@router.get(
    "/{patient_id}",
    response_model=PatientResponse
)
def get_patient(patient_id: int):
    return service.get_patient(patient_id)


@router.put(
    "/{patient_id}",
    response_model=PatientResponse
)
def update_patient(
    patient_id: int,
    data: PatientCreate
):
    return service.update_patient(
        patient_id,
        data.model_dump()
    )


@router.delete(
    "/{patient_id}",
    status_code=204
)
def delete_patient(patient_id: int):
    service.delete_patient(patient_id)

    return Response(status_code=204)