# Hasil pengujian lanjutan — 25 Desember 2026 (WITA)

| Pemeriksaan | Hasil aktual |
|---|---|
| Backend pytest | 65 lulus, 0 gagal; 1 peringatan deprecation Starlette/TestClient |
| WebSocket Node.js | 4 lulus, 0 gagal |
| Rendering CSR/SSR Node.js | 7 lulus, 0 gagal |
| Frontend Vite build | Berhasil (2313 modul) |
| Python compileall dan Node source check | Berhasil |
| Materi 3 SECRET_TOKEN | Terkonfigurasi; nilai tidak dicetak |
| Migration PostgreSQL dari database kosong | Berhasil sampai 4f01a9d5c301 |
| PostgreSQL CRUD dan Foreign Key | Berhasil termasuk penolakan foreign key invalid, rollback |
| Data operasional asli | Jumlah pasien 3, akun 3, dokter 1, jadwal 2, pendaftaran 3, antrean 3, kunjungan 3; tidak berubah |

Pengujian CRUD PostgreSQL dilakukan pada database terpisah unik yang dibuat menggunakan scripts/verify_postgres.py, kemudian dihapus setelah tes. Tidak ada operasi INSERT/UPDATE/DELETE pada tabel klinik aktif. Pytest menggunakan SQLite sementara. Tidak ada port server utama diubah dan tidak ada proses utama dihentikan.

AI Evaluator normal/fallback diuji melalui TestClient, termasuk HTTP 200, 422, 403 dan 502 saat skema output tidak valid. Frontend dibangun ulang, namun evaluasi pada antarmuka Chrome dengan sesi pengguna aktif belum diuji ulang pada tahap ini. Pengujian Lighthouse sebelumnya untuk Materi 10 tidak diulangi karena kode rendering tidak diubah.

CI lokal lolos pemeriksaan di atas; pipeline GitHub Actions belum dijalankan pada remote. Rilis, tag, screenshot CI dan bukti repository menunggu commit/push. Kredensial database lama yang pernah berada di .env.example perlu diganti secara terkoordinasi sebelum rilis/publikasi; nilai yang aktif tidak diubah dalam pengerjaan ini.
