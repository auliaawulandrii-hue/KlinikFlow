# Keamanan dan checklist tugas akhir

## Risiko dan mitigasi
| Risiko | Mitigasi yang diterapkan | Batasan |
|---|---|---|
| SQL injection dan data tidak valid | SQLAlchemy ORM, Pydantic, pemeriksaan aturan bisnis dan constraint FK | Akses langsung DB tetap harus dibatasi. |
| Pencurian kredensial | Argon2 untuk hash password; JWT dari env; .env dan log diabaikan Git | Riwayat Git sebelumnya memuat konfigurasi koneksi database yang sama dengan lokal. .env.example kini placeholder, tetapi kredensial lama perlu dirotasi secara terkoordinasi; tidak diubah otomatis. |
| Akses tanpa izin | Dependency autentikasi dan role; audit detail admin; WebSocket memeriksa token; rendering memakai sesi HttpOnly | Sistem demo lokal. Role staff yang dibuat lewat registrasi publik dan akses rekam medis perlu peninjauan lebih ketat sebelum deployment. |
| Kebocoran informasi melalui log | Audit memakai metadata template endpoint; log evaluasi hanya tipe kesalahan dan metadata hasil | Hindari menyimpan data klinik di bukti tugas publik. |
| Origin tidak sah | CORS localhost frontend; kontrol origin WebSocket dan rendering | HTTP lokal; gunakan HTTPS/WSS jika produksi. |
| Kegagalan layanan | Retry terbatas, fallback berlabel, pesan kesalahan aman | Buffer audit sementara tidak permanen saat DB mati. |

## Checklist
| Materi | Bukti |
|---|---|
| 1 | Audit Log, migration permanen, pengujian dan screenshot di docs/materi1. |
| 2 | IReportGenerator/IDataExporter, tiga generator + penambahan implementasi dalam test, ReportService injection, tests/test_solid.py. |
| 3 | Git, branch feature dan merge historis tersedia; .gitignore dan .env.example aman; scripts/check_environment.py. Tag v1.0.0, commit/push perubahan terakhir, dan bukti GitHub masih perlu dilakukan. |
| 4 | Presentation/business_logic/data_access, custom patient exceptions, error handling, validasi dan tes. |
| 5 | PostgreSQL aktual, delapan tabel, ORM, migration, ERD; tes CRUD/FK terisolasi. |
| 6 | REST API, Swagger, Pydantic, test 201/200/204/404/422/409 dan role. |
| 7 | GradingSummary, IAIEvaluator, 2 implementasi, service injection, validasi output. |
| 8 | Retry + exponential backoff + fallback dan JSONL, skenario tes lengkap. |
| 9 | Node WebSocket + push 5 detik, dua klien dan screenshot. |
| 10 | CSR/SSR data aktual, Lighthouse Fast 3G dan bukti di docs/materi10. |

## Dokumen, pengujian, dan rilis
PRD, Use Case, Class Diagram, ERD dan API inventory disimpan di docs. Diagram Mermaid harus dirender saat menyiapkan laporan final. GitHub Actions disiapkan pada .github/workflows/ci.yml; pipeline baru benar-benar berjalan setelah commit/push atau workflow_dispatch di GitHub. Screenshot hasil GitHub Actions tidak dibuat-buat. Demo lokal tetap menjadi jalur yang sah jika deployment tidak memungkinkan. Oral Code Defense perlu dipraktikkan oleh mahasiswa.
