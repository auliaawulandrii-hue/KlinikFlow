# Panduan demo dan indeks bukti KlinikFlow

Dokumen pendamping sebelum penyusunan laporan akhir. Gunakan data fiktif/database QA atau bukti yang sudah tersedia. Jangan menambah, mengedit, atau menghapus data klinik aktif hanya untuk demo.

## 1. Persiapan

- Ikuti [README](../README.md) untuk menjalankan FastAPI (8001), React/Vite (5173), WebSocket Node.js (8002), dan rendering Node.js (8003) pada empat terminal. Pastikan tidak ada dua proses pada port yang sama.
- Buka http://localhost:5173, login dengan akun yang sah untuk setiap role; buka Swagger di http://127.0.0.1:8001/docs.
- Gunakan akun admin/staff untuk pengelolaan; akun dokter untuk pencatatan pemeriksaan dan akses informasi klinis sesuai pasien yang ditangani. Jangan tampilkan password atau token pada rekaman.
- Pada database aktif, pilih pengujian baca-saja. Skenario CRUD/HTTP 500 hanya di database QA terpisah. Nomor telepon uji valid misalnya 081234567890 (12 digit) atau 0812345678901 (13 digit).

## 2. Urutan demonstrasi dan materi

| Materi | Apa yang diperlihatkan |
|---|---|
| 1 — Audit Log | Admin membuka Audit Log; total request, frekuensi status 200/404/500, IP unik; jelaskan persistensi pasca-restart dari hasil QA. |
| 2 — SOLID | Tunjukkan interface, implementasi laporan status/error/success, dependency injection, CSV; gunakan hasil tests/test_solid.py. |
| 3 — Git dan CI/CD | Riwayat branch/merge, tag versi terdahulu, workflow, hasil Actions untuk SHA yang sesuai. Jangan memakai bukti CI terdahulu seolah-olah untuk commit final. |
| 4 — Layered architecture | Jelaskan routes → service → repository serta schema, custom exception, error handling telepon dan detail pasien. |
| 5 — PostgreSQL | Tunjukkan ERD delapan tabel, ORM, migration dan bukti CRUD/FK pada database QA (tanpa kredensial). |
| 6 — REST API | Swagger, autentikasi, status kode, role, validasi dan endpoint detail/dashboard. Pilih GET untuk demonstrasi pada database aktif. |
| 7 — AI Evaluator | Pilih kunjungan fiktif; jelaskan output terstruktur grade, score, similarity dan notes. Evaluasi hanya kelengkapan dokumentasi, bukan diagnosis. |
| 8 — Retry dan fallback | Gunakan bukti kegagalan terkontrol, retry dan fallback berlabel. Jangan mematikan layanan utama untuk demonstrasi. |
| 9 — WebSocket | Buka Monitoring Real-Time pada dua sesi browser, lihat jumlah klien dan push setiap 5 detik. Perubahan antrean dari database uji tampil otomatis; tutup satu sesi untuk melihat presence turun. |
| 10 — CSR/SSR | Buka menu rendering, tunjukkan CSR loading/request dan data SSR dalam HTML awal; bandingkan Lighthouse Fast 3G yang sudah diukur. Gunakan hasil audit aktual, bukan simulasi. |

## 3. Alur fitur operasional untuk demo QA

1. Admin/staff melihat dashboard; cek angka pasien, dokter, kunjungan hari ini dan antrean aktif.
2. Pada database QA, tambah pasien dan jadwal lalu lakukan pendaftaran. Coba telepon tidak valid saat menyimpan; pastikan penambahan valid berhasil. Hapus hanya data uji tanpa relasi dan periksa nomor tampilan pasien.
3. Buat antrean dan panggil; jangan selesaikan sebelum dokter menyimpan pemeriksaan.
4. Dokter login dan menyimpan kunjungan; staff menyelesaikan antrean. Monitor dua sesi melihat pembaruan.
5. Buka Detail Data Pasien dari daftar: identitas, riwayat pendaftaran, antrean, pemeriksaan. Admin/staff tidak melihat isi klinis yang dibatasi; dokter melihat detail klinis sesuai penugasannya. Uji riwayat kosong dan tata letak pada layar kecil.
6. Tunjukkan AI Evaluator, laporan dan ekspor, serta CSR/SSR. Akhiri dengan logout.

## 4. Indeks bukti yang tersedia

Folder QA final lokal: `docs/materi3-local/final-testing/finalization-qa/`. Screenshot 01–28 dibuat dari data fiktif di database terpisah. Nama di bawah relatif terhadap folder tersebut.

| Bukti | File |
|---|---|
| Dashboard | 01-Dashboard.png, 18-Dashboard-active-queue.png, 19-Dashboard-visit.png, 20-Dashboard-completed.png, 21-Dashboard-error.png |
| Pasien, dokter, jadwal, pendaftaran | 02-Patient-CRUD.png, 03-Doctor.png, 04-Schedule.png, 05-Registration.png |
| Error handling dan urutan tampilan pasien | 22-Phone-Invalid.png, 23-Patient-Sequential.png |
| Detail pasien | 24-Patient-Detail-Admin.png, 25-Patient-Detail-Empty.png, 26-Patient-Detail-Error.png, 27-Patient-Detail-Doctor.png, 28-Patient-Detail-Mobile.png |
| Antrean dan kunjungan | 06-Queue-before-exam.png, 07-Visit-saved.png, 08-Queue-completed.png |
| AI normal/fallback | 09-AI-success.png, 10-AI-fallback.png |
| Monitoring WebSocket | 11-Monitor-two-clients.png, 12-Monitor-one-client.png |
| Audit, laporan, API | 13-Audit-Log.png, 14-Report.png, 17-Swagger.png, Report-QA.csv |
| CSR dan SSR | 15-CSR.png, 16-SSR.png |
| Pengujian otomatis | Final-QA-API-results.json, Final-QA-browser-results.json, 03-frontend-build.txt, 04-browser-e2e.txt, 05-pytest.txt, 06-websocket-unit.txt, 07-rendering-unit.txt |

Bukti per materi tambahan: `docs/materi1/` (audit), `docs/materi10/` (Lighthouse-CSR.html/.json/.png, Lighthouse-SSR.html/.json/.png, lighthouse-results.json), `docs/materi3-local/` (GitHub-Repository.png, GitHub-Tag-v1.0.0.png, GitHub-Actions-Success.png dan GitHub-Actions-Verify.png dari versi sebelumnya). [Actions terbaru sebelum finalisasi lokal](https://github.com/auliaawulandrii-hue/KlinikFlow/actions/runs/51811570736) adalah b326baf, 19/19 tahap sukses. CI remote commit baru perlu diverifikasi sesudah push. Bukti mentah lokal tidak otomatis tersedia pada clone GitHub.

## 5. Bahan laporan

Gunakan [PRD](PRD.md), [diagram](Diagrams.md), [API](API-Documentation.md), [hasil pengujian](Hasil-Pengujian-Lanjutan.md), [checklist keamanan](Keamanan-dan-Checklist.md), [Git/CI](Git-dan-CI-CD.md), serta dokumentasi khusus Materi 1, 7–8, 9 dan 10. Susun pembahasan tiap materi dengan ketentuan soal, implementasi, potongan kode relevan, pengujian aktual, dan bukti. Jelaskan keterbatasan pengukuran Lighthouse dan keamanan lokal. Sebelum menyertakan screenshot, verifikasi isi dan redaksi informasi sensitif. Laporan akhir dan oral defense belum dibuat pada tahap finalisasi dokumentasi ini.
