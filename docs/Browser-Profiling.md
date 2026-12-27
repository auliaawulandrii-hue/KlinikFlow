# Browser Profiling dan Optimasi Frontend — Sub-CPMK 7.2

Tanggal 27 Desember 2026 (WITA). Baseline sumber: commit b75ba6e. Perubahan hanya pada frontend, font, dan dokumentasi.

## 1. Bukti Before dari browser pengguna

Hasil screenshot Dashboard pada Chrome localhost:5173 (27 Desember 2026). Network menggunakan profil 3G dan Disable cache. Konfigurasi Lighthouse lengkap tidak dapat disimpulkan dari screenshot hasil saja; ulangi pengaturan yang benar-benar sama saat mengukur After.

| Metrik | Target soal | Before manual | After manual | Perubahan |
|---|---:|---:|---:|---:|
| TTFB (Waiting for server response, request dokumen, Network 3G) | <= 800 ms | 2050 ms | belum diukur | - |
| FCP | <= 1.8 s | 7.7 s | belum diukur | - |
| LCP | <= 2.5 s | 7.9 s | belum diukur | - |
| TBT | <= 200 ms | 0 ms | belum diukur | - |
| CLS | <= 0.1 | 0.014 | belum diukur | - |
| Skor Lighthouse | >= 90 | 56/100 | belum diukur | - |

Speed Index baseline 13.6 s. Network 3G memberikan latensi simulasi; TTFB dokumen bukan waktu pemrosesan API backend saja.

## 2. Teknik optimasi

- Dynamic import React.lazy untuk OperationalModules, PatientDetail, AIEvaluator, AuditLogPage, RenderingComparison; Suspense dan error boundary menyediakan status sementara dengan gaya yang sudah ada. Dashboard, login, fitur, dan API tidak diubah.
- Menghapus duplikasi import eksternal Google Fonts. Font Inter WOFF2 v21 yang sama, seluruh tujuh subset Unicode, bobot 400/500/600/700/800, dan font-display: swap dipertahankan secara lokal. Sumber: https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap . SIL OFL 1.1 dari https://raw.githubusercontent.com/google/fonts/main/ofl/inter/OFL.txt disertakan di frontend/public/fonts/Inter-OFL.txt dan ikut build.
- Menghindari pemanggilan statistik Dashboard tambahan yang redundan saat fetch pasien awal; hook statistik tetap melakukan initial load, refresh manual, polling, reconnect, dan event WebSocket. Tidak ada perubahan backend atau cache data klinis.
- Tidak menerapkan cache data pasien dan tidak mengubah database, password, sesi, alur bisnis, dan desain stabil.

## 3. Perbandingan ukuran build (lingkungan QA yang sama)

| Resource awal | Before | After | Pengurangan |
|---|---:|---:|---:|
| JS mentah | 370992 B | 332588 B | 10.35% |
| JS gzip (penghitungan Python gzip) | 113405 B | 104246 B | 8.08% |

Lima dynamic entry terbentuk. Resource bukan keseluruhan ukuran build; font lokal dan chunk lain tetap tersedia untuk halaman yang membutuhkannya. Ukuran gzip bukan ukuran transfer saat HTTP server tidak menyediakan gzip.

## 4. Lighthouse terkontrol (bukan perbandingan angka baseline manual)

Pengukuran independen memakai source baseline dan optimasi, origin/server HTTP yang sama, database PostgreSQL sementara dengan data fiktif yang sama, Chrome profile baru untuk tiap sampel, Mobile dan simulated throttling Lighthouse. Sesi login QA dipertahankan tanpa menyentuh sesi pengguna. Tidak boleh mencampur hasil ini dengan baseline manual 56/100.

3 sampel per varian; nilai median per metrik (atau satu hasil bila N=1).

| Metrik | Baseline QA | Optimasi QA | Perubahan |
|---|---:|---:|---:|
| Server response time (audit Lighthouse, bukan Network 3G manual) | 3.00 ms | 1.00 ms | +66.67% |
| FCP | 1.79 s | 0.90 s | +49.45% |
| LCP | 3.84 s | 3.63 s | +5.31% |
| TBT | 26.00 ms | 31.00 ms | -19.23% |
| CLS | 0.0287  | 0.0013  | +95.42% |
| Speed Index | 1.79 s | 0.90 s | +49.45% |
| Performance Score | 87.00 /100 | 90.00 /100 | +3 poin |
| Request font eksternal | 2.00  | 0.00  | +100.00% |

Persentase positif untuk metrik waktu/CLS/request berarti penurunan (perbaikan). Negatif berarti memburuk. Skor menggunakan selisih poin. Hasil dapat bervariasi; target sehat tidak dinyatakan tercapai jika hasil aktual tidak memenuhi target.

## 5. Regresi dan integritas

- Integrasi: 180 pemeriksaan PASS; browser: 73/73 lulus.
- Backend pytest, WebSocket Node, CSR/SSR Node, dan build diperiksa dalam suite. Detail hasil di bukti lokal.
- Dashboard tidak meminta lima chunk fitur saat awal, menggunakan font lokal; kelima chunk terbukti dimuat setelah fitur dibuka.
- Screenshot layout stabil dibanding bukti finalisasi sebelumnya: 4/6 dari enam gambar sampel identik byte-per-byte (02-Patient-CRUD.png, 09-AI-success.png, 10-AI-fallback.png, 28-Patient-Detail-Mobile.png). Perbedaan tanggal/waktu atau data QA dapat mengubah screenshot; hasil fungsional tetap diuji.
- Tujuh tabel data operasional identik berdasarkan fingerprint dan jumlah. Audit log aktif identik. File .env identik; database QA dihapus.

## 6. Pengujian manual After pada komputer pengguna

Hentikan hanya frontend preview dengan Ctrl+C. Dari folder frontend, jalankan npm run build, lalu npm run preview -- --port 5173 --strictPort. Buka localhost:5173, login akun admin yang sama, pastikan Dashboard. Ulangi pengaturan Lighthouse asli (Navigation/Mobile/Performance, Clear storage tidak dicentang, profil throttling sama). Network: Disable cache, 3G, muat ulang, periksa request dokumen localhost -> Timing -> Waiting for server response. Ambil screenshot Lighthouse, TTFB, dan Network Waterfall. Gunakan jangka waktu reload yang sama; WebSocket/polling dapat memengaruhi jumlah request setelah beberapa detik. Jangan mengganti profil throttling demi angka lebih bagus. Jika baseline hanya satu sampel, nyatakan N=1 atau ulangi baseline pada source b75ba6e terisolasi dan gunakan median tiga sampel kedua varian.

## 7. Bukti lokal

Folder docs/materi3-local/final-testing/frontend-profiling-qa/ berisi build-comparison.json, font-provenance.json, Lighthouse-QA-pair.json dan laporan HTML/JSON setiap sampel (bila selesai), Final-QA-API-results.json, Final-QA-browser-results.json, log build, tes, dan screenshot data fiktif. Percobaan pertama tetap disimpan di frontend-profiling-qa-attempt-1. Bukti mentah dan data lokal tidak dilacak Git.


## 8. Optimasi frontend tahap kedua (27 Desember 2026)

Baseline tahap kedua adalah snapshot source setelah optimasi tahap pertama, bukan build sebelum kedua optimasi. Perubahan terbatas pada frontend:
- Early session validation: Vite menyisipkan skrip kecil sebelum entry aplikasi, memulai GET /auth/me dengan token yang sudah ada ketika bundle React masih dimuat. Dashboard tetap menunggu profil yang divalidasi oleh FastAPI. Token kosong tidak memicu GET; 401/403 mengembalikan pengguna ke login; kesalahan transport/server menggunakan jalur Axios standar. Profil tidak disimpan dalam cache persisten; hasil bootstrap dibersihkan setelah pemeriksaan sesi.
- Lazy loading tambahan untuk Manajemen Dokter, Laporan, dan Pengaturan Akun. Kelima modul tahap pertama tetap lazy. Markup, state, handler, peran, CSS, dan alur sebelumnya dipertahankan. Jumlah dynamic feature entry menjadi 8.
- Preload font Inter Latin lokal yang sama, tanpa mengganti font atau gaya UI.
- Pengujian reload terautentikasi membuktikan satu GET /auth/me, request dimulai pada 20.40 ms, entry JavaScript selesai pada 34.30 ms, respons profil selesai pada 49.70 ms (sampel browser lokal, bukan hasil Lighthouse mobile). Pengujian token invalid menolak akses Dashboard.

### 8.1 Ukuran build produksi

| Resource | Tahap 1 | Tahap 2 | Pengurangan |
|---|---:|---:|---:|
| JavaScript awal (byte) | 332588 | 326042 | 1.97% |
| JavaScript awal gzip (byte) | 104247 | 103454 | 0.76% |
| CSS awal (byte) | 37238 | 37238 | 0.00% |

Gzip dihitung dengan Python, bukan ukuran transfer aktual. Pengurangan JS tidak mencakup skrip bootstrap kecil di HTML.

### 8.2 Lighthouse terkontrol tahap 1 vs tahap 2

Tiga pengukuran per varian, Chrome Mobile simulated, RTT 150 ms, throughput 1638.4 Kbps, CPU slowdown 4x, sesi QA valid, cold browser profile per pengukuran, origin dan PostgreSQL QA yang sama, data fiktif. Median per metrik. Hasil ini bukan pengujian profil Network 3G manual pengguna.

