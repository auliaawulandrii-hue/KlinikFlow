
from datetime import datetime, timezone

from fastapi import HTTPException


class QueueService:

    def __init__(
        self,
        repository,
        registration_repository,
        visit_repository
    ):
        self.repository = repository
        self.registration_repository = registration_repository
        self.visit_repository = visit_repository

    def create_queue(self, data):

        registration = self.registration_repository.get_by_id(
            data["registration_id"]
        )

        if registration is None:
            raise HTTPException(
                status_code=404,
                detail="Data pendaftaran tidak ditemukan"
            )

        existing_queue = self.repository.get_by_registration(
            data["registration_id"]
        )

        if existing_queue is not None:
            raise HTTPException(
                status_code=409,
                detail="Nomor antrean untuk pendaftaran ini sudah dibuat"
            )

        last_number = self.repository.get_last_queue_number(
            registration.schedule_id
        )

        queue_number = last_number + 1

        return self.repository.create({
            "registration_id": data["registration_id"],
            "queue_number": queue_number,
            "status": "waiting"
        })

    def get_all_queues(self):
        return self.repository.get_all()

    def get_queue(self, queue_id):

        queue = self.repository.get_by_id(queue_id)

        if queue is None:
            raise HTTPException(
                status_code=404,
                detail="Data antrean tidak ditemukan"
            )

        return queue

    def get_by_schedule(self, schedule_id):

        return self.repository.get_by_schedule(schedule_id)

    def update_queue_status(self, queue_id, new_status):

        # Kunci antrean saat memvalidasi status agar pemeriksaan dan status konsisten.
        queue = self.repository.get_by_id(queue_id, for_update=True)
        if queue is None:
            raise HTTPException(status_code=404, detail="Data antrean tidak ditemukan")

        allowed_transitions = {
            "waiting": ["called"],
            "called": ["waiting", "completed"],
            # Pemulihan hanya untuk antrean lama yang selesai tanpa pemeriksaan.
            "completed": ["called"]
        }

        if new_status not in allowed_transitions[queue.status]:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Status tidak dapat diubah dari "
                    f"{queue.status} menjadi {new_status}"
                )
            )

        has_visit = self.visit_repository.get_by_registration(queue.registration_id) is not None

        if new_status == "completed" and not has_visit:
            raise HTTPException(
                status_code=409,
                detail="Antrean belum dapat diselesaikan. Dokter harus menyimpan hasil pemeriksaan terlebih dahulu."
            )

        if queue.status == "completed" and has_visit:
            raise HTTPException(
                status_code=409,
                detail="Antrean yang pemeriksaannya sudah tercatat tidak dapat dibuka kembali."
            )

        if new_status == "waiting" and has_visit:
            raise HTTPException(
                status_code=409,
                detail="Pasien sudah diperiksa. Selesaikan antrean, bukan kembalikan ke status menunggu."
            )

        called_at = queue.called_at

        if new_status == "called":
            called_at = datetime.now(timezone.utc)

        elif new_status == "waiting":
            called_at = None

        return self.repository.update_status(
            queue_id,
            new_status,
            called_at
        )
