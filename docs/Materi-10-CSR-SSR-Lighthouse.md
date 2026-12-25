# Materi 10 — CSR, SSR & Lighthouse (Data Asli KlinikFlow)

## Tujuan dan arsitektur
Membandingkan rendering CSR dan SSR dengan sumber statistik antrean yang sama langsung dari database PostgreSQL KlinikFlow.

- Frontend React (5173) memiliki menu CSR & SSR. FastAPI (8001) dan WebSocket Materi 9 (8002) tetap menggunakan kode, database, serta konfigurasi yang sudah berjalan.
- Rendering server Node.js (127.0.0.1:8003) memakai endpoint FastAPI yang sudah ada, `GET /api/queues`, dengan JWT pengguna. FastAPI memeriksa akun aktif, token, dan role admin, staff, doctor.
- Node.js mengubah daftar antrean **di sisi server** menjadi empat angka (total, waiting, called, completed). Tidak ada nama, diagnosis, registration ID, queue ID, atau token yang dikirim ke halaman statistik. Semua jadwal tercakup.
- Tidak ada migration, seed, pembuatan/pengubahan pasien, maupun penulisan data antrean pada database dalam perubahan ini.
- Data simulasi tidak lagi digunakan oleh server. Dataset dan bukti simulasi sebelumnya diarsipkan di `docs/materi10-simulasi/`.
- CSR: HTML awal menampilkan loading, lalu browser memanggil API Node.js `GET /api/queue-summary`; Node.js mengambil data aktual melalui FastAPI. Error/retry ditangani, tanpa fallback angka fiktif.
- SSR: Node.js mengambil data aktual ke FastAPI dan memasukkan hasil ke HTML awal. Tidak ada browser fetch JSON tambahan.
- Kedua metode menggunakan markup, validasi, CSS dan sumber data yang sama. Pembaruan didapat dari pemuatan halaman; modul Materi 9 tetap menangani antrean real-time.

## Keamanan akses rendering
Menu frontend membuka mode CSR/SSR dengan POST ke /session menggunakan token login yang ada. Token tidak berada pada URL atau riwayat browser. Node.js memeriksa Origin frontend, memvalidasi akses ke FastAPI, kemudian menerbitkan ID sesi acak pada cookie HttpOnly SameSite=Lax. JWT hanya disimpan di memori Node.js. Sesi rendering berlaku maksimal 10 menit atau hingga kedaluwarsa JWT, mana yang lebih dulu. Setiap permintaan data kembali dicek FastAPI. Tombol Akhiri sesi rendering menghapus sesi; logout frontend tidak secara otomatis membatalkan sesi rendering terpisah, sehingga gunakan tombol tersebut bila selesai. Server bind loopback; konfigurasi HTTP ini untuk demonstrasi lokal. Akses tanpa sesi menghasilkan HTTP 401, bukan data asli; sesi kedaluwarsa harus dibuka ulang melalui menu KlinikFlow.

## Cara menjalankan dan menguji
Jalankan layanan FastAPI dan frontend seperti biasa. Di terminal baru pada folder utama:
```powershell
cd rendering-server
npm start
```
Login ke http://localhost:5173, pilih CSR & SSR, lalu klik Buka halaman CSR atau Buka halaman SSR. Halaman direct tanpa sesi menolak akses, jadi buka melalui menu.

1. CSR: DevTools Network -> Fetch/XHR -> reload. /api/queue-summary muncul. HTML awal (View Source) belum mengandung data-value. Throttling lambat memperlihatkan loading.
2. SSR: reload, Fetch/XHR tidak memanggil /api/queue-summary; angka tersedia di View Source.
3. Blokir hanya /api/queue-summary pada CSR. Pesan kesalahan dan Coba lagi muncul. Lepaskan blokir dan klik Coba lagi; angka aktual muncul kembali.
4. Bandingkan kedua tampilan dengan statistik antrean asli. Tidak perlu mengubah data klinis hanya untuk pengujian.
5. Akhiri sesi rendering; akses langsung tidak lagi menampilkan statistik.

