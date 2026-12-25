# Git dan CI/CD — finalisasi lokal KlinikFlow

Repository: https://github.com/auliaawulandrii-hue/KlinikFlow

## Workflow dan riwayat

- Branch `main` menyimpan versi integrasi.
- Branch historis: `feat/audit-log`, `feat/solid`, `feat/layered-architecture`, `feat/postgresql-integration`, `feat/auth-rbac`, `feat/frontend-nextjs`, serta `feat/final-integration`.
- Merge historis tetap dipertahankan; tidak ada rewrite history.
- Tag `v1.0.0` tersedia dan menunjuk versi terdahulu (`8038ebf`); tidak dipindahkan ke commit final.
- Perubahan detail pasien, UI, dan dokumentasi final diintegrasikan pada `main` lokal. Periksa commit terbarunya dengan `git log -1 --oneline`.
- Commit terakhir yang telah dipublikasikan saat finalisasi lokal: `b326baf`. [Run GitHub Actions](https://github.com/auliaawulandrii-hue/KlinikFlow/actions/runs/51811570736) sukses, 19/19 tahap. Tidak mengklaim run ini menguji commit final baru.
- Pipeline `.github/workflows/ci.yml` memeriksa environment, migration pada service PostgreSQL CI terpisah, pytest, npm ci, tes WebSocket dan CSR/SSR, serta build React.
- Commit final harus dipush untuk menjalankan CI remote terhadap commit final; statusnya saat ini menunggu push. Lihat [hasil QA lokal](Hasil-Pengujian-Lanjutan.md).

## Kebijakan file dan kredensial

.env, secret/token lokal, logs, node_modules, .venv, dist, laporan CSV hasil ekspor, tangkapan layar klinik, dan laporan Lighthouse mentah tidak dimasukkan dalam commit finalisasi. Bukti asli disimpan pada folder lokal; dokumentasi dan diagram tanpa rahasia dapat dilacak Git. File clinic-report.csv yang sebelumnya dikeluarkan dari tracking tetap disimpan pada perangkat.

Konfigurasi database aktual sebelumnya pernah masuk riwayat Git. .env.example sekarang menggunakan placeholder. Rotasi kredensial lama diperlukan secara terkoordinasi sebelum deployment; sesuai arahan pemilik, password dan konfigurasi aktif tidak diubah pada tahap finalisasi. Jangan mengubah konfigurasi proyek lain secara sepihak.

## Bukti dan langkah verifikasi remote

- `git status -sb`, `git log -1 --oneline`, `git log --graph --oneline --decorate --all`, `git log --merges --oneline`, `git tag` menunjukkan status dan riwayat lokal.
- Bukti repository, tag, dan Actions versi sebelumnya disimpan pada `docs/materi3-local/`; cek SHA dan tanggal pada bukti sebelum dipakai.
- Setelah push commit final: buka tab Actions, cari workflow KlinikFlow CI dengan SHA yang sama, tunggu hasil, lalu ambil screenshot run dan seluruh tahap job.
- Bukti QA lokal bukan pengganti pipeline remote. Jangan unggah screenshot yang berisi informasi pasien asli, token, atau konfigurasi rahasia.
