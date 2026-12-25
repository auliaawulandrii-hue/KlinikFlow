# Materi 1 — Audit Log KlinikFlow

Verifikasi: 25 Desember 2026 (WITA). Implementasi pada proyek KlinikFlow yang sudah ada.

## Ketentuan dan penerapan

| Ketentuan | Implementasi |
|---|---|
| Immutable LogEntry | backend/audit_log/tracker.py: namedtuple dengan ip_address, endpoint, status_code |
| Interface abstrak | ILogTracker (ABC): record_log dan get_frequency_by_status |
| Counter | Perhitungan frekuensi status HTTP; 200, 404, 500 selalu ditampilkan |
| defaultdict(list) | Pengelompokan endpoint berdasarkan status |
| set | Penghitungan IP unik |
| Integrasi audit | Middleware HTTP merekam status aktual, IP, template endpoint, method, waktu UTC |
| Penyimpanan permanen | Model AuditLog dan repository PostgreSQL, migration 4f01a9d5c301 |
| Tampilan | Audit Log: ringkasan, frekuensi, endpoint, riwayat, pagination (50 baris) |
| Laporan | /reports dan /reports/export menggunakan ringkasan database |

## Pengujian aktual

- Backend: 36/36 tes berhasil (termasuk 9 tes audit), satu peringatan deprecation TestClient.
- WebSocket: 4/4 tes berhasil.
- Rendering CSR/SSR: 7/7 tes berhasil.
- Frontend: npm run build berhasil.
- PostgreSQL/FastAPI: status 200, 404, 500 (endpoint khusus sementara untuk QA), 401, 403 diverifikasi. Laporan JSON dan ekspor CSV juga berhasil.
- Restart backend QA: baris audit 500 yang sama tetap ada; database memiliki 789 log saat memori proses baru hanya 1 log.
- Chrome dengan build frontend sementara: tampilan admin, status dan endpoint, riwayat, pagination, serta batasan akses staff lulus. Screenshot: materi1/AuditLog-ringkasan.png dan materi1/AuditLog-riwayat.png.
- Total audit setelah impor terakhir: 809 baris (790 legacy_memory, 19 http termasuk request pengujian nyata).
- Data utama sebelum dan sesudah: patients 3, users 3, doctors 1, schedules 2, registrations 3, queues 3, visits 3. Migration hanya menambahkan tabel audit_logs.
- Migration terpasang: 4f01a9d5c301 (head).

## Aktivasi dan batasan

Server utama 8001 belum dihentikan saat pengujian; server WebSocket 8002 dan frontend 5173 tidak diubah konfigurasinya. Hentikan backend lama dengan Ctrl+C lalu jalankan kembali sekali dari root proyek menggunakan `uvicorn backend.main:app --port 8001` dalam virtual environment. Refresh browser dan login admin.

790 log yang berasal dari memori lama sudah diimpor tanpa duplikat. Waktu dan HTTP method historis tidak tersedia sehingga ditandai kosong; timestamp impor bukan timestamp request. Jika ada request baru pada proses lama setelah snapshot, ulangi impor dari root sebelum menghentikan backend lama:

```powershell
python -m backend.audit_log.import_legacy --source-id legacy-8001-10528-20261225083430
```

Jangan jalankan impor sumber itu pada proses backend lain. Riwayat detail dibatasi kepada admin; laporan tetap tersedia untuk role yang sebelumnya dapat mengakses laporan. Log tidak menyimpan token, payload, query string, maupun ID dinamis endpoint. Middleware ini mencatat request HTTP, bukan frame WebSocket. Saat database gagal menulis, request klinik tidak digagalkan oleh audit; terdapat buffer sementara maksimum 1000 log dan penghitung pending/dropped. Buffer bukan penyimpanan permanen sampai database kembali tersedia dan dapat hilang jika proses berhenti.

Perubahan belum di-commit atau di-push. Server QA 8004 dan frontend QA 5174 telah dihentikan.