## Lighthouse Fast 3G — hasil aktual
Audit 25 Desember 2026 dilakukan dengan Lighthouse 13.9.1 dan Google Chrome Headless 159. Profil mobile, DevTools network throttling 1600 kbps download / 750 kbps upload / latency 150 ms; CPU slowdown 4x. Satu audit navigasi per halaman. Profil Chrome bersih dan terpisah, dengan cookie sesi yang dibuat sebelum audit (storage reset dinonaktifkan agar sesi autentikasi tidak terhapus), no-store, tanpa delay buatan. Audit mengonfirmasi respons statistik aktual selama navigasi yang diukur; jumlah antrean sebelum, selama, dan sesudah audit sama. Query PostgreSQL independen juga memverifikasi angka berikut.

| Statistik | CSR | SSR |
|---|---:|---:|
| Total | 3 | 3 |
| Menunggu | 0 | 0 |
| Dipanggil | 0 | 0 |
| Selesai | 3 | 3 |

| Metrik | CSR | SSR |
|---|---:|---:|
| First Contentful Paint (FCP) | 1.187656 s (1,2 s pada laporan) | 1.072733 s (1,1 s pada laporan) |
| Largest Contentful Paint (LCP) | 1.187656 s (1,2 s pada laporan) | 1.072733 s (1,1 s pada laporan) |
| Performance Score | 100/100 | 100/100 |

Pada sampel ini FCP dan LCP SSR lebih cepat sebesar 114,923 ms (9,68% dibanding CSR). Kedua skor mencapai 100. SSR menampilkan angka sejak HTML awal; CSR memerlukan JavaScript dan request API browser. FCP/LCP bukan ukuran waktu seluruh data selesai dimuat. Pengukuran sekali per metode pada kondisi lokal tidak membuktikan SSR selalu unggul; ulangi beberapa kali untuk penelitian performa yang lebih kuat. Laporan terbaru menggantikan laporan berbasis simulasi.

## Mengulang Lighthouse
Hentikan hanya rendering-server yang berjalan di 8003; backend 8001, frontend 5173, WebSocket 8002 tetap berjalan. Dalam rendering-server:
```powershell
npm run audit
node capture-reports.mjs
```
Masukkan email dan password akun KlinikFlow ketika diminta (password tidak ditampilkan). Token tidak ditulis ke file. Skrip memulai/menutup server rendering sendiri dan menggunakan sesi Chrome independen. Jika statistik berubah selama audit, skrip menganggap perbandingan tidak valid dan perlu diulang.
Opsi environment: KLINIKFLOW_API_URL (default 127.0.0.1:8001), RENDER_PORT (8003), RENDER_AUDIT_PORT (8003), RENDER_ALLOWED_ORIGINS (default localhost/127.0.0.1:5173), VITE_RENDER_URL (default 127.0.0.1:8003), CHROME_PATH jika lokasi Chrome berbeda.

## Bukti
- [Lighthouse CSR HTML](materi10/Lighthouse-CSR.html) dan [screenshot](materi10/Lighthouse-CSR.png).
- [Lighthouse SSR HTML](materi10/Lighthouse-SSR.html) dan [screenshot](materi10/Lighthouse-SSR.png).
- [CSR loading](materi10/CSR-loading.png), [CSR data](materi10/CSR-data.png), [CSR error](materi10/CSR-error.png), [SSR data](materi10/SSR-data.png).
- Hasil mentah: `materi10/Lighthouse-CSR.json`, `materi10/Lighthouse-SSR.json`, `materi10/lighthouse-results.json`.

## Pengujian
- 7/7 tes rendering lulus: agregasi, JWT dan origin, akses tanpa sesi, CSR, SSR, kegagalan backend, sesi kadaluarsa/logout.
- Chrome nyata: menu frontend membuka sesi, CSR mengambil data aktual, loading/error/retry, SSR tanpa API browser, kedua nilai cocok dengan database, sesi ditutup dan akses ditolak.
- Build React berhasil.
- Audit Lighthouse berhasil di kedua halaman; data stabil.
- Server rendering pengujian dihentikan otomatis setelah selesai.

- Regresi FastAPI: 27/27 tes lulus; 1 peringatan deprecation TestClient tidak menghambat pengujian.
- Regresi WebSocket Materi 9: 4/4 tes lulus.
- Pemeriksaan laporan HTML/JSON: tidak ditemukan JWT. Data sebelum, selama, dan setelah audit terverifikasi identik.
- Port backend 8001, WebSocket 8002, frontend 5173 tetap aktif; port rendering 8003 bebas setelah pengujian.
