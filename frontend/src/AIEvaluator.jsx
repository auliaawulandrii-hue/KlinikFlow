import { useEffect, useState } from 'react'
import { getVisits, evaluateVisitDocumentation, getApiErrorMessage, isInvalidEvaluationOutput } from './services/api'
import { RefreshCw, Sparkles, ShieldCheck } from 'lucide-react'

const asArray = (value) => Array.isArray(value) ? value : []

// Fallback lokal memakai aturan penilaian yang sama dengan backend.
const evaluateLocally = ({ diagnosis = '', treatment = '', notes = '' }) => {
  const cleanDiagnosis = diagnosis.trim()
  const cleanTreatment = treatment.trim()
  const cleanNotes = notes.trim()

  const checks = [
    {
      field: 'Diagnosis',
      complete: cleanDiagnosis.length >= 3,
      weight: 50,
      message: cleanDiagnosis.length >= 3
        ? 'Diagnosis sudah diisi.'
        : 'Lengkapi kolom diagnosis.'
    },
    {
      field: 'Tindakan/Pengobatan',
      complete: cleanTreatment.length >= 3,
      weight: 40,
      message: cleanTreatment.length >= 3
        ? 'Tindakan/pengobatan sudah diisi.'
        : 'Lengkapi kolom tindakan/pengobatan.'
    },
    {
      field: 'Catatan Tambahan',
      complete: Boolean(cleanNotes),
      weight: 10,
      message: cleanNotes
        ? 'Catatan tambahan tersedia.'
        : 'Catatan tambahan belum diisi (opsional).'
    }
  ]

  const score = checks.reduce(
    (total, item) => total + (item.complete ? item.weight : 0),
    0
  )

  return {
    score,
    grade: score >= 90 ? 'A' : score >= 60 ? 'B' : score >= 40 ? 'C' : 'D',
    similarity_score: score / 100,
    notes: 'Skor menunjukkan kesesuaian terhadap kriteria kelengkapan administratif.',
    status: score >= 90 ? 'Lengkap' : score >= 50 ? 'Cukup' : 'Perlu dilengkapi',
    checks,
    summary: score >= 90
      ? 'Dokumentasi pemeriksaan sudah terisi dengan baik.'
      : 'Masih ada bagian dokumentasi yang dapat dilengkapi.',
    disclaimer: 'Hasil ini hanya memeriksa kelengkapan isian administratif, bukan menilai kebenaran diagnosis atau keputusan medis.',
    evaluator: 'LocalFallbackEvaluator',
    source: 'fallback'
  }
}

const canUseFallback = (error) => {
  if (isInvalidEvaluationOutput(error)) return false
  if (!error.response) return true
  return error.response.status >= 500 || [408, 429].includes(error.response.status)
}

