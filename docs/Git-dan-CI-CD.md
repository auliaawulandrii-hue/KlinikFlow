# Git dan CI/CD — persiapan rilis KlinikFlow

## Workflow
Repository: https://github.com/auliaawulandrii-hue/KlinikFlow

- Branch main menyimpan versi integrasi.
- Branch yang telah ada: feat/audit-log, feat/solid, feat/layered-architecture, feat/postgresql-integration, feat/auth-rbac, feat/frontend-nextjs.
- Merge historis feat/audit-log, feat/solid, layered architecture dan database tetap dipertahankan; tidak ada rewrite history.
- Branch feat/final-integration berisi penyempurnaan materi 1–10, test, pengamanan template environment, dan dokumen rilis.
- Integrasi dilakukan dengan merge --no-ff dan tag rilis v1.0.0 setelah pemeriksaan lokal.
- Pipeline .github/workflows/ci.yml menjalankan pemeriksaan kode, migration PostgreSQL pada service CI terpisah, pytest, npm ci, tes WebSocket dan CSR/SSR, serta build React.

## Kebijakan file
.env, secret/token lokal, logs, node_modules, .venv, dist, laporan CSV hasil ekspor, tangkapan layar klinik, dan laporan Lighthouse mentah tidak dimasukkan ke commit ini. Bukti asli tetap ada pada folder proyek lokal; ringkasan metrik dan dokumentasi yang tidak berisi rahasia dapat diikutkan. File clinic-report.csv hasil ekspor dikeluarkan dari tracking, tidak dihapus dari perangkat.

Konfigurasi database aktual sebelumnya pernah masuk riwayat Git. .env.example kini berupa placeholder. Rotasi kredensial lama perlu dilakukan atau dikonfirmasi oleh pemilik database; jangan mengubah konfigurasi proyek lain secara sepihak. Tidak ada nilai rahasia ditampilkan pada bukti.

## Pemeriksaan dan pengumpulan bukti
- Pemeriksaan lokal: lihat Hasil-Pengujian-Lanjutan.md.
- Setelah commit/push disetujui dan workflow dijalankan, buka tab Actions pada repository; pilih workflow KlinikFlow CI. Simpan screenshot hasil lengkap, termasuk nama job dan status setiap tahap.
- Bukti branch, merge, commit, tag dapat dibuat dari halaman GitHub atau dari git branch, git log --graph --oneline --decorate --all, git log --merges --oneline, dan git tag.
- Bukti screenshot dari demonstrasi lokal tidak menggantikan screenshot pipeline GitHub; beri label lokal atau remote sesuai sumber sebenarnya.
- Jangan unggah screenshot yang memuat data pasien, token, atau konfigurasi rahasia.
