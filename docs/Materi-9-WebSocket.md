# Materi 9 - Monitoring WebSocket KlinikFlow

## Arsitektur

- FastAPI (127.0.0.1:8001, /ws/queues): perubahan antrean dan pemeriksaan. Tetap menjadi sumber data dan autentikasi.
- Node.js (127.0.0.1:8002, /ws/monitoring): jumlah klien terhubung, timestamp server, riwayat pesan dan server push dengan setInterval 5000 ms. Ringkasan seluruh antrean dibaca melalui REST API FastAPI.
- React (localhost:5173): kedua koneksi terpisah. Panel Node.js tampil pada Monitoring Real-Time; pengguna Antrean Digital dan Riwayat Kunjungan juga dihitung selama berada di ketiga menu tersebut.
- Jumlah online adalah jumlah koneksi terautentikasi, bukan jumlah akun unik. Membuka dua tab menambah dua koneksi.
- Tidak ada data pasien atau catatan pemeriksaan yang dikirim melalui monitoring Node.js. Token hanya dikirim pada pesan autentikasi awal, bukan query URL atau log.

## Menjalankan secara lokal

Buka tiga terminal:

1. Folder utama KlinikFlow dengan virtual environment aktif: `uvicorn backend.main:app --port 8001`.
2. Folder frontend: `npm run dev`.
3. Folder websocket-server: `npm install` (sekali jika dependensi belum terpasang), lalu `npm start`.

Jangan menjalankan instance yang sama dua kali. Hentikan server dengan Ctrl+C pada terminal masing-masing.

Default konfigurasi: Node.js 127.0.0.1:8002. Opsional: MONITOR_HOST, MONITOR_PORT, KLINIKFLOW_API_URL, MONITOR_ALLOWED_ORIGINS (dipisah koma) pada environment Node.js; VITE_MONITOR_WS_URL pada frontend untuk mengubah alamat WebSocket monitoring. Untuk deployment HTTPS, gunakan WSS serta konfigurasi origin yang sesuai.

## Pengujian Materi 9

1. Login Staff di Chrome dan buka Monitoring Real-Time.
2. Login Dokter pada Chrome Incognito; buka Riwayat Kunjungan atau Monitoring Real-Time.
3. Perhatikan jumlah online bertambah, timestamp pesan terisi, dan riwayat pesan menunjukkan server push baru tiap 5 detik.
4. Tutup browser kedua atau pindah ke menu non-real-time. Pastikan jumlah online berkurang.
5. Gunakan pasien simulasi untuk menguji perubahan antrean dan pemeriksaan. Perubahan tetap diterima lewat WebSocket FastAPI.
6. Hentikan Node.js. Status monitoring terputus, tetapi fungsi utama FastAPI tetap tersedia. Jalankan Node.js kembali untuk menguji reconnect.

Pengujian otomatis: dari websocket-server, jalankan `npm test`. Pengujian memakai API mock dan data simulasi, tanpa perubahan database klinik. Ambil screenshot dua klien, peningkatan/penurunan jumlah online, serta minimal dua pesan server push berbeda lima detik sebagai bukti laporan.

## Hasil verifikasi implementasi

- `npm test` pada websocket-server: 4 pengujian lulus (broadcast berkala ke dua klien, jumlah klien dan statistik antrean, autentikasi/role/origin tidak valid, serta pencegahan pesan palsu).
- Pengujian regresi FastAPI: 27 lulus; satu peringatan deprecation TestClient tidak menghalangi pengujian.
- Build produksi React: berhasil.
- Dua sesi browser independen menggunakan akun staff dan doctor: jumlah klien berubah dari 1 ke 2, kemudian kembali ke 1 saat sesi kedua ditutup. Kedua sesi menerima server push bertimestamp secara berkala dan menampilkan riwayat.
- Saat Node.js dihentikan, koneksi WebSocket FastAPI tetap terhubung. Saat Node.js dijalankan kembali, klien terhubung ulang otomatis.
- Tidak ada data klinis asli yang diubah dalam pengujian browser.

Bukti tangkapan layar panel monitoring:
- `Materi9-dua-klien-staff.png`
- `Materi9-dua-klien-dokter.png`
- `Materi9-satu-klien.png`

Server Node.js pengujian dihentikan setelah verifikasi agar pengguna dapat menjalankannya sendiri melalui terminal tanpa konflik port.
