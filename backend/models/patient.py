from dataclasses import dataclass
from datetime import date


@dataclass
class Patient:
    id: int
    name: str
    birth_date: date
    phone: str
    address: str