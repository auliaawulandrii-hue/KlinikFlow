# API Documentation — KlinikFlow

Sumber: spesifikasi OpenAPI FastAPI yang dihasilkan dari route aktual. Base URL: http://127.0.0.1:8001. Swagger: /docs, schema JSON: /openapi.json.
Otorisasi menggunakan Bearer JWT; route bertanda JWT memeriksa akun aktif serta role yang ditetapkan route. Respons 401: tidak terautentikasi, 403: tidak diizinkan. Validasi Pydantic dapat menghasilkan 422. Aturan bisnis dapat menghasilkan 400/404/409.

| Method | Endpoint | Fungsi | Akses | Status sukses |
|---|---|---|---|---|
| POST | `/auth/register` | Register | Publik | 201 |
| POST | `/auth/login` | Login | Publik | 200 |
| GET | `/auth/me` | Get My Profile | JWT | 200 |
| GET | `/api/dashboard/summary` | Ringkasan statistik klinik (agregat) | JWT: admin, staff, doctor | 200 |
| GET | `/api/patients` | Get Patients | JWT | 200 |
| POST | `/api/patients` | Create Patient | JWT | 201 |
| GET | `/api/patients/{patient_id}` | Get Patient | JWT | 200 |
| GET | `/api/patients/{patient_id}/detail` | Identitas, umur, dan riwayat operasional satu pasien (read-only) | JWT: admin, staff, doctor | 200 |
| PUT | `/api/patients/{patient_id}` | Update Patient | JWT | 200 |
| DELETE | `/api/patients/{patient_id}` | Delete Patient | JWT | 204 |
| GET | `/api/doctors` | Get Doctors | JWT | 200 |
| POST | `/api/doctors` | Create Doctor | JWT | 201 |
| GET | `/api/doctors/{doctor_id}` | Get Doctor | JWT | 200 |
| PUT | `/api/doctors/{doctor_id}` | Update Doctor | JWT | 200 |
| DELETE | `/api/doctors/{doctor_id}` | Delete Doctor | JWT | 204 |
| GET | `/api/schedules` | Get Schedules | JWT | 200 |
| POST | `/api/schedules` | Create Schedule | JWT | 201 |
| GET | `/api/schedules/{schedule_id}` | Get Schedule | JWT | 200 |
| PUT | `/api/schedules/{schedule_id}` | Update Schedule | JWT | 200 |
| DELETE | `/api/schedules/{schedule_id}` | Delete Schedule | JWT | 204 |
| GET | `/api/schedules/doctor/{doctor_id}` | Get Schedules By Doctor | JWT | 200 |
| GET | `/api/registrations` | Get Registrations | JWT | 200 |
| POST | `/api/registrations` | Create Registration | JWT | 201 |
| GET | `/api/registrations/{registration_id}` | Get Registration | JWT | 200 |
| PUT | `/api/registrations/{registration_id}` | Update Registration | JWT | 200 |
| DELETE | `/api/registrations/{registration_id}` | Delete Registration | JWT | 204 |
| GET | `/api/registrations/patient/{patient_id}` | Get Registrations By Patient | JWT | 200 |
| GET | `/api/registrations/schedule/{schedule_id}` | Get Registrations By Schedule | JWT | 200 |
| GET | `/api/queues` | Get Queues | JWT | 200 |
| POST | `/api/queues` | Create Queue | JWT | 201 |
| GET | `/api/queues/{queue_id}` | Get Queue | JWT | 200 |
| GET | `/api/queues/schedule/{schedule_id}` | Get Queues By Schedule | JWT | 200 |
| PATCH | `/api/queues/{queue_id}/status` | Update Queue Status | JWT | 200 |
| GET | `/api/visits` | Get Visits | JWT | 200 |
| POST | `/api/visits` | Create Visit | JWT | 201 |
| GET | `/api/visits/{visit_id}` | Get Visit | JWT | 200 |
| PATCH | `/api/visits/{visit_id}` | Update Visit | JWT | 200 |
| GET | `/api/visits/registration/{registration_id}` | Get Visit By Registration | JWT | 200 |
| POST | `/api/ai-evaluator/evaluate` | Evaluate Documentation | JWT | 200 |
| GET | `/` | Home | Publik | 200 |
| GET | `/health` | Health Check | Publik | 200 |
| GET | `/audit-logs` | Get Audit Logs | JWT | 200 |
| GET | `/reports` | Get Report | JWT | 200 |
| GET | `/reports/export` | Export Report | JWT | 200 |

## Contoh request (data fiktif)

POST /api/patients: name, birth_date (YYYY-MM-DD), phone, address. POST /api/registrations: patient_id, schedule_id, complaint. ID pendaftaran merupakan primary key relasional; tidak ada kebutuhan tiket/token transaksi publik tambahan.
POST /api/ai-evaluator/evaluate: diagnosis, treatment, notes. Response mencakup score, grade, similarity_score, notes, status, checks, summary, disclaimer, evaluator, source, attempts, fallback_used. Nilai similarity_score merepresentasikan kelengkapan, bukan akurasi diagnosis.

## WebSocket dan rendering
- FastAPI: ws://127.0.0.1:8001/ws/queues, autentikasi melalui pesan awal. Event antrean dan kunjungan, tanpa data rekam medis.
- Node.js: ws://127.0.0.1:8002/ws/monitoring, autentikasi, presence dan server push tiap 5 detik.
- Rendering Node.js: POST /session, GET /csr, GET /ssr, GET /api/queue-summary, dan sesi logout. Buka melalui menu CSR & SSR; token tidak ada dalam URL.

Detail request, response, skema dan role dapat diperiksa pada kode route dan Swagger. Jangan masukkan data pasien asli atau token ke screenshot publik.


## Ringkasan Dashboard

`GET /api/dashboard/summary` membaca empat agregat dalam satu query SQLAlchemy, tanpa mengirim data identitas atau rekam medis. Respons: `total_patients`, `total_doctors`, `visits_today`, `active_queues` (integer nonnegatif) dan `clinic_date` (tanggal WITA). Total dokter adalah jumlah baris master dokter. Kunjungan hari ini dihitung dari `visit_time` dalam rentang hari WITA, bukan tanggal pendaftaran atau jadwal. Antrean aktif mencakup `waiting` dan `called`; `completed` tidak dihitung.

Dashboard memuat data saat dibuka dan diperbarui ketika menerima event `/ws/queues` yang relevan, koneksi kembali terhubung, tab aktif, atau setiap 30 detik saat terlihat. Endpoint bersifat read-only dan dilindungi JWT. Tidak perlu migration baru.

## Validasi telepon pasien

POST /api/patients dan PUT /api/patients/{patient_id} mengharuskan phone berupa string 12 atau 13 digit angka ASCII dan diawali 08 (contoh 081234567890 atau 0812345678901). Input yang tidak sesuai menghasilkan HTTP 422. GET tetap dapat mengembalikan nomor lama tanpa mengubah data. Nomor urut PT-xxx di daftar pasien merupakan nomor tampilan; ID permanen database tetap digunakan untuk seluruh endpoint dan relasi.

## Detail Data Pasien

GET /api/patients/{patient_id}/detail mengembalikan patient (skema PatientResponse), age_years berdasarkan tanggal WITA, dan history (pendaftaran, jadwal/dokter, nomor/status antrean, status/waktu pemeriksaan). Riwayat diurutkan terbaru dan hanya untuk patient_id yang diminta. Pasien tanpa riwayat mendapat array kosong; pasien tidak ditemukan 404; autentikasi 401/403. Nomor lama tetap dapat dibaca. Cache-Control: no-store. Catatan klinis (keluhan, diagnosis, tindakan, catatan tambahan) diisi hanya jika akun dokter bertugas pada jadwal tersebut; peran lain menerima null. Endpoint lama dan hak aksesnya tidak diubah. Tidak ada migration atau perubahan data.
