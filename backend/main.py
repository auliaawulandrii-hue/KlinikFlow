from fastapi import FastAPI

app = FastAPI(
    title="KlinikFlow API",
    description="Sistem Manajemen Klinik Terintegrasi",
    version="0.1.0"
)


@app.get("/")
def home():
    return {
        "application": "KlinikFlow",
        "message": "Backend KlinikFlow berhasil dijalankan"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }