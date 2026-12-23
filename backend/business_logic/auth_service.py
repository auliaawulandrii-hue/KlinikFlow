from backend.core.security import (
    hash_password,
    verify_password,
    create_access_token
)

from backend.data_access.user_repository import (
    UserRepository
)


class AuthService:

    def __init__(self, repository: UserRepository):
        self.repository = repository

    def register(self, user_data: dict):

        email = str(user_data["email"]).lower()

        existing_user = self.repository.get_by_email(email)

        if existing_user:
            raise ValueError("Email sudah terdaftar")

        user = self.repository.create({
            "full_name": user_data["full_name"],
            "email": email,
            "hashed_password": hash_password(
                user_data["password"]
            ),
            "role": "staff",
            "is_active": True
        })

        return user

    def login(self, email: str, password: str):

        user = self.repository.get_by_email(
            email.lower()
        )

        if not user:
            return None

        if not verify_password(
            password,
            user.hashed_password
        ):
            return None

        if not user.is_active:
            return None

        token = create_access_token(
            subject=str(user.id)
        )

        return {
            "access_token": token,
            "token_type": "bearer"
        }
