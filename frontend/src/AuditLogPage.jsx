import { useEffect, useState } from 'react'
import { RefreshCw, Activity, Globe, CheckCircle2, AlertCircle, ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react'
import { getAuditLogs } from './services/api'
import './AuditLog.css'

const LIMIT = 50
const number = n => new Intl.NumberFormat('id-ID').format(Number(n || 0))
const statusClass = code => code >= 500 ? 'audit-error' : code >= 400 ? 'audit-warning' : code >= 200 && code < 300 ? 'audit-success' : 'audit-neutral'
const time = value => value ? new Date(value).toLocaleString('id-ID', { timeZone: 'Asia/Makassar', dateStyle: 'short', timeStyle: 'medium' }) : 'Tidak tercatat'
const errorOf = error => typeof error?.response?.data?.detail === 'string' ? error.response.data.detail : 'Gagal memuat audit log. Pastikan backend dan database berjalan.'

export default function AuditLogPage({ user }) {
  const admin = String(user?.role || '').trim().toLowerCase() === 'admin'
  const [summary, setSummary] = useState(null)
  const [offset, setOffset] = useState(0)
  const [version, setVersion] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!admin) return
    let active = true
    const load = async () => {
      setLoading(true); setError('')
      try {
        const response = await getAuditLogs({ limit: LIMIT, offset })
        if (active) setSummary(response)
      } catch (e) {
        if (active) { setSummary(null); setError(errorOf(e)) }
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [admin, offset, version])

  const refresh = () => { setOffset(0); setVersion(v => v + 1) }
  const persistent = summary?.storage === 'postgresql'
  const counts = summary?.status_frequency || {}
  const codes = [...new Set([200, 404, 500, ...Object.keys(counts).map(Number)])].sort((a,b)=>a-b)
  const success = codes.filter(c=>c>=200&&c<300).reduce((n,c)=>n+Number(counts[c]||0),0)
  const errors = codes.filter(c=>c>=400&&c<600).reduce((n,c)=>n+Number(counts[c]||0),0)
  const total = Number(summary?.total_requests || 0)
  const rows = Array.isArray(summary?.history) ? (summary.storage ? summary.history : [...summary.history].reverse().slice(offset,offset+LIMIT)) : []
  const metrics = [
    ['Total request', total, Activity, 'blue'],
    ['IP unik', summary?.unique_ip_count || 0, Globe, 'purple'],
    ['Request berhasil (2xx)', success, CheckCircle2, 'green'],
    ['Request gagal (4xx / 5xx)', errors, AlertCircle, 'orange']
  ]
  return <div className="audit-page">
    <section className="welcome-section">
      <div><span className="welcome-label">SYSTEM MONITORING</span><h2>Audit Log</h2><p>Pencatatan request dan aktivitas sistem KlinikFlow.</p></div>
      {admin && <button className="cancel-button" type="button" onClick={refresh} disabled={loading}><RefreshCw size={16}/> Refresh</button>}
    </section>
    {!admin ? <section className="content-card audit-access"><ShieldCheck size={26}/><div><h3>Akses administrator diperlukan</h3><p>Riwayat request dan alamat IP hanya tersedia bagi admin. Laporan statistik tetap tersedia sesuai hak akses akun.</p></div></section> : <>
      {error && <p className="error-message" role="alert">{error}</p>}
      {loading && !summary && <section className="content-card"><p>Memuat riwayat audit...</p></section>}
      {summary && <>
        <div className={persistent?'audit-store audit-store-ok':'audit-store audit-store-warn'} role="status">
          <strong>{persistent ? 'Tersimpan permanen di PostgreSQL' : 'Backend masih menggunakan audit log memori'}</strong>
          <span>{persistent ? 'Ringkasan dihitung dari seluruh riwayat tersimpan.' : 'Jalankan ulang backend agar penyimpanan permanen aktif.'}</span>
          {persistent && (summary.pending_count > 0 || summary.dropped_count > 0) && <span className="audit-warning-text">{number(summary.pending_count)} request menunggu penyimpanan; {number(summary.dropped_count)} request tidak tersimpan karena buffer penuh.</span>}
        </div>
        <section className="stats-grid" aria-label="Ringkasan audit">
          {metrics.map(([label,value,Icon,color])=><div className="stat-card" key={label}><div className="stat-top"><div className={`stat-icon ${color}`}><Icon size={22}/></div></div><p>{label}</p><h3>{number(value)}</h3></div>)}
        </section>
        <section className="content-card">
          <div className="card-header"><div><h3>Frekuensi dan endpoint berdasarkan status</h3><p>HTTP 200, 404, dan 500 selalu ditampilkan, beserta status lain yang tercatat.</p></div></div>
          <div className="table-wrapper"><table><thead><tr><th>STATUS HTTP</th><th>JUMLAH REQUEST</th><th>ENDPOINT</th></tr></thead><tbody>
            {codes.map(code=><tr key={code}><td><span className={`audit-status ${statusClass(code)}`}>{code}</span></td><td><strong>{number(counts[code])}</strong></td><td><div className="audit-endpoints">{[...new Set(summary.endpoints_by_status?.[code] || [])].map(endpoint=><code key={endpoint}>{endpoint}</code>)}{!(summary.endpoints_by_status?.[code]?.length) && <span>—</span>}</div></td></tr>)}
          </tbody></table></div>
        </section>
        <section className="content-card">
          <div className="card-header"><div><h3>Riwayat Request</h3><p>Request terbaru terlebih dahulu. Riwayat lama yang berasal dari memori tidak memiliki waktu atau metode request.</p></div></div>
          <div className="table-wrapper"><table><thead><tr><th>WAKTU (WITA)</th><th>IP ADDRESS</th><th>METHOD</th><th>ENDPOINT</th><th>STATUS</th><th>SUMBER</th></tr></thead><tbody>
            {loading ? <tr><td colSpan={6}>Memuat riwayat...</td></tr> : rows.length ? rows.map((row,index)=><tr key={row.id || offset+index}>
              <td className="audit-time">{time(row.recorded_at)}</td><td>{row.ip_address || 'unknown'}</td><td>{row.method || '—'}</td><td className="audit-path">{row.endpoint}</td>
              <td><span className={`audit-status ${statusClass(row.status_code)}`}>{row.status_code}</span></td><td>{row.source === 'http' ? 'Database' : 'Riwayat lama'}</td>
            </tr>) : <tr><td colSpan={6}>Belum ada riwayat request pada halaman ini.</td></tr>}
          </tbody></table></div>
          <div className="audit-pagination">
            <span>{total ? `${number(offset+1)}–${number(Math.min(offset+rows.length,total))} dari ${number(total)} request` : '0 request'}</span>
            <div><button className="cancel-button" disabled={loading||offset===0} onClick={()=>setOffset(v=>Math.max(v-LIMIT,0))}><ChevronLeft size={16}/> Sebelumnya</button><button className="cancel-button" disabled={loading||offset+LIMIT>=total} onClick={()=>setOffset(v=>v+LIMIT)}>Berikutnya <ChevronRight size={16}/></button></div>
          </div>
        </section>
      </>}
    </>}
  </div>
}
