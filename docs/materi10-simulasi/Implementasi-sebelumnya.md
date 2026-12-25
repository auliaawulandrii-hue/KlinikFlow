# Materi 10 — CSR, SSR & Lighthouse KlinikFlow

## Tujuan dan arsitektur
Membandingkan dua mekanisme rendering pada ringkasan antrean klinik dengan data, layout, CSS, profil jaringan dan perangkat yang sama.

- Frontend utama React/Vite tetap menggunakan port 5173 dan menampilkan menu **CSR & SSR**.
- FastAPI tetap pada port 8001; WebSocket Node.js Materi 9 tetap pada port 8002.
- Layanan Node.js rendering terpisah, bind ke 127.0.0.1:8003.
- Tidak mengubah model, database, autentikasi, endpoint utama, ataupun alur pelayanan. Dataset tetap bersifat **simulasi**, tanpa data pasien. Kedua halaman memakai sumber yang sama (`rendering-server/queue-summary.json`): 24 total, 6 menunggu, 3 dipanggil, 15 selesai.
- Header dan CSS bersama; fungsi render statistik dan validasi yang sama di `view.mjs`.
- `GET /csr`: HTML awal, loading state, kemudian JavaScript browser mengambil JSON melalui `GET /api/queue-summary`; error state dan tombol coba lagi tersedia.
- `GET /ssr`: Node.js membaca dataset dan membentuk HTML berisi data sebelum respons dikirim; tidak memerlukan JavaScript/API browser. Jika sumber data gagal, respons 503 menampilkan pesan aman dengan opsi mencoba lagi.
- API read-only: data tervalidasi, total harus sama dengan jumlah status; tidak menerima perubahan data. Sumber dan aset dibatasi ke rute yang dikenal.

## Menjalankan dan menguji
Di terminal baru dari root KlinikFlow:

```powershell
cd rendering-server
npm start
```

Buka http://127.0.0.1:8003/csr dan http://127.0.0.1:8003/ssr, atau login di aplikasi utama dan pilih menu CSR & SSR. Port lain tidak perlu diganti/restart. Jika npm dependencies belum tersedia pada mesin lain: `npm ci`.

1. CSR: DevTools Network -> Fetch/XHR -> reload. Request /api/queue-summary terlihat. Gunakan throttling untuk mengamati loading.
2. SSR: reload dan periksa Network. Tidak ada request browser ke /api/queue-summary; angka data terlihat di View Page Source.
3. Pada CSR, blokir request /api/queue-summary melalui DevTools Network request blocking dan reload. Error dan tombol Coba lagi muncul. Batalkan blokir, lalu klik Coba lagi. Data kembali ditampilkan.
4. Kedua halaman menampilkan angka yang identik.

## Konfigurasi pengujian Lighthouse
Pengujian aktual 25 Desember 2026, dengan Google Chrome Headless 159 dan Lighthouse 13.9.1 (kategori Performance melalui API Lighthouse). Profil mobile Fast 3G menggunakan DevTools network throttling, download 1.600 kbps, upload 750 kbps, latency 150 ms, dan CPU slowdown 4x. Kedua halaman diukur dengan konfigurasi sama, masing-masing satu audit navigasi dengan profil Chrome bersih dan Cache-Control: no-store. Tidak ada delay buatan di API.

Cara mengulangi audit dari folder rendering-server: hentikan dahulu *hanya* server rendering yang berjalan di port 8003 (jangan hentikan backend/frontend/WebSocket), kemudian:

```powershell
npm run audit
node capture-reports.mjs
```

Skrip audit memulai dan menghentikan server rendering miliknya sendiri. Pengujian tidak mengubah database. Bukti HTML/JSON dan tangkapan layar disimpan dalam folder docs/materi10. Jika Chrome berada di lokasi berbeda, atur environment CHROME_PATH sebelumnya. RENDER_PORT untuk server manual; RENDER_AUDIT_PORT untuk audit jika perlu port lain. VITE_RENDER_URL opsional untuk link frontend.

## Hasil pengukuran aktual

| Metrik | CSR | SSR |
|---|---:|---:|
| First Contentful Paint (FCP) | 1.059752 s (tampilan 1,1 s) | 0.973991 s (tampilan 1,0 s) |
| Largest Contentful Paint (LCP) | 1.059752 s (tampilan 1,1 s) | 0.973991 s (tampilan 1,0 s) |
| Performance Score | 100/100 | 100/100 |

Data mentah: `materi10/lighthouse-results.json`. FCP dan LCP SSR dalam pengujian ini lebih cepat sekitar 85,76 ms (8,1% terhadap CSR). Kedua skor sama karena halaman sederhana, aset ringan, dan kondisi pengukuran serupa. Pada filmstrip CSR, loading tampil sebelum statistik, sedangkan statistik SSR tampak sejak HTML awal. FCP/LCP mengukur paint, bukan waktu selesainya request API maupun jaminan semua data sudah tampak. Satu audit per halaman tidak cukup untuk menyatakan SSR selalu unggul; ulangi beberapa kali pada kondisi identik untuk studi performa lebih komprehensif.

## Bukti pengujian
- [Lighthouse CSR (HTML)](materi10/Lighthouse-CSR.html) dan [screenshot](materi10/Lighthouse-CSR.png).
- [Lighthouse SSR (HTML)](materi10/Lighthouse-SSR.html) dan [screenshot](materi10/Lighthouse-SSR.png).
- [CSR loading](materi10/CSR-loading.png), [CSR setelah data diterima](materi10/CSR-data.png), [SSR](materi10/SSR-data.png).
- Report mentah: Lighthouse-CSR.json dan Lighthouse-SSR.json.

## Pengujian regresi
- Node.js rendering: 4/4 unit/integration tests lulus (`npm test`).
- Pengujian Chrome nyata: CSR loading, kesalahan API, retry, nilai data identik, serta SSR tanpa request JSON browser lulus (`npm run test:browser`).
- React: `npm run build` berhasil.
- FastAPI: 27 tes lulus, 1 warning deprecation TestClient (tidak menghambat).
- Node.js WebSocket Materi 9: 4/4 tes lulus.
- Backend 8001, WebSocket 8002 dan frontend 5173 tetap berjalan selama pengembangan; server rendering pengujian dihentikan setelah audit.

## Checklist ketentuan Materi 10
- [x] Endpoint /csr, HTML awal, pengambilan API client, loading, error.
- [x] Endpoint /ssr, HTML awal memuat data, tidak menunggu API browser.
- [x] Data dan tampilan sebanding.
- [x] Audit Lighthouse halaman CSR dan SSR pada profil Fast 3G.
- [x] FCP, LCP dan Performance score tercatat.
- [x] Screenshot Lighthouse dan analisis perbandingan.