| Metrik | Tahap 1 | Tahap 2 | Perubahan | Target soal tahap 2 |
|---|---:|---:|---:|---|
| Server response time (audit Lighthouse) | 2 ms | 1 ms | +50.00% | Bukan TTFB manual 3G |
| FCP | 0.905 s | 0.908 s | -0.31% | Lulus (&lt;=1.8 s) |
| LCP | 3.610 s | 3.299 s | +8.63% | Belum (&lt;=2.5 s) |
| TBT | 24 ms | 32 ms | -33.33% | Lulus (&lt;=200 ms) |
| CLS | 0.001312 | 0.001183 | +9.83% | Lulus (&lt;=0.1) |
| Speed Index | 0.905 s | 0.908 s | -0.31% | Tambahan |
| Performance | 90/100 | 93/100 | +3 poin | Lulus (>=90) |

Skor individual tahap 1: 87, 91, 90; tahap 2: 93, 93, 91. Meski skor dan LCP membaik, FCP/Speed Index mengalami kenaikan beberapa milidetik dan TBT naik 8 ms; tidak semua metrik membaik.

### 8.3 Regresi dan integritas

- 183 pemeriksaan integrasi/build PASS, 77 browser PASS, 88 pytest lulus, 4 WebSocket Node lulus, 7 rendering Node lulus.
- Delapan tabel database aktif (termasuk audit_logs) sama sebelum/sesudah berdasarkan jumlah dan fingerprint; .env identik. Database QA sementara dihapus. Source backend, password, dan data asli tidak diubah.
- Seluruh data yang dibuat/dihapus saat uji adalah fiktif dan berada pada database terisolasi.
- Bukti mentah, screenshot, log, dan hasil Lighthouse berada di docs/materi3-local/final-testing/frontend-profiling-stage2-qa/. Source pembanding tahap 1 disimpan lokal di frontend-stage1-source/ dalam direktori final-testing. File bukti lokal diabaikan Git.

### 8.4 Pengujian manual pengguna

Screenshot manual pengguna pada 27 Desember 2026 menunjukkan perbandingan baseline sebelum optimasi dan sesudah tahap 1 (bukan tahap 2):

| Metrik | Before manual | After tahap 1 manual | After tahap 2 manual |
|---|---:|---:|---:|
| TTFB (Network Waiting) | 2050 ms | 2030 ms | Belum diukur |
| FCP | 7.7 s | 4.8 s | Belum diukur |
| LCP | 7.9 s | 7.2 s | Belum diukur |
| TBT | 0 ms | 10 ms | Belum diukur |
| CLS | 0.014 | 0.014 | Belum diukur |
| Speed Index | 13.6 s | 10.8 s | Belum diukur |
| Performance | 56 | 58 | Belum diukur |

Ulangi build dan preview frontend, tetap gunakan pengaturan Network/Lighthouse yang sama dengan pengujian manual baseline. Jangan membandingkan 58 manual dengan 93 simulated QA sebagai kenaikan 35 poin. Laporkan hasil yang benar-benar diukur. Throttling 3G dengan waktu tunggu dokumen sekitar 2 detik membatasi skor; optimasi frontend tidak menghilangkan latency yang sengaja ditambahkan.


## 9. Verifikasi rilis terintegrasi (27 Desember 2026)

Ketika sinkronisasi Git, origin/main sudah mempunyai tiga commit tambahan yang merapikan tampilan, logo CSR/SSR, dan URL API cadangan. Ketiga commit dipertahankan melalui rebase biasa tanpa force push. URL cadangan bootstrap sesi disamakan dengan cadangan API yang sudah berada di GitHub, tanpa mengubah konfigurasi lokal. Tidak ada perubahan baru pada style UI selain memindahkan font yang sama ke sumber lokal.

Kedua varian Lighthouse berikut menggunakan styling terbaru yang sama, snapshot tahap pertama terintegrasi sebagai baseline, serta database PostgreSQL QA sementara dan pengaturan Mobile simulated yang sama; median 3 sampel per varian.

| Metrik | Tahap 1 terintegrasi | Tahap 2 terintegrasi |
|---|---:|---:|
| Performance | 88/100 | 93/100 |
| FCP | 0.904 s | 0.908 s |
| LCP | 3.820 s | 3.269 s |
| TBT | 66 ms | 10 ms |
| CLS | 0.001065 | 0.000936 |
| Speed Index | 0.904 s | 0.908 s |

Regresi versi terintegrasi: 183 pemeriksaan integrasi/build PASS, 77 browser PASS, 88 pytest, 4 WebSocket Node, 7 rendering Node. Seluruh delapan tabel asli dan konfigurasi .env serta frontend/.env.local tidak berubah; database QA dihapus. Bukti lokal tersimpan pada docs/materi3-local/final-testing/frontend-profiling-release-qa/. Pengukuran manual 3G tahap kedua tetap tidak diisi dengan angka simulasi.
