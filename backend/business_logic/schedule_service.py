
from fastapi import HTTPException


class ScheduleService:

    def __init__(self, repository, doctor_repository):
        self.repository = repository
        self.doctor_repository = doctor_repository

    def validate_schedule(self, data, exclude_id=None):
        doctor = self.doctor_repository.get_by_id(
            data["doctor_id"]
        )

        if doctor is None:
            raise HTTPException(
                status_code=404,
                detail="Dokter tidak ditemukan"
            )

        overlap = self.repository.has_overlap(
            doctor_id=data["doctor_id"],
            practice_date=data["practice_date"],
            start_time=data["start_time"],
            end_time=data["end_time"],
            exclude_id=exclude_id
        )

        if overlap:
            raise HTTPException(
                status_code=409,
                detail="Jadwal dokter bertabrakan dengan jadwal lain"
            )

    def create_schedule(self, data):
        self.validate_schedule(data)

        return self.repository.create(data)

    def get_all_schedules(self):
        return self.repository.get_all()

    def get_schedule(self, schedule_id):
        schedule = self.repository.get_by_id(
            schedule_id
        )

        if schedule is None:
            raise HTTPException(
                status_code=404,
                detail="Jadwal praktik tidak ditemukan"
            )

        return schedule

    def get_schedules_by_doctor(self, doctor_id):
        doctor = self.doctor_repository.get_by_id(
            doctor_id
        )

        if doctor is None:
            raise HTTPException(
                status_code=404,
                detail="Dokter tidak ditemukan"
            )

        return self.repository.get_by_doctor(doctor_id)

    def update_schedule(self, schedule_id, data):
        self.get_schedule(schedule_id)

        self.validate_schedule(
            data,
            exclude_id=schedule_id
        )

        return self.repository.update(
            schedule_id,
            data
        )

    def delete_schedule(self, schedule_id):
        self.get_schedule(schedule_id)

        try:
            self.repository.delete(schedule_id)

        except Exception as error:
            from sqlalchemy.exc import IntegrityError

            if isinstance(error, IntegrityError):
                raise HTTPException(
                    status_code=409,
                    detail=(
                        "Jadwal tidak dapat dihapus karena "
                        "sudah memiliki data pendaftaran"
                    )
                )

            raise
