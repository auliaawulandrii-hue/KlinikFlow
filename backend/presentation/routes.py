
from fastapi import (
    APIRouter,
    Depends,
    Response
)

from sqlalchemy.orm import Session

from backend.business_logic.patient_detail_service import PatientDetailService
from backend.data_access.patient_detail_repository import PatientDetailRepository
from backend.schemas.patient_detail import PatientDetailResponse

from backend.database.connection import get_db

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

from backend.presentation.auth_dependencies import (
    require_roles
)


router = APIRouter(
    prefix="/api/patients",
    tags=["Patients"]
)


def get_patient_service(
    db: Session = Depends(get_db)
):

    repository = PatientRepository(db)

    return PatientService(repository)


# CREATE PATIENT
# Admin dan Staff dapat menambahkan pasien
@router.post(
    "",
    status_code=201,
    response_model=PatientResponse
)
def create_patient(
    data: PatientCreate,
    service: PatientService = Depends(
        get_patient_service
    ),
    current_user=Depends(
        require_roles("admin", "staff")
    )
):

    return service.create_patient(
        data.model_dump()
    )


# GET ALL PATIENTS
# Admin, Doctor, dan Staff dapat melihat pasien
@router.get(
    "",
    response_model=list[PatientResponse]
)
def get_patients(
    service: PatientService = Depends(
        get_patient_service
    ),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):

    return service.get_all_patients()


# GET PATIENT BY ID
# Admin, Doctor, dan Staff dapat melihat detail pasien
@router.get(
    "/{patient_id}",
    response_model=PatientResponse
)
def get_patient(
    patient_id: int,
    service: PatientService = Depends(
        get_patient_service
    ),
    current_user=Depends(
        require_roles("admin", "doctor", "staff")
    )
):

    return service.get_patient(patient_id)


# READ-ONLY DETAIL (the existing GET /{patient_id} contract is unchanged).
@router.get("/{patient_id}/detail", response_model=PatientDetailResponse)
def get_patient_detail(
    patient_id: int,
    response: Response,
    db: Session = Depends(get_db),
    current_user=Depends(require_roles("admin", "doctor", "staff")),
):
    response.headers["Cache-Control"] = "no-store"
    service = PatientDetailService(
        PatientService(PatientRepository(db)), PatientDetailRepository(db)
    )
    return service.get_detail(patient_id, current_user)


# UPDATE PATIENT
# Admin dan Staff dapat mengubah data pasien
@router.put(
    "/{patient_id}",
    response_model=PatientResponse
)
def update_patient(
    patient_id: int,
    data: PatientCreate,
    service: PatientService = Depends(
        get_patient_service
    ),
    current_user=Depends(
        require_roles("admin", "staff")
    )
):

    return service.update_patient(
        patient_id,
        data.model_dump()
    )


# DELETE PATIENT
# Hanya Admin yang dapat menghapus pasien
@router.delete(
    "/{patient_id}",
    status_code=204
)
def delete_patient(
    patient_id: int,
    service: PatientService = Depends(
        get_patient_service
    ),
    current_user=Depends(
        require_roles("admin")
    )
):

    service.delete_patient(patient_id)

    return Response(status_code=204)