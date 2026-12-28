# Hosting KlinikFlow di Render — Tahap 1

**Status:** persiapan konfigurasi source code, belum membuat layanan cloud, belum deployment dan belum memindahkan data.

## Lingkup dan keamanan

KlinikFlow terdiri dari PostgreSQL, FastAPI, server monitoring Node.js, server rendering Node.js, serta static site React/Vite. Gunakan satu environment cloud khusus demonstrasi dengan data pasien fiktif. Jangan menggunakan atau menyalin data klinis asli, password PostgreSQL lokal, JWT secret lokal, maupun file `.env` lokal ke hosting. Gunakan database/kredensial cloud baru. Kredensial yang pernah tercatat di riwayat Git tidak boleh digunakan ulang untuk hosting.

Perubahan hosting bersifat opt-in. Tanpa environment variables hosting, API tetap mengizinkan origin localhost/127.0.0.1:5173; server monitoring dan rendering tetap bind 127.0.0.1 pada port 8002 dan 8003; pendaftaran staff publik tetap mengikuti perilaku lokal yang sudah ada. Tidak ada perubahan pada markup/desain frontend, model database, migrasi asli, atau aturan pelayanan klinik.

## 1. Buat project dan database baru

Hubungkan GitHub ke Render setelah konfigurasi ini di-commit dan di-push dengan persetujuan pemilik. Pilih branch deployment yang telah diverifikasi. Buat PostgreSQL cloud khusus demo; gunakan region yang sama untuk semua Web Service (misalnya Singapore jika tersedia). Pilih free untuk demonstrasi singkat jika tersedia. Catat **Internal Database URL**, hostname internal, dan nama DB. Jangan tampilkan URL yang berisi password pada screenshot, terminal, dokumen, atau Git.

Render menyediakan URL dengan awalan `postgres://` atau `postgresql://`; backend telah menormalkannya ke driver `postgresql+psycopg://` tanpa mengubah isi kredensial atau query string. Tidak perlu mengganti password database asli.

## 2. FastAPI (Web Service)

| Pengaturan | Nilai |
|---|---|
| Language | Python 3 (gunakan 3.11.x yang didukung, sesuai CI) |
| Root Directory | Root Git repository, kosong |
| Build Command | `pip install -r backend/requirements.txt` |
| Start Command | `alembic upgrade head && python -m scripts.bootstrap_hosted_accounts && uvicorn backend.main:app --host 0.0.0.0 --port $PORT` |
| Instances / Workers | 1 instance, 1 worker untuk WebSocket in-memory |

**Jangan menjalankan Start Command di lingkungan lokal menggunakan DATABASE_URL asli.** Migrasi ini hanya untuk database hosting baru yang telah dikonfirmasi.

Environment Variables (Render Dashboard):

| Key | Value |
|---|---|
| DATABASE_URL | Internal Database URL cloud, rahasia |
| JWT_SECRET_KEY | secret acak yang baru dan kuat, rahasia |
| JWT_ALGORITHM | HS256 |
| ACCESS_TOKEN_EXPIRE_MINUTES | 30 atau durasi demo yang disetujui |
| SECRET_TOKEN | token acak baru, rahasia |
| KLINIKFLOW_ALLOWED_ORIGINS | URL HTTPS frontend yang sebenarnya, tanpa path atau slash akhir |
| KLINIKFLOW_PUBLIC_REGISTRATION | false (khusus web demo publik; staff tidak boleh mendaftar bebas) |

Bila URL frontend belum dibuat, gunakan sementara `https://not-configured.invalid` sebagai allowed origin, lalu ganti setelah domain aktual diketahui. Jangan mengizinkan wildcard atau domain tebakan yang mungkin dimiliki pihak lain.

KlinikFlow saat ini menggunakan `MockAIEvaluator` dan `LocalFallbackEvaluator`, bukan provider AI eksternal. Tidak perlu API key AI, dan fitur evaluasi tetap dipertahankan.

### Akun awal untuk database cloud baru

Secara lokal pendaftaran staff tetap aktif sesuai fitur lama. Untuk web demo publik, set `KLINIKFLOW_PUBLIC_REGISTRATION=false`: route register tetap tersedia tetapi menolak pendaftaran publik agar orang asing tidak memperoleh hak staff.

Untuk membuat tiga akun demo awal, tambahkan environment variables berikut **hanya pada backend cloud**:

| Key | Value |
|---|---|
| KLINIKFLOW_ENV | hosted-demo |
| KLINIKFLOW_BOOTSTRAP_ACCOUNTS | true, saat bootstrap pertama |
| KLINIKFLOW_HOSTED_DB_HOST | hostname Internal Database URL yang sebenarnya (dpg-...) |
| KLINIKFLOW_HOSTED_DB_NAME | nama database cloud yang sebenarnya |
| KLINIKFLOW_DEMO_ADMIN_PASSWORD | Password unik 12–128 karakter, rahasia |
| KLINIKFLOW_DEMO_STAFF_PASSWORD | Password unik lain, rahasia |
| KLINIKFLOW_DEMO_DOCTOR_PASSWORD | Password unik lain, rahasia |

Render secara otomatis menyediakan environment marker `RENDER=true`. Script gagal tertutup apabila marker, mode hosted-demo, database host/name yang dikonfirmasi, atau DSN eksplisit tidak cocok. Script tidak membaca file .env untuk opt-in; tidak mereset akun yang sudah ada; menolak database yang berisi akun lain untuk bootstrap pertama; dan tidak mencetak kredensial. Tiga akun fiktif: `admin-demo@example.com`, `staff-demo@example.com`, `doctor-demo@example.com`. Password harus ditentukan oleh pemilik, bukan dimasukkan ke Git.

Setelah sukses login tiga akun, set `KLINIKFLOW_BOOTSTRAP_ACCOUNTS=false`, hapus tiga environment variables password bootstrap (bukan password akun di database), dan deploy kembali. Profil dokter kemudian dibuat melalui menu Manajemen Dokter oleh admin, seperti alur yang sudah ada. Jangan menjalankan bootstrap pada database lokal.

## 3. Monitoring (Web Service)

| Pengaturan | Nilai |
|---|---|
| Root Directory | websocket-server |
| Runtime | Node.js 24 (sesuai CI) |
| Build Command | `npm ci` |
| Start Command | `npm start` |

Environment Variables:

- `MONITOR_HOST=0.0.0.0`
- Jangan set MONITOR_PORT kecuali perlu; server menggunakan PORT dari Render. Default lokal tetap 8002.
- `KLINIKFLOW_API_URL`: URL HTTPS publik backend aktual.
- `MONITOR_ALLOWED_ORIGINS`: origin HTTPS frontend aktual (sementara gunakan not-configured.invalid sampai URL diketahui).

Endpoint health: `/health`. URL monitoring frontend: `wss://<domain-monitor-aktual>/ws/monitoring`. Gunakan satu instance karena daftar koneksi/presence berada di memori.

## 4. Rendering (Web Service)

| Pengaturan | Nilai |
|---|---|
| Root Directory | rendering-server |
| Runtime | Node.js 24 |
| Build Command | `npm ci` |
| Start Command | `npm start` |

Environment Variables:

- `RENDER_HOST=0.0.0.0`
- Jangan set RENDER_PORT; server menggunakan PORT dari Render. Default lokal tetap 8003.
- `KLINIKFLOW_API_URL`: URL HTTPS backend aktual.
- `RENDER_ALLOWED_ORIGINS`: origin HTTPS frontend aktual.
- `RENDER_FRONTEND_URL`: origin HTTPS frontend aktual (tautan kembali).
- `RENDER_PUBLIC_ORIGIN`: origin HTTPS rendering server aktual, tanpa path.

Jika frontend belum diketahui, set RENDER_ALLOWED_ORIGINS dan RENDER_FRONTEND_URL ke `https://not-configured.invalid` sementara. Setelah URL rendering tersedia, set RENDER_PUBLIC_ORIGIN dengan URL aktualnya. Saat origin HTTPS dikonfigurasi, cookie sesi rendering menggunakan Secure, HttpOnly, SameSite=Lax; logout memeriksa origin publik yang tepat. Token autentikasi tetap melalui POST, bukan URL. Server memproses CSR/SSR dari API asli. Gunakan satu instance karena sesi rendering tersimpan di memori.

## 5. Frontend (Static Site)

| Pengaturan | Nilai |
|---|---|
| Root Directory | frontend |
| Build Command | `npm ci && npm run build` |
| Publish Directory | dist |
| Runtime build | Node.js 24 |

Environment Variables (nilai publik, bukan rahasia):

- `VITE_API_URL=https://<domain-backend-aktual>`
- `VITE_MONITOR_WS_URL=wss://<domain-monitor-aktual>/ws/monitoring`
- `VITE_RENDER_URL=https://<domain-rendering-aktual>`

URL antrean FastAPI sudah otomatis menggunakan wss:// saat API https://. Setelah URL static site tersedia, masukkan origin aktual pada **ketiga** layanan backend/monitoring/rendering dan deploy ulang. Bila VITE_* berubah, frontend harus di-build/deploy ulang; jangan mengubah .env.local. Buka frontend melalui HTTPS, bukan localhost.

## 6. Uji setelah deployment

- Pastikan `/health` layanan backend, monitoring, rendering merespons; login ketiga akun.
- Pastikan endpoint data tanpa token ditolak dan pendaftaran publik ditolak dalam mode hosting.
- Uji seluruh alur pasien fiktif, dokter, jadwal, pendaftaran, antrean, pemeriksaan, laporan dan evaluator.
- Uji dua sesi browser berbeda, status FastAPI WebSocket dan Node monitoring terhubung melalui wss://, jumlah 2→1→2 dan push lima detik.
- Uji CSR dan SSR dari menu, link kembali ke domain hosting, cookie Secure, serta logout rendering. Jangan membuka token/kredensial pada tangkapan layar.
- Uji perangkat lain melalui internet. Periksa log layanan untuk error CORS, 403, koneksi, atau DB.
- Free instances dapat cold start setelah idle, dan jam free dibagi antar Web Service. PostgreSQL free terbatas masa pakai. Panaskan layanan sebelum demonstrasi; jangan mengklaim fitur online lulus sebelum tes cloud dilakukan.

**Jangan meng-host data klinis sungguhan pada konfigurasi demo ini.** Untuk produksi dibutuhkan evaluasi keamanan, ketersediaan, privasi, backup, dan pengelolaan akun yang lebih lengkap.

Rujukan resmi:
- https://render.com/docs/deploy-fastapi
- https://render.com/docs/web-services
- https://render.com/docs/websocket
- https://render.com/docs/static-sites
- https://render.com/docs/configure-environment-variables
- https://render.com/docs/environment-variables
- https://render.com/docs/free



## 7. Bukti pengujian tahap pertama

Pengujian regresi dijalankan pada salinan source dan database PostgreSQL sementara, bukan dengan mengubah data operasional.

| Pemeriksaan | Hasil |
|---|---|
| Integrasi API dan deployment configuration | 179 PASS |
| Browser end-to-end | 77 PASS |
| Backend pytest | 100 passed (1 peringatan deprecation Starlette/httpx) |
| Unit monitoring WebSocket | 4 passed |
| Unit CSR/SSR rendering | 9 passed |
| Build React/Vite dengan URL contoh HTTPS/WSS | Berhasil |
| Database PostgreSQL sementara | Dihapus setelah tes |
| Fingerprint 8 tabel database asli | Identik sebelum/sesudah |
| Fingerprint .env dan frontend/.env.local | Identik |
| Source frontend | Tidak berubah |

Percobaan pertama sempat mengalami timeout pada tampilan Swagger; pemeriksaan ulang penuh lulus. Angka pengujian unit bukan penjumlahan dari kasus integrasi. Hasil ini membuktikan kompatibilitas konfigurasi dan fungsi lokal, bukan bukti layanan sudah online. Deployment, domain aktual, koneksi TLS/WSS, dan pengujian lintas perangkat melalui internet dilakukan pada tahap berikutnya. Bukti log QA disimpan secara lokal di docs/materi3-local/final-testing/hosting-stage1-qa/ (diabaikan Git).
