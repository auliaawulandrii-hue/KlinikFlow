
from datetime import datetime, timezone

from fastapi import HTTPException


class QueueService:

    def __init__(
        self,
        repository,
        registration_repository
    ):
        self.repository = repository
        self.registration_repository = registration_repository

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

        queue = self.get_queue(queue_id)

        allowed_transitions = {
            "waiting": ["called"],
            "called": ["waiting", "completed"],
            "completed": []
        }

        if new_status not in allowed_transitions[queue.status]:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Status tidak dapat diubah dari "
                    f"{queue.status} menjadi {new_status}"
                )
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
