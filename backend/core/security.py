import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

import jwt
from dotenv import load_dotenv
from pwdlib import PasswordHash


# Memuat konfigurasi dari file .env
ROOT_DIR = Path(__file__).resolve().parents[2]
load_dotenv(ROOT_DIR / ".env")


# Konfigurasi JWT
SECRET_KEY = os.getenv("JWT_SECRET_KEY")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(
    os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30")
)

if not SECRET_KEY:
    raise RuntimeError(
        "JWT_SECRET_KEY belum diatur dalam file .env"
    )


# Password hashing menggunakan Argon2
password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    """
    Mengubah password menjadi hash sebelum disimpan.
    """
    return password_hash.hash(password)


def verify_password(
    plain_password: str,
    hashed_password: str
) -> bool:
    """
    Memverifikasi password dengan hash yang tersimpan.
    """
    return password_hash.verify(
        plain_password,
        hashed_password
    )


def create_access_token(subject: str) -> str:
    """
    Membuat JWT access token untuk pengguna.
    """
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": subject,
        "exp": expire
    }

    token = jwt.encode(
        payload,
        SECRET_KEY,
        algorithm=JWT_ALGORITHM
    )

    return token
