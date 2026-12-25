from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

import jwt
from jwt.exceptions import InvalidTokenError

from backend.database.connection import get_db
from backend.data_access.user_repository import UserRepository
from backend.core.security import (
    SECRET_KEY,
    JWT_ALGORITHM
)

from typing import Callable

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/auth/login"
)


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token tidak valid atau sudah kedaluwarsa",
        headers={"WWW-Authenticate": "Bearer"}
    )

    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[JWT_ALGORITHM]
        )

        user_id = payload.get("sub")

        if user_id is None:
            raise credentials_exception

        user_id = int(user_id)

    except (InvalidTokenError, ValueError, TypeError):
        raise credentials_exception

    repository = UserRepository(db)

    user = repository.get_by_id(user_id)

    if user is None or not user.is_active:
        raise credentials_exception

    return user


def require_roles(*allowed_roles: str) -> Callable:

    def role_checker(
        current_user=Depends(get_current_user)
    ):

        # Normalisasi role agar perbedaan huruf besar/kecil atau spasi
        # tidak menyebabkan akun dengan role yang sama ditolak.
        user_role = str(current_user.role or "").strip().lower()
        normalized_allowed_roles = {
            str(role).strip().lower() for role in allowed_roles
        }

        if user_role not in normalized_allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Anda tidak memiliki izin untuk mengakses fitur ini"
            )

        return current_user

    return role_checker