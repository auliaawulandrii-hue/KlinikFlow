# KlinikFlow

Sistem informasi klinik untuk pengelolaan pasien, jadwal dokter, pendaftaran, antrean digital,
riwayat kunjungan, detail data pasien baca-saja, evaluasi kelengkapan dokumentasi, dan monitoring real-time.

## Teknologi
Python 3.11+, FastAPI, Pydantic, SQLAlchemy, PostgreSQL, Alembic; React/Vite; Node.js (disarankan 24+), WebSocket; Pytest dan Node test runner.

## Jalankan secara lokal (Windows)

1. Salin `.env.example` menjadi `.env` jika belum ada. Isi koneksi PostgreSQL lokal, JWT_SECRET_KEY dan SECRET_TOKEN dengan nilai unik yang aman. Jangan commit file .env.
2. Di root proyek, aktifkan virtual environment: `.\.venv\Scripts\Activate.ps1`. Untuk clone baru, buat dulu dengan `python -m venv .venv`, lalu `pip install -r backend/requirements.txt`.
3. Pastikan database PostgreSQL yang dituju tersedia. Pada instalasi baru atau database pengujian, jalankan `python -m alembic upgrade head`. Untuk instalasi yang sudah berjalan, periksa dengan `python -m alembic current`; fitur detail pasien tidak membutuhkan migration baru.
4. Terminal pertama (root proyek): `python -m uvicorn backend.main:app --host 127.0.0.1 --port 8001`. Jangan menjalankan dua instance pada port yang sama.
5. Terminal kedua: `cd frontend`, `npm ci` pada instalasi baru, buat `.env.local` jika belum ada dengan `VITE_API_URL=http://127.0.0.1:8001`, lalu `npm run dev` (5173).
6. Terminal ketiga (dari root): `cd websocket-server`, `npm ci` jika belum terpasang, `npm start` (8002, monitoring Node.js).
7. Terminal keempat (dari root): `cd rendering-server`, `npm ci` jika belum terpasang, `npm start` (8003, CSR/SSR).

Buka http://localhost:5173 dan login dengan akun lokal yang sah. Swagger: http://127.0.0.1:8001/docs.
Akun demo tidak dibagikan di repository. Registrasi publik aplikasi menghasilkan role staff; penetapan role admin/dokter dikelola secara terotorisasi pada database lokal. Dokter memiliki profil yang terkait dengan akun dokter.

## Pengujian

Dari root: `python -m pytest backend/tests -q`. Pengujian audit dan CRUD menggunakan database SQLite sementara, bukan data klinis aktif.
Dari root: `npm test --prefix websocket-server`, `npm test --prefix rendering-server`, dan `npm run build --prefix frontend`. Jangan menjalankan skenario CRUD pada database aktif hanya untuk demonstrasi; pakai data fiktif/database pengujian terpisah.
Pipeline CI berada di `.github/workflows/ci.yml`; PostgreSQL CI adalah database khusus sementara, bukan database pengguna.

## Dokumentasi

- [PRD](docs/PRD.md), [Diagram dan gambar SVG](docs/Diagrams.md), [API](docs/API-Documentation.md), [Keamanan dan checklist](docs/Keamanan-dan-Checklist.md)
- [Materi 1 Audit Log](docs/Materi-1-Audit-Log.md)
- [Materi 7–8 AI dan Retry/Fallback](docs/Materi-7-8-AI-Retry.md)
- [Materi 9 WebSocket](docs/Materi-9-WebSocket.md)
- [Materi 10 CSR/SSR Lighthouse](docs/Materi-10-CSR-SSR-Lighthouse.md)
- [Git dan CI/CD](docs/Git-dan-CI-CD.md), [Hasil pengujian](docs/Hasil-Pengujian-Lanjutan.md), [Panduan demonstrasi dan indeks bukti](docs/Panduan-Demo-dan-Bukti.md)

Evaluasi otomatis hanya menilai kelengkapan administrasi dokumentasi, bukan kualitas diagnosis atau rekomendasi medis. Aplikasi ini merupakan proyek pembelajaran lokal, bukan sistem rekam medis siap produksi.
