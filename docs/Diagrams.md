# Diagram rancangan KlinikFlow

Diagram Mermaid berikut dapat dirender pada Markdown GitHub/IDE pendukung Mermaid. Relasi mengikuti model ORM aktual, bukan rancangan awal yang mungkin berbeda.

Unduh gambar vektor untuk laporan: [Use Case Diagram (SVG)](UseCaseDiagram.svg), [ERD (SVG)](ERD.svg), [Class Diagram (SVG)](ClassDiagram.svg). Versi gambar dihasilkan dari relasi/kelas pada sumber Mermaid di bawah (Use Case dikelompokkan berdasarkan hak akses).

## Use Case Diagram (aktor dan fungsi)
```mermaid
flowchart LR
  Admin((Admin))
  Staff((Staff))
  Dokter((Dokter))
  subgraph KlinikFlow
    Login([Login])
    Dash([Dashboard])
    Master([Kelola pasien dan jadwal])
    Detail([Lihat detail data pasien])
    Doctor([Kelola data dokter])
    Reg([Pendaftaran])
    Queue([Kelola antrean])
    Visit([Catat pemeriksaan])
    Evaluasi([Evaluasi dokumentasi])
    Audit([Lihat Audit Log])
    Report([Laporan dan ekspor CSV])
    Monitor([Monitoring real-time])
    Render([CSR dan SSR])
  end
  Admin --- Login & Dash & Master & Detail & Doctor & Reg & Queue & Evaluasi & Audit & Report & Monitor & Render
  Staff --- Login & Dash & Master & Detail & Reg & Queue & Report & Monitor & Render
  Dokter --- Login & Dash & Detail & Visit & Evaluasi & Report & Monitor & Render
```

## Entity Relationship Diagram (ERD)
```mermaid
erDiagram
  USERS ||--o| DOCTORS : "profil"
  DOCTORS ||--o{ SCHEDULES : "memiliki"
  PATIENTS ||--o{ REGISTRATIONS : "mendaftar"
  SCHEDULES ||--o{ REGISTRATIONS : "menampung"
  REGISTRATIONS ||--o| QUEUES : "menghasilkan"
  REGISTRATIONS ||--o| VISITS : "dicatat"
  USERS {
    int id PK
    string full_name
    string email UK
    string hashed_password
    string role
    boolean is_active
    datetime created_at
    datetime updated_at
  }
  PATIENTS {
    int id PK
    string name
    date birth_date
    string phone
    string address
    datetime created_at
    datetime updated_at
  }
  DOCTORS {
    int id PK
    int user_id FK, UK
    string specialization
    string license_number UK
  }
  SCHEDULES {
    int id PK
    int doctor_id FK
    date practice_date
    time start_time
    time end_time
    int quota
  }
  REGISTRATIONS {
    int id PK
    int patient_id FK
    int schedule_id FK
    datetime registration_time
    string complaint
    string status
  }
  QUEUES {
    int id PK
    int registration_id FK, UK
    int queue_number
    string status
    datetime called_at
  }
  VISITS {
    int id PK
    int registration_id FK, UK
    string diagnosis
    string treatment
    string notes
    datetime visit_time
  }
  AUDIT_LOGS {
    int id PK
    string event_key UK
    string ip_address
    string endpoint
    int status_code
    string method
    datetime recorded_at
    datetime ingested_at
    string source
  }
```
Audit logs tidak memiliki foreign key pasien karena mencatat metadata HTTP, bukan data rekam medis. `doctors.user_id`, `queues.registration_id`, dan `visits.registration_id` juga bersifat UNIQUE.

## Class Diagram (kelas inti dan SOLID)
```mermaid
classDiagram
  class ILogTracker {
    <<interface>>
    +record_log(entry)
    +get_frequency_by_status()
  }
  class LogEntry {
    <<immutable>>
    +ip_address
    +endpoint
    +status_code
  }
  class MemoryLogTracker {
    +record_log(entry)
    +get_frequency_by_status()
  }
  class AuditService
  class AuditLogRepository
  ILogTracker <|.. MemoryLogTracker
  MemoryLogTracker --> LogEntry
  AuditService --> MemoryLogTracker
  AuditService --> AuditLogRepository
  class IReportGenerator {
    <<interface>>
    +generate(logs) dict
  }
  class IDataExporter {
    <<interface>>
    +export(data) str
  }
  class StatusReport {
    +generate(logs) dict
  }
  class ErrorReport {
    +generate(logs) dict
  }
  class SuccessReport {
    +generate(logs) dict
  }
  class ReportService {
    +generator
    +generate_report(logs)
  }
  class CSVExporter {
    +export(data) str
  }
  IReportGenerator <|.. StatusReport
  IReportGenerator <|.. ErrorReport
  IReportGenerator <|.. SuccessReport
  IDataExporter <|.. CSVExporter
  ReportService --> IReportGenerator : constructor injection
  class PatientService {
    +repository
    +validate_patient(data)
    +create_patient(data)
    +get_patient(id)
    +get_all_patients()
    +update_patient(id,data)
    +delete_patient(id)
  }
  class PatientRepository {
    +db
    +create(data)
    +get_all()
    +get_by_id(id)
    +update(id,data)
    +delete(id)
  }
  PatientService --> PatientRepository
  class PatientDetailService {
    +patients
    +history
    +get_detail(patient_id, viewer)
  }
  class PatientDetailRepository {
    +db
    +get_history(patient_id, doctor_user_id)
  }
  class PatientDetailResponse {
    +patient
    +age_years
    +history
  }
  class PatientHistoryEntry {
    +registration_id
    +practice_date
    +queue_status
    +visit_time
    +clinical_access
  }
  PatientDetailService --> PatientService
  PatientDetailService --> PatientDetailRepository
  PatientDetailService --> PatientDetailResponse
  PatientDetailResponse *-- PatientHistoryEntry
  class DashboardService {
    +repository
    +get_summary(now)
  }
  class DashboardRepository {
    +db
    +counts(day_start, day_end)
  }
  class DashboardSummary {
    +total_patients
    +total_doctors
    +visits_today
    +active_queues
    +clinic_date
  }
  DashboardService --> DashboardRepository
  DashboardService --> DashboardSummary
  class IAIEvaluator {
    <<interface>>
    +evaluate(data) dict
  }
  class MockAIEvaluator
  class LocalFallbackEvaluator
  class GradingSummary {
    +grade
    +similarity_score
    +notes
  }
  class AIEvaluationResponse {
    +score
    +status
    +source
    +attempts
  }
  class EvaluationRetryService {
    +primary
    +fallback
    +evaluate(data)
  }
  class JsonAttemptLogger {
    +record(request_id,attempt,status,error,fallback)
  }
  IAIEvaluator <|.. MockAIEvaluator
  IAIEvaluator <|.. LocalFallbackEvaluator
  EvaluationRetryService --> IAIEvaluator : dependency injection
  EvaluationRetryService --> JsonAttemptLogger
  EvaluationRetryService --> AIEvaluationResponse
  GradingSummary <|-- AIEvaluationResponse
```

SRP: repository, service, generator, exporter dan logger berbeda tanggung jawab. OCP: implementasi generator tambahan dapat digunakan oleh ReportService tanpa mengubah kelas. LSP: tiga generator memenuhi kontrak dan diuji dengan pemanggil yang sama. ISP: generator dan exporter memiliki interface terpisah. DIP: ReportService dan EvaluationRetryService menerima abstraksi melalui constructor.
