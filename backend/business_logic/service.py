from datetime import date

from backend.core.patient_phone import PATIENT_PHONE_ERROR, is_valid_patient_phone

from backend.business_logic.exceptions import (
    InvalidPatientError,
    PatientNotFoundError
)


class PatientService:

    def __init__(self, repository):
        self.repository = repository

    def validate_patient(self, data):

        clean_data = data.copy()

        clean_data["name"] = (
            clean_data["name"].strip()
        )

        if len(clean_data["name"]) < 3:
            raise InvalidPatientError(
                "Nama pasien minimal 3 karakter"
            )

        if clean_data["birth_date"] > date.today():
            raise InvalidPatientError(
                "Tanggal lahir tidak boleh "
                "melebihi tanggal hari ini"
            )

        if not is_valid_patient_phone(clean_data.get("phone")):
            raise InvalidPatientError(PATIENT_PHONE_ERROR)

        return clean_data

    def create_patient(self, data):

        clean_data = self.validate_patient(data)

        return self.repository.create(clean_data)

    def get_all_patients(self):

        return self.repository.get_all()

    def get_patient(self, patient_id):

        patient = self.repository.get_by_id(
            patient_id
        )

        if patient is None:
            raise PatientNotFoundError(
                "Data pasien tidak ditemukan"
            )

        return patient

    def update_patient(self, patient_id, data):

        self.get_patient(patient_id)

        clean_data = self.validate_patient(data)

        return self.repository.update(
            patient_id,
            clean_data
        )

    def delete_patient(self, patient_id):

        self.get_patient(patient_id)

        return self.repository.delete(patient_id)