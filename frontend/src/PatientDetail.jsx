import { useEffect, useRef, useState } from 'react'
import { AlertCircle, RefreshCw, X, UserRound, CalendarDays, ClipboardList, ListOrdered, Stethoscope } from 'lucide-react'
import { getPatientDetail, getApiErrorMessage } from './services/api'
import './PatientDetail.css'

const formatDate = (value) => {
  if (!value) return '-'
  const parsed = new Date(value.length === 10 ? value + 'T00:00:00+08:00' : value)
  if (Number.isNaN(parsed.getTime())) return '-'
  return parsed.toLocaleDateString('id-ID', { timeZone: 'Asia/Makassar', day: '2-digit', month: 'long', year: 'numeric' })
}
const formatDateTime = (value) => {
  if (!value) return '-'
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : value + 'Z'
  const parsed = new Date(normalized)
  if (Number.isNaN(parsed.getTime())) return '-'
  return parsed.toLocaleString('id-ID', { timeZone: 'Asia/Makassar', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WITA'
}
const formatTime = (value) => value ? String(value).slice(0, 5) : '-'
const statusLabels = {
  registered: 'Terdaftar', waiting: 'Menunggu', called: 'Dipanggil',
  completed: 'Selesai', cancelled: 'Dibatalkan', canceled: 'Dibatalkan',
  examined: 'Diperiksa', checked_in: 'Hadir', queued: 'Dalam antrean',
}
const statusLabel = (value) => statusLabels[value] || value || '-'

function DetailField({ label, children, wide = false }) {
  return <div className={'patient-detail-field' + (wide ? ' patient-detail-wide' : '')}>
    <dt>{label}</dt><dd>{children ?? '-'}</dd>
  </div>
}

function HistoryRow({ row }) {
  return (
    <article className="patient-detail-history-row" data-registration-id={row.registration_id}>
      <div className="patient-detail-history-heading">
        <div>
          <h4>{formatDate(row.practice_date)} <span>· {formatTime(row.start_time)}–{formatTime(row.end_time)} WITA</span></h4>
          <p>{row.doctor_name} · {row.specialization}</p>
        </div>
        <span className={'patient-detail-status patient-detail-status-' + row.registration_status}>Pendaftaran: {statusLabel(row.registration_status)}</span>
      </div>
      <dl className="patient-detail-grid patient-detail-history-grid">
        <DetailField label="Pendaftaran">#{row.registration_id}</DetailField>
        <DetailField label="Waktu daftar">{formatDateTime(row.registration_time)}</DetailField>
        <DetailField label="Nomor antrean">{row.queue_number == null ? 'Belum dibuat' : String(row.queue_number).padStart(3, '0')}</DetailField>
        <DetailField label="Status antrean">{row.queue_status ? statusLabel(row.queue_status) : 'Belum ada antrean'}</DetailField>
        <DetailField label="Waktu dipanggil">{formatDateTime(row.called_at)}</DetailField>
        <DetailField label="Pemeriksaan">{row.visit_id == null ? 'Belum diperiksa' : formatDateTime(row.visit_time)}</DetailField>
      </dl>
      {row.clinical_access ? (
        <details className="patient-detail-clinical">
          <summary>Catatan pemeriksaan</summary>
          <dl className="patient-detail-grid">
            <DetailField label="Keluhan" wide>{row.complaint || '-'}</DetailField>
            {row.visit_id != null && <>
              <DetailField label="Diagnosis" wide>{row.diagnosis || '-'}</DetailField>
              <DetailField label="Tindakan / Pengobatan" wide>{row.treatment || '-'}</DetailField>
              <DetailField label="Catatan tambahan" wide>{row.notes || '-'}</DetailField>
            </>}
          </dl>
          {row.visit_id == null && <p className="patient-detail-muted">Belum ada hasil pemeriksaan.</p>}
        </details>
      ) : null}
    </article>
  )
}

export default function PatientDetail({ patientId, displayNumber, onClose }) {
  const dialog = useRef(null)
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState({ loading: true, data: null, error: '' })

  useEffect(() => {
    const node = dialog.current
    if (node && !node.open) node.showModal()
    return () => { if (node?.open) node.close() }
  }, [])

  useEffect(() => {
    let active = true
    getPatientDetail(patientId).then((data) => {
      if (!active) return
      if (data?.patient?.id !== patientId || !Array.isArray(data.history)) {
        setState({ loading: false, data: null, error: 'Respons detail pasien tidak sesuai.' })
        return
      }
      setState({ loading: false, data, error: '' })
    }).catch((error) => {
      if (!active) return
      const message = error?.response?.status === 404
        ? 'Data pasien tidak ditemukan. Pasien mungkin sudah dihapus.'
        : getApiErrorMessage(error)
      setState({ loading: false, data: null, error: typeof message === 'string' ? message : 'Gagal memuat detail pasien.' })
    })
    return () => { active = false }
  }, [patientId, attempt])

  const refresh = () => {
    setState({ loading: true, data: null, error: '' })
    setAttempt((value) => value + 1)
  }
  const patient = state.data?.patient
  const history = state.data?.history || []

  return (
    <dialog ref={dialog} className="patient-detail-dialog" aria-labelledby="patient-detail-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}>
      <header className="patient-detail-header">
        <div>
          <h2 id="patient-detail-title">Detail Data Pasien</h2>
          <p>Informasi identitas dan riwayat pelayanan pasien.</p>
        </div>
        <button type="button" className="patient-detail-close" aria-label="Tutup Detail" onClick={onClose}><X size={22} /></button>
      </header>
      <div className="patient-detail-body" aria-busy={state.loading}>
        {state.loading && <p className="patient-detail-loading" role="status">Memuat detail pasien...</p>}
        {!state.loading && state.error && <div className="patient-detail-error" role="alert">
          <AlertCircle size={21} aria-hidden="true" />
          <div><strong>Detail pasien tidak dapat dimuat</strong><p>{state.error}</p>
            <button type="button" className="cancel-button" onClick={refresh}><RefreshCw size={16} /> Coba lagi</button>
          </div>
        </div>}
        {!state.loading && patient && <>
          <div className="patient-detail-profile">
            <div className="patient-detail-avatar"><UserRound size={28} aria-hidden="true" /></div>
            <div><h3>{patient.name}</h3><p>{displayNumber} · ID permanen: {patient.id}</p></div>
            <button type="button" className="cancel-button patient-detail-refresh" onClick={refresh}><RefreshCw size={16} /> Perbarui</button>
          </div>
          <section className="patient-detail-section" aria-labelledby="patient-detail-identity">
            <h3 id="patient-detail-identity"><UserRound size={18} /> Identitas Pasien</h3>
            <dl className="patient-detail-grid">
              <DetailField label="Nama lengkap">{patient.name}</DetailField>
              <DetailField label="Tanggal lahir">{formatDate(patient.birth_date)}</DetailField>
              <DetailField label="Umur">{state.data.age_years == null ? '-' : state.data.age_years + ' tahun'}</DetailField>
              <DetailField label="Nomor telepon">{patient.phone || '-'}</DetailField>
              <DetailField label="Alamat" wide>{patient.address || '-'}</DetailField>
            </dl>
          </section>
          <div className="patient-detail-counts">
            <div><ClipboardList size={19} /><span>Pendaftaran</span><strong>{history.length}</strong></div>
            <div><ListOrdered size={19} /><span>Antrean</span><strong>{history.filter((row) => row.queue_number != null).length}</strong></div>
            <div><Stethoscope size={19} /><span>Kunjungan</span><strong>{history.filter((row) => row.visit_id != null).length}</strong></div>
          </div>
          <section className="patient-detail-section patient-detail-history" aria-labelledby="patient-detail-history">
            <h3 id="patient-detail-history"><CalendarDays size={18} /> Riwayat Pendaftaran dan Kunjungan</h3>
            {history.length === 0
              ? <p className="patient-detail-empty">Belum ada riwayat pendaftaran, antrean, atau kunjungan pasien ini.</p>
              : <>
                {history.some((row) => !row.clinical_access) && <p className="patient-detail-muted">Catatan klinis hanya tersedia bagi dokter yang bertugas pada jadwal tersebut.</p>}
                {history.map((row) => <HistoryRow key={row.registration_id} row={row} />)}
              </>}
          </section>
        </>}
      </div>
      <footer className="patient-detail-footer">
        <button type="button" className="cancel-button" onClick={onClose}>Tutup</button>
      </footer>
    </dialog>
  )
}
