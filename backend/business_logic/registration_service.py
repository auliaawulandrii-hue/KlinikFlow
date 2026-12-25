
from fastapi import HTTPException


class RegistrationService:

    def __init__(
        self,
        repository,
        patient_repository,
        schedule_repository
    ):
        self.repository = repository
        self.patient_repository = patient_repository
        self.schedule_repository = schedule_repository

    def create_registration(self, data):

        patient = self.patient_repository.get_by_id(
            data["patient_id"]
        )

        if patient is None:
            raise HTTPException(
                status_code=404,
                detail="Data pasien tidak ditemukan"
            )

        schedule = self.schedule_repository.get_by_id(
            data["schedule_id"]
        )

        if schedule is None:
            raise HTTPException(
                status_code=404,
                detail="Jadwal praktik tidak ditemukan"
            )

        if self.repository.exists_patient_schedule(
            data["patient_id"],
            data["schedule_id"]
        ):
            raise HTTPException(
                status_code=409,
                detail="Pasien sudah terdaftar pada jadwal ini"
            )

        total_registration = self.repository.count_by_schedule(
            data["schedule_id"]
        )

        if total_registration >= schedule.quota:
            raise HTTPException(
                status_code=409,
                detail="Kuota pendaftaran pada jadwal ini sudah penuh"
            )

        return self.repository.create(data)

    def get_all_registrations(self):
        return self.repository.get_all()

    def get_registration(self, registration_id):

        registration = self.repository.get_by_id(
            registration_id
        )

        if registration is None:
            raise HTTPException(
                status_code=404,
                detail="Data pendaftaran tidak ditemukan"
            )

        return registration

    def get_by_patient(self, patient_id):

        patient = self.patient_repository.get_by_id(
            patient_id
        )

        if patient is None:
            raise HTTPException(
                status_code=404,
                detail="Data pasien tidak ditemukan"
            )

        return self.repository.get_by_patient(patient_id)

    def get_by_schedule(self, schedule_id):

        schedule = self.schedule_repository.get_by_id(
            schedule_id
        )

        if schedule is None:
            raise HTTPException(
                status_code=404,
                detail="Jadwal praktik tidak ditemukan"
            )

        return self.repository.get_by_schedule(schedule_id)

    def update_registration(self, registration_id, data):

        self.get_registration(registration_id)

        return self.repository.update(
            registration_id,
            data
        )

    def delete_registration(self, registration_id):

        self.get_registration(registration_id)

        try:
            self.repository.delete(registration_id)

        except Exception:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Pendaftaran tidak dapat dihapus karena "
                    "masih memiliki data antrean atau kunjungan"
                )
            )
