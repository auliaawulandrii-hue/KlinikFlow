from datetime import date

from backend.business_logic.exceptions import (
    InvalidPatientError,
    PatientNotFoundError
)


class PatientService:

    def __init__(self, repository):
        self.repository = repository

    def validate_patient(self, data):
        data["name"] = data["name"].strip()

        if len(data["name"]) < 3:
            raise InvalidPatientError(
                "Nama pasien minimal 3 karakter"
            )

        if data["birth_date"] > date.today():
            raise InvalidPatientError(
                "Tanggal lahir tidak boleh "
                "melebihi tanggal hari ini"
            )

    def create_patient(self, data):
        self.validate_patient(data)
        return self.repository.create(data)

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
        self.validate_patient(data)

        return self.repository.update(
            patient_id,
            data
        )

    def delete_patient(self, patient_id):
        self.get_patient(patient_id)
        self.repository.delete(patient_id)