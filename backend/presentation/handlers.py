from fastapi import Request
from fastapi.responses import JSONResponse

from backend.business_logic.exceptions import (
    InvalidPatientError,
    PatientNotFoundError
)


def register_exception_handlers(app):

    @app.exception_handler(
        InvalidPatientError
    )
    async def invalid_patient_handler(
        request: Request,
        exc: InvalidPatientError
    ):
        return JSONResponse(
            status_code=422,
            content={
                "error": "Business validation error",
                "message": str(exc)
            }
        )

    @app.exception_handler(
        PatientNotFoundError
    )
    async def patient_not_found_handler(
        request: Request,
        exc: PatientNotFoundError
    ):
        return JSONResponse(
            status_code=404,
            content={
                "error": "Patient not found",
                "message": str(exc)
            }
        )

    @app.exception_handler(Exception)
    async def system_error_handler(
        request: Request,
        exc: Exception
    ):
        return JSONResponse(
            status_code=500,
            content={
                "error": "Internal server error",
                "message": "Terjadi kesalahan sistem"
            }
        )