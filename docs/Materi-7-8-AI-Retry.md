# Materi 7 dan 8 — AI Evaluator, Retry dan Fallback

Penyempurnaan mempertahankan bobot lama: diagnosis 50, tindakan 40, catatan opsional 10. Tidak mengubah proses bisnis pemeriksaan, tidak menilai kebenaran diagnosis atau keputusan medis.

## Materi 7
- `GradingSummary` memakai Pydantic: grade Literal A/B/C/D, similarity_score float 0–1, notes string.
- Grade: A >= 90, B >= 60, C >= 40, D di bawah 40. Similarity score = skor kelengkapan / 100; bukan kemiripan semantik.
- `AIEvaluationResponse` memperluas GradingSummary, tetap memiliki score, status, checks, summary, disclaimer, evaluator seperti sebelumnya; tambahan source, attempts, fallback_used.
- `IAIEvaluator`: ABC dengan evaluate(data). `MockAIEvaluator` memvalidasi respons dengan Pydantic; `LocalFallbackEvaluator` adalah implementasi cadangan lokal.
- `EvaluationRetryService` menerima kedua evaluator melalui constructor injection. Endpoint tetap POST /api/ai-evaluator/evaluate untuk admin dan dokter. Output diverifikasi lagi sebelum dikirim.
- UI lama dipertahankan; grade, similarity score, dan jumlah percobaan ditampilkan secara tambahan.

## Materi 8
Backend: percobaan awal + maksimum tiga retry, delay 0,5/1/2 detik. Retry hanya untuk TimeoutError, ConnectionError atau TransientEvaluationError yang eksplisit. Validasi output yang tidak sah berhenti dan ditolak, tidak diulang. Ketika retry habis, fallback lokal dihitung dari input yang sama. Respons memberi source=fallback dan fallback_used=true. Tidak ada simulasi kegagalan di route produksi; skenario kegagalan disuntikkan dalam tes.

Frontend: mekanisme retry HTTP dan fallback lama tetap tersedia jika FastAPI tidak dapat dihubungi. Retry HTTP pada jaringan dan retry evaluator pada backend adalah dua lapisan berbeda. Fallback browser tidak dapat menulis log server jika backend mati.

Structured logging JSON Lines: `logs/ai_evaluator.jsonl` (satu objek JSON per baris). Fields: timestamp UTC, service, request_id acak, attempt, status, error (nama kelas exception saja), fallback_active. Tidak merekam diagnosis, tindakan, catatan, token, kata sandi atau pesan exception mentah. Folder logs diabaikan Git.

## Pengujian
Jalankan dari root dengan virtual environment aktif:
```powershell
python -m pytest backend/tests/test_ai_evaluator.py backend/tests/test_evaluation_retry.py -v
```

Skenario: sukses pertama, dua kegagalan sementara lalu sukses, empat percobaan habis lalu fallback sukses, fallback juga gagal secara aman, error nonretryable tidak diulang, output skema tidak valid, implementasi dapat diganti, HTTP 200/422/403. Tes menulis file JSONL sementara, tidak mengubah riwayat klinik.

Demo normal: restart backend 8001 sekali, login sebagai admin/dokter, pilih pemeriksaan yang tersedia dan klik Mulai Evaluasi. Grade dan rasio kelengkapan tampil. Periksa file log lokal setelah request. Untuk membuktikan fallback backend tanpa mematikan database maupun mengubah kode utama, gunakan tes otomatis di atas. Untuk fallback browser, data pemeriksaan harus sudah berhasil dimuat sebelum menghentikan backend; lakukan hanya pada demo lokal, kemudian hidupkan kembali backend.
