# Final testing KlinikFlow — 26 Desember 2026 (WITA)

Pengujian ulang dilakukan pada sumber `main` berbasis commit `b326baf` beserta perubahan detail pasien dan UI final yang belum dipublikasikan saat tes. Semua rekaman pengujian bersifat fiktif.

| Pemeriksaan | Hasil aktual |
|---|---|
| Integrasi API, PostgreSQL, WebSocket, rendering, dan regresi | 171/171 lulus |
| Browser Chrome end-to-end (desktop dan detail pasien mobile 390 × 844) | 69/69 lulus, tidak ada temuan |
| Backend pytest | 88 lulus, 0 gagal, 1 peringatan deprecation Starlette/TestClient |
| WebSocket Node.js | 4/4 lulus |
| Rendering CSR/SSR Node.js | 7/7 lulus |
| Frontend Vite build | Berhasil |
| Migration PostgreSQL dari database kosong | Berhasil |
| Database PostgreSQL khusus pengujian | Dibuat, digunakan, lalu dihapus |
| Data klinik dan audit log aktif | Seluruh 8 tabel memiliki jumlah dan fingerprint isi identik sebelum/sesudah |
| File .env | Fingerprint identik sebelum/sesudah |
| Git worktree selama pengujian | Tidak berubah |

Jumlah di atas merupakan pemeriksaan dari suite berbeda, bukan jumlah kasus unik yang dijumlahkan. Skrip QA mengarsipkan kode, menyalin perubahan yang diuji, menggunakan port bebas dan database PostgreSQL sementara; koneksi klinik aktif hanya dipakai untuk SELECT dalam transaksi read-only. Tidak ada data klinik atau kata sandi yang diubah dan server utama tidak dihentikan.

## Cakupan

- Login/logout, hak akses admin/staff/dokter; dashboard dengan agregasi database dan state error.
- Pasien: CRUD, telepon 12–13 digit awalan 08, nomor tampilan berurutan tanpa mengganti primary key, pencarian, detail baca-saja, riwayat kosong/error, pembatasan isi klinis sesuai penugasan dokter, respons `Cache-Control: no-store`.
- Dokter, jadwal, pendaftaran, antrean; pemeriksaan wajib tersimpan sebelum penyelesaian antrean, validasi dan respons kegagalan.
- AI Evaluator: output terstruktur, mock normal, retry/fallback dan validasi izin; audit 200, 404, 500, persistensi setelah restart; polimorfisme laporan dan ekspor CSV.
- WebSocket: pembaruan antrean, dua klien terhubung, push setiap 5 detik, pengurangan jumlah klien saat keluar.
- CSR/SSR: sesi terautentikasi, angka dari PostgreSQL pengujian, CSR loading/error/retry, HTML SSR tanpa JavaScript, Swagger.
- UI: padding form dan panel monitoring, label pendaftaran, navigasi/aksi detail, layout mobile tanpa overflow horizontal pada detail.

## Bukti lokal

Folder `docs/materi3-local/final-testing/finalization-qa/` memuat:

- `Final-QA-API-results.json` (171 pemeriksaan, verifikasi data dan environment), `Final-QA-browser-results.json` (69 pemeriksaan).
- `03-frontend-build.txt`, `04-browser-e2e.txt`, `05-pytest.txt`, `06-websocket-unit.txt`, `07-rendering-unit.txt`.
- Screenshot 01–28, termasuk detail admin, kosong, error, dokter dan mobile; data uji fiktif.
- CSV ekspor dari database QA sementara.

Bukti mentah tidak dilacak Git; simpan lokal untuk penyusunan laporan. Lihat [indeks bukti dan panduan demo](Panduan-Demo-dan-Bukti.md).

## Lighthouse dan CI/CD

Lighthouse Materi 10 telah diukur sebelumnya memakai data asli dengan profil Fast 3G (CSR 100/100, SSR 100/100); metrik dan batasan ada di [Materi 10](Materi-10-CSR-SSR-Lighthouse.md). Audit Lighthouse tidak diulang pada final testing ini karena server rendering tersendiri tidak berubah; fungsi CSR/SSR tetap diuji ulang dengan Chrome.

[GitHub Actions untuk commit b326baf](https://github.com/auliaawulandrii-hue/KlinikFlow/actions/runs/51811570736) lulus 19/19 tahap. Commit final lokal memiliki hasil QA di atas; CI remote untuk commit baru belum diverifikasi sampai commit dipush. Peringatan deprecation bukan kegagalan; pembaruan dependensi ditunda agar tidak mengubah fitur stabil.
