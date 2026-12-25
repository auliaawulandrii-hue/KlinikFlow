"""Validation shared by patient request schemas and the business service."""

import re

PATIENT_PHONE_PATTERN = r"^08[0-9]{10,11}$"
PATIENT_PHONE_ERROR = "Nomor telepon harus 12 atau 13 digit angka dan diawali 08."


def is_valid_patient_phone(value: object) -> bool:
    return isinstance(value, str) and re.fullmatch(PATIENT_PHONE_PATTERN, value) is not None