export default function AIEvaluator({ user }) {
  const role = String(user?.role || '').trim().toLowerCase()
  const allowed = ['admin', 'doctor'].includes(role)

  const [visits, setVisits] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [evaluating, setEvaluating] = useState(false)
  const [error, setError] = useState('')

  const loadVisits = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await getVisits()
      const rows = asArray(data)
      setVisits(rows)
      if (selectedId && !rows.some((item) => String(item.id) === String(selectedId))) {
        setSelectedId('')
        setResult(null)
      }
    } catch (err) {
      setError(getApiErrorMessage(err) || 'Gagal mengambil riwayat pemeriksaan.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (allowed) loadVisits()
  }, [allowed])

  const runEvaluation = async (event) => {
    event.preventDefault()
    const visit = visits.find((item) => String(item.id) === String(selectedId))
    if (!visit) {
      setError('Pilih data pemeriksaan terlebih dahulu.')
      return
    }

    setEvaluating(true)
    setError('')
    setResult(null)
    try {
      const response = await evaluateVisitDocumentation({
        diagnosis: visit.diagnosis || '',
        treatment: visit.treatment || '',
        notes: visit.notes || ''
      })
      setResult(response)
    } catch (err) {
      if (canUseFallback(err)) {
        setResult(evaluateLocally({
          diagnosis: visit.diagnosis || '',
          treatment: visit.treatment || '',
          notes: visit.notes || ''
        }))
      } else {
        setError(getApiErrorMessage(err) || 'Evaluasi gagal dijalankan.')
      }
    } finally {
      setEvaluating(false)
    }
  }

  if (!allowed) {
    return (
      <section className="content-card">
        <div className="card-header">
          <div>
            <h3>Akses terbatas</h3>
            <p>AI Evaluator hanya dapat digunakan oleh Admin dan Dokter.</p>
          </div>
        </div>
      </section>
    )
  }

  const selectedVisit = visits.find((item) => String(item.id) === String(selectedId))

  return (
    <>
      <section className="welcome-section">
        <div>
          <span className="welcome-label">DOCUMENTATION EVALUATOR</span>
          <h2>AI Evaluator</h2>
          <p>Periksa kelengkapan dokumentasi pemeriksaan yang sudah tersimpan.</p>
        </div>
      </section>

      {error && <p className="error-message">{error}</p>}

      <section className="content-card">
        <div className="card-header">
          <div>
            <h3><Sparkles size={17} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 7 }} />Evaluasi Dokumentasi</h3>
            <p>Pilih riwayat pemeriksaan untuk memulai evaluasi.</p>
          </div>
          <button className="cancel-button" type="button" onClick={loadVisits} disabled={loading}>
            <RefreshCw size={15} /> Perbarui
          </button>
        </div>

        <form onSubmit={runEvaluation} style={{ padding: '0 24px 24px' }}>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="evaluation-visit">Data Pemeriksaan</label>
              <select id="evaluation-visit" required value={selectedId} onChange={(event) => { setSelectedId(event.target.value); setResult(null) }}>
                <option value="">Pilih riwayat pemeriksaan</option>
                {visits.map((visit) => (
                  <option key={visit.id} value={visit.id}>
                    Pemeriksaan #{visit.id} — Pendaftaran #{visit.registration_id}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedVisit && (
            <div style={{ marginTop: 18, padding: 16, background: '#f8faff', border: '1px solid #e7edf8', borderRadius: 9 }}>
              <strong style={{ fontSize: 12, color: '#35435a' }}>Ringkasan data yang akan dievaluasi</strong>
              <p style={{ fontSize: 12, marginTop: 10 }}><b>Diagnosis:</b> {selectedVisit.diagnosis}</p>
              <p style={{ fontSize: 12, marginTop: 7 }}><b>Tindakan/Pengobatan:</b> {selectedVisit.treatment}</p>
              <p style={{ fontSize: 12, marginTop: 7 }}><b>Catatan:</b> {selectedVisit.notes || 'Tidak ada catatan tambahan'}</p>
            </div>
          )}

          <div className="form-actions">
            <button className="primary-button" type="submit" disabled={evaluating || loading || !selectedId}>
              <Sparkles size={16} /> {evaluating ? 'Mengevaluasi...' : 'Mulai Evaluasi'}
            </button>
          </div>
        </form>
      </section>

      {result?.source === 'fallback' && (
        <p style={{ marginTop: 16, padding: '12px 16px', borderRadius: 8, background: '#fff8e8', border: '1px solid #f2dfb5', color: '#805b16', fontSize: 12 }}>
          Layanan evaluasi utama sedang tidak tersedia. Hasil ini dihitung menggunakan fallback lokal dengan aturan penilaian yang sama.
        </p>
      )}

      {result && (
        <section className="content-card" style={{ marginTop: 22 }}>
          <div className="card-header">
            <div>
              <h3>Hasil Evaluasi</h3>
              <p>Evaluasi kelengkapan isian administratif.</p>
            </div>
            <span style={{ fontSize: 12, fontWeight: 700, color: result.score >= 90 ? '#16865b' : '#b7791f' }}>
              {result.status}
            </span>
          </div>

          <div style={{ padding: '0 24px 24px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 15 }}>
              <strong style={{ fontSize: 34, color: '#2864dc' }}>{result.score}</strong>
              <span style={{ fontSize: 12, color: '#8994a7' }}>/ 100 poin</span>
            </div>

            {result.grade && (
              <p style={{ fontSize: 12, marginBottom: 15 }}>
                <b>Grade: {result.grade}</b> · Skor kesesuaian kelengkapan: {Number(result.similarity_score).toFixed(2)}
                {Number.isInteger(result.attempts) && <> · Percobaan layanan: {result.attempts}</>}
              </p>
            )}

            <div style={{ display: 'grid', gap: 10 }}>
              {result.checks?.map((check) => (
                <div key={check.field} style={{ display: 'flex', justifyContent: 'space-between', gap: 14, padding: 13, border: '1px solid #edf0f5', borderRadius: 8 }}>
                  <div>
                    <strong style={{ fontSize: 12 }}>{check.field}</strong>
                    <p style={{ fontSize: 11, marginTop: 5, color: '#8994a7' }}>{check.message}</p>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: check.complete ? '#16865b' : '#b7791f' }}>
                    {check.complete ? 'Terisi' : 'Belum lengkap'}
                  </span>
                </div>
              ))}
            </div>

            <p style={{ fontSize: 12, marginTop: 16 }}>{result.summary}</p>
            <p style={{ fontSize: 11, marginTop: 12, color: '#778398', lineHeight: 1.6 }}>
              <ShieldCheck size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 5 }} />
              {result.disclaimer}
            </p>
            <p style={{ fontSize: 10, marginTop: 8, color: '#a0a8b6' }}>
              Mesin evaluasi: {result.source === 'fallback' ? 'Fallback lokal (aturan simulasi)' : result.evaluator + ' (simulasi)'}
            </p>
          </div>
        </section>
      )}
    </>
  )
}
