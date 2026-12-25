"""Generate the REST endpoint inventory from the actual FastAPI OpenAPI schema."""
from pathlib import Path
from backend.main import app

ROOT = Path(__file__).resolve().parents[1]


def main():
    rows = [
        "# API Documentation — KlinikFlow",
        "",
        "Sumber: spesifikasi OpenAPI FastAPI yang dihasilkan dari route aktual. Base URL: http://127.0.0.1:8001. Swagger: /docs, schema JSON: /openapi.json.",
        "Otorisasi menggunakan Bearer JWT; route bertanda JWT memeriksa akun aktif serta role yang ditetapkan route. Respons 401: tidak terautentikasi, 403: tidak diizinkan. Validasi Pydantic dapat menghasilkan 422. Aturan bisnis dapat menghasilkan 400/404/409.",
        "",
        "| Method | Endpoint | Fungsi | Akses | Status sukses |",
        "|---|---|---|---|---|",
    ]
    for path, methods in app.openapi()["paths"].items():
        for method, op in methods.items():
            access = "JWT" if op.get("security") else "Publik"
            codes = ", ".join(code for code in op.get("responses", {}) if code.startswith("2"))
            rows.append(f"| {method.upper()} | `{path}` | {op.get('summary', '')} | {access} | {codes} |")
    rows += [
        "",
        "## Contoh request (data fiktif)",
        "",
        "POST /api/patients: name, birth_date (YYYY-MM-DD), phone, address. POST /api/registrations: patient_id, schedule_id, complaint. ID pendaftaran merupakan primary key relasional; tidak ada kebutuhan tiket/token transaksi publik tambahan.",
        "POST /api/ai-evaluator/evaluate: diagnosis, treatment, notes. Response mencakup score, grade, similarity_score, notes, status, checks, summary, disclaimer, evaluator, source, attempts, fallback_used. Nilai similarity_score merepresentasikan kelengkapan, bukan akurasi diagnosis.",
        "",
        "## WebSocket dan rendering",
        "- FastAPI: ws://127.0.0.1:8001/ws/queues, autentikasi melalui pesan awal. Event antrean dan kunjungan, tanpa data rekam medis.",
        "- Node.js: ws://127.0.0.1:8002/ws/monitoring, autentikasi, presence dan server push tiap 5 detik.",
        "- Rendering Node.js: POST /session, GET /csr, GET /ssr, GET /api/queue-summary, dan sesi logout. Buka melalui menu CSR & SSR; token tidak ada dalam URL.",
        "",
        "Detail request, response, skema dan role dapat diperiksa pada kode route dan Swagger. Jangan masukkan data pasien asli atau token ke screenshot publik.",
    ]
    output = ROOT / "docs" / "API-Documentation.md"
    output.write_text("\n".join(rows) + "\n", encoding="utf-8")
    print("API documentation generated:", output.name)


if __name__ == "__main__":
    main()
