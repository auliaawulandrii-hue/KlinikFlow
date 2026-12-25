# KlinikFlow

Sistem informasi klinik untuk pengelolaan pasien, jadwal dokter, pendaftaran, antrean digital,
riwayat kunjungan, evaluasi kelengkapan dokumentasi, dan monitoring real-time.

## Teknologi
Python 3.11+, FastAPI, Pydantic, SQLAlchemy, PostgreSQL, Alembic; React/Vite; Node.js (disarankan 24+), WebSocket; Pytest dan Node test runner.

## Jalankan secara lokal (Windows)

1. Salin `.env.example` menjadi `.env` jika belum ada. Isi koneksi PostgreSQL lokal, JWT_SECRET_KEY dan SECRET_TOKEN dengan nilai unik yang aman. Jangan commit file .env.
2. Di root proyek, aktifkan virtual environment: `\.venv\Scripts\Activate.ps1`. Untuk clone baru, buat dulu dengan `python -m venv .venv`, lalu `pip install -r backend/requirements.txt`.
3. Pastikan database PostgreSQL yang dituju tersedia; jalankan `python -m alembic upgrade head`.
4. Jalankan backend `uvicorn backend.main:app --port 8001` (hentikan instance sebelumnya jika sudah berjalan).
5. Terminal kedua: `cd frontend`, `npm ci`, buat `.env.local` dengan `VITE_API_URL=http://127.0.0.1:8001`, lalu `npm run dev`.
6. Terminal ketiga: `cd websocket-server`, `npm ci`, `npm start` (8002).
7. Terminal keempat: `cd rendering-server`, `npm ci`, `npm start` (8003).

Buka http://localhost:5173 dan login dengan akun lokal yang sah. Swagger: http://127.0.0.1:8001/docs.
Akun demo tidak dibagikan di repository. Registrasi publik aplikasi menghasilkan role staff; penetapan role admin/dokter dikelola secara terotorisasi pada database lokal. Dokter memiliki profil yang terkait dengan akun dokter.

## Pengujian

Dari root: `python -m pytest backend/tests -q`. Pengujian audit dan CRUD menggunakan database SQLite sementara, bukan data klinis aktif.
Dari masing-masing folder Node: `npm test`. Untuk frontend: `npm run build`.
Pipeline CI berada di `.github/workflows/ci.yml`; PostgreSQL CI adalah database khusus sementara, bukan database pengguna.

## Dokumentasi

- [PRD](docs/PRD.md), [Diagram](docs/Diagrams.md), [API](docs/API-Documentation.md), [Keamanan dan checklist](docs/Keamanan-dan-Checklist.md)
- [Materi 1 Audit Log](docs/Materi-1-Audit-Log.md)
- [Materi 7–8 AI dan Retry/Fallback](docs/Materi-7-8-AI-Retry.md)
- [Materi 9 WebSocket](docs/Materi-9-WebSocket.md)
- [Materi 10 CSR/SSR Lighthouse](docs/Materi-10-CSR-SSR-Lighthouse.md)

Evaluasi otomatis hanya menilai kelengkapan administrasi dokumentasi, bukan kualitas diagnosis atau rekomendasi medis. Aplikasi ini merupakan proyek pembelajaran lokal, bukan sistem rekam medis siap produksi.
