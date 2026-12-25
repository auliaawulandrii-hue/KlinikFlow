
from fastapi import HTTPException


class VisitService:

    def __init__(
        self,
        repository,
        registration_repository,
        queue_repository
    ):
        self.repository = repository
        self.registration_repository = registration_repository
        self.queue_repository = queue_repository

    def create_visit(self, data):

        registration = self.registration_repository.get_by_id(
            data["registration_id"]
        )

        if registration is None:
            raise HTTPException(
                status_code=404,
                detail="Data pendaftaran tidak ditemukan"
            )

        queue = self.queue_repository.get_by_registration(
            data["registration_id"], for_update=True
        )

        if queue is None:
            raise HTTPException(
                status_code=400,
                detail="Pasien belum memiliki nomor antrean"
            )

        if queue.status != "called":
            raise HTTPException(
                status_code=400,
                detail="Pasien harus dipanggil sebelum pemeriksaan"
            )

        existing_visit = self.repository.get_by_registration(
            data["registration_id"]
        )

        if existing_visit is not None:
            raise HTTPException(
                status_code=409,
                detail="Kunjungan untuk pendaftaran ini sudah tercatat"
            )

        visit = self.repository.create(data)

        return visit

    def get_all_visits(self):
        return self.repository.get_all()

    def get_visit(self, visit_id):

        visit = self.repository.get_by_id(visit_id)

        if visit is None:
            raise HTTPException(
                status_code=404,
                detail="Data kunjungan tidak ditemukan"
            )

        return visit

    def get_by_registration(self, registration_id):

        registration = self.registration_repository.get_by_id(
            registration_id
        )

        if registration is None:
            raise HTTPException(
                status_code=404,
                detail="Data pendaftaran tidak ditemukan"
            )

        visit = self.repository.get_by_registration(
            registration_id
        )

        if visit is None:
            raise HTTPException(
                status_code=404,
                detail="Riwayat kunjungan belum tersedia"
            )

        return visit

    def update_visit(self, visit_id, data):

        self.get_visit(visit_id)

        return self.repository.update(
            visit_id,
            data
        )
