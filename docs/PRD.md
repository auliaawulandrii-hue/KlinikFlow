# Project Requirement Document — KlinikFlow

## Latar belakang
Proses pendaftaran dan pemanggilan pasien yang tidak terintegrasi menyulitkan staf mengetahui antrean, dokter mengetahui pemeriksaan yang siap dilakukan, dan admin meninjau aktivitas sistem. KlinikFlow merupakan prototipe akademik sistem manajemen klinik terintegrasi.

## Permasalahan dan tujuan
Mengurangi pencatatan terpisah, menghubungkan jadwal dengan pendaftaran dan antrean, memastikan pemeriksaan terdokumentasi sebelum antrean dinyatakan selesai, serta menyediakan riwayat aktivitas, monitoring pengguna dan laporan. Evaluasi simulasi hanya membantu melihat kelengkapan isian administratif.

## Target pengguna
- Admin: pengelolaan data, monitoring, laporan, detail audit.
- Staff: pendaftaran, jadwal, pasien, antrean, monitoring dan laporan sesuai izin API.
- Dokter: melihat data operasional dan mencatat pemeriksaan, membaca/menilai kelengkapan dokumentasi, monitoring dan laporan.

## Functional requirements
| ID | Kebutuhan |
|---|---|
| FR01 | Login dan otorisasi admin, staff, dokter; password di-hash. |
| FR02 | Dashboard menampilkan total pasien, total dokter, kunjungan hari ini (WITA), dan antrean aktif dari PostgreSQL; diperbarui melalui WebSocket, reconnect, tab aktif, dan polling ketika terlihat. |
| FR03 | CRUD pasien dan master dokter/jadwal melalui API sesuai role. Nomor telepon baru/diubah harus 12–13 digit dan diawali 08; nomor urut tampilan tidak mengubah ID permanen. |
| FR04 | Pendaftaran pada jadwal yang tersedia; validasi duplikat dan kuota. |
| FR05 | Pembuatan antrean dan perubahan status waiting/called/completed; penyelesaian mensyaratkan pemeriksaan. |
| FR06 | Dokter mencatat hasil pemeriksaan dan memperbarui catatan sesuai aturan bisnis. |
| FR07 | Repository SQLAlchemy menyimpan data pada PostgreSQL. |
| FR08 | Middleware menyimpan audit HTTP; admin melihat frekuensi, endpoint dan riwayat. |
| FR09 | Laporan audit dan ekspor CSV berdasarkan data permanen. |
| FR10 | Mock AI Evaluator menilai kelengkapan dokumentasi dengan output Pydantic, retry, fallback dan penanda sumber. |
| FR11 | WebSocket memancarkan perubahan antrean/kunjungan, jumlah koneksi aktif, timestamp dan push 5 detik. |
| FR12 | CSR dan SSR menampilkan statistik antrean aktual yang sebanding dan dapat diukur dengan Lighthouse. |
| FR13 | Detail baca-saja satu pasien (identitas, umur, riwayat pendaftaran, antrean, kunjungan); catatan klinis pada detail hanya untuk dokter yang bertugas. |

## Non-functional requirements
| ID | Kebutuhan |
|---|---|
| NFR01 | Data tersimpan secara relasional dan migration dapat ditelusuri. |
| NFR02 | Validasi input backend serta otorisasi berdasarkan role; rahasia tidak disimpan dalam log. |
| NFR03 | Lapisan presentation, business logic dan data access terpisah; komponen dapat diuji. |
| NFR04 | Kegagalan sementara evaluasi ditangani secara terbatas; layanan cadangan diberi label. |
| NFR05 | Perubahan real-time dikirim ke klien aktif; server push setiap 5 detik. |
| NFR06 | Pengujian otomatis mencakup sukses, gagal, validasi, SOLID, API, data dan retry. |
| NFR07 | Dapat didemonstrasikan pada browser secara lokal; performa CSR/SSR didokumentasikan dengan hasil aktual. |

## Ruang lingkup dan batasan
Aplikasi manajemen klinik lokal/demo. Tidak mencakup pembayaran, integrasi BPJS, resep elektronik, keputusan diagnosis, atau integrasi sistem kesehatan eksternal. Evaluator bukan AI klinis. Satu antrean dan satu kunjungan per pendaftaran sesuai constraint database saat ini. IP unik Audit Log bukan identitas pasien; jumlah online adalah koneksi, bukan akun unik. Sistem produksi memerlukan penilaian privasi, keamanan, backup, otorisasi lebih granular, dan pengujian operasional tambahan.
