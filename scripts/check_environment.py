"""Materi 3: check configuration without ever printing secret values."""
import os
from pathlib import Path
from dotenv import load_dotenv


def main():
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    configured = bool(os.getenv("SECRET_TOKEN"))
    print("SECRET_TOKEN: " + ("terkonfigurasi" if configured else "belum terkonfigurasi"))
    return 0 if configured else 1


if __name__ == "__main__":
    raise SystemExit(main())
