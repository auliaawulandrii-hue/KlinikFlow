
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError


class DoctorService:

    def __init__(self, repository):
        self.repository = repository

    def create_doctor(self, data):
        try:
            return self.repository.create(data)

        except IntegrityError:
            raise HTTPException(
                status_code=400,
                detail=(
                    "User ID atau nomor izin praktik "
                    "sudah digunakan, atau User ID tidak valid"
                )
            )

    def get_all_doctors(self):
        return self.repository.get_all()

    def get_doctor(self, doctor_id):
        doctor = self.repository.get_by_id(doctor_id)

        if doctor is None:
            raise HTTPException(
                status_code=404,
                detail="Data dokter tidak ditemukan"
            )

        return doctor

    def update_doctor(self, doctor_id, data):
        self.get_doctor(doctor_id)

        try:
            return self.repository.update(
                doctor_id,
                data
            )

        except IntegrityError:
            raise HTTPException(
                status_code=400,
                detail=(
                    "User ID atau nomor izin praktik "
                    "sudah digunakan, atau User ID tidak valid"
                )
            )

    def delete_doctor(self, doctor_id):
        self.get_doctor(doctor_id)

        try:
            self.repository.delete(doctor_id)

        except IntegrityError:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Dokter tidak dapat dihapus karena "
                    "masih memiliki jadwal praktik"
                )
            )
