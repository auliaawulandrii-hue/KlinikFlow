# Keamanan dan checklist tugas akhir

## Risiko dan mitigasi

| Risiko | Mitigasi yang diterapkan | Batasan |
|---|---|---|
| SQL injection dan data tidak valid | SQLAlchemy ORM, Pydantic, pemeriksaan aturan bisnis dan constraint FK; nomor telepon 12–13 digit awalan 08 | Akses langsung DB tetap harus dibatasi; nomor lama tidak diubah otomatis. |
| Pencurian kredensial | Argon2 untuk hash password; JWT dari env; .env dan log diabaikan Git | Riwayat Git sebelumnya memuat konfigurasi koneksi yang sama dengan lokal. .env.example kini placeholder, tetapi kredensial lama perlu dirotasi secara terkoordinasi; tidak diubah otomatis. |
| Akses tanpa izin | Dependency autentikasi dan role; audit detail admin; WebSocket memeriksa token; rendering memakai sesi HttpOnly; endpoint detail pasien baca-saja dengan pembatasan isi klinis sesuai penugasan dokter | Sistem demo lokal. Registrasi publik yang menghasilkan role staff dan akses rekam medis perlu peninjauan lebih ketat sebelum deployment. |
| Kebocoran informasi | Audit memakai metadata template endpoint; log evaluasi hanya tipe kesalahan dan metadata hasil; respons detail tidak boleh di-cache | Jangan menyimpan data klinik asli di bukti tugas publik. |
| Origin tidak sah | CORS localhost frontend; kontrol origin WebSocket dan rendering | HTTP lokal; gunakan HTTPS/WSS jika produksi. |
| Kegagalan layanan | Retry terbatas, fallback berlabel, pesan kesalahan aman, reconnect WebSocket | Buffer audit sementara tidak permanen saat DB mati. |
| Data hilang atau berubah saat tes | PostgreSQL khusus QA, transaksi snapshot read-only untuk database aktif, pengujian dan verifikasi fingerprint | Jangan melakukan CRUD demonstrasi pada data asli. |

## Checklist

| Materi | Bukti implementasi |
|---|---|
| 1 | Audit Log, migration permanen, pengujian 200/404/500 dan persistensi restart; screenshot di docs/materi1 serta QA final. |
| 2 | IReportGenerator/IDataExporter, tiga generator + implementasi tambahan dalam test, ReportService injection, tests/test_solid.py. |
| 3 | Git, branch feature dan merge historis tersedia; .gitignore, .env.example, scripts/check_environment.py; tag v1.0.0 versi terdahulu dan Actions 19/19 pada b326baf; commit final lokal menunggu verifikasi CI remote setelah push. |
| 4 | Presentation/business_logic/data_access, custom patient exceptions, error handling, validasi dan tes; detail pasien mengikuti arsitektur. |
| 5 | PostgreSQL aktual, delapan tabel, ORM, migration, ERD; tes CRUD/FK terisolasi, data aktif identik. |
| 6 | REST API, Swagger, Pydantic, test 201/200/204/401/403/404/422/409 dan role; endpoint dashboard dan detail pasien. |
| 7 | GradingSummary, IAIEvaluator, 2 implementasi, service injection, validasi output. |
| 8 | Retry + exponential backoff + fallback dan JSONL, skenario tes lengkap. |
| 9 | Node WebSocket + push 5 detik, dua klien, presence dan pembaruan antrean, screenshot. |
| 10 | CSR/SSR data aktual; audit Lighthouse Fast 3G sebelumnya, bukti di docs/materi10; fungsi diuji ulang di QA final. |

## Finalisasi sebelum laporan

PRD, Use Case, Class Diagram, ERD dan API inventory tersedia di docs. [Hasil pengujian final](Hasil-Pengujian-Lanjutan.md) mencatat 171/171 integrasi dan 69/69 browser, 88 pytest, 4 WebSocket, 7 rendering; build lulus. Detail pasien dan UI telah ditambahkan tanpa perubahan skema DB. [Panduan demo dan indeks bukti](Panduan-Demo-dan-Bukti.md) menghubungkan materi 1–10 dengan bukti yang tersedia.

Item yang masih harus dilakukan sebelum pengumpulan: push commit final dan cek CI remote pada SHA final, pilih atau redaksi bukti screenshot agar tidak memuat data asli, susun laporan sesuai format soal, serta latihan Oral Code Defense oleh mahasiswa. Tidak ada klaim deployment publik atau audit keamanan produksi; demo lokal tetap menjadi jalur jika deployment tidak memungkinkan. Rotasi kredensial lama ditunda atas arahan pemilik database.
