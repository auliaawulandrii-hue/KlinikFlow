import { useEffect, useState } from 'react'
import {
  getDoctors, getPatients, getSchedules, createSchedule, updateSchedule, deleteSchedule,
  getRegistrations, createRegistration, updateRegistration,
  getQueues, createQueue, updateQueueStatus,
  getVisits, createVisit, updateVisit, getQueueWebSocketUrl,
} from './services/api'
import { Plus, RefreshCw } from 'lucide-react'

const arrayData = (v) => Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []
const messageOf = (e, fallback) => {
  const d = e?.response?.data?.detail
  return typeof d === 'string' ? d : Array.isArray(d) ? d.map(x => x.msg).join(', ') : fallback
}
const today = () => new Date().toISOString().slice(0, 10)
const timeOf = (v) => String(v || '').slice(0, 5)
const dateOf = (v) => v ? new Date(v).toLocaleDateString('id-ID') : '-'

export default function OperationalModules({ page, user }) {
  const role = String(user?.role || '').toLowerCase()
  const isAdmin = role === 'admin'
  const isStaff = role === 'staff'
  const isDoctor = role === 'doctor'
  const canManage = isAdmin || isStaff
  const [doctors, setDoctors] = useState([])
  const [patients, setPatients] = useState([])
  const [schedules, setSchedules] = useState([])
  const [registrations, setRegistrations] = useState([])
  const [queues, setQueues] = useState([])
  const [visits, setVisits] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [socketStatus, setSocketStatus] = useState('disconnected')
  const [socketDetail, setSocketDetail] = useState('')
  const [editing, setEditing] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [scheduleForm, setScheduleForm] = useState({ doctor_id:'', practice_date:today(), start_time:'08:00', end_time:'12:00', quota:20 })
  const [registrationForm, setRegistrationForm] = useState({ patient_id:'', schedule_id:'', complaint:'' })
  const [queueRegistration, setQueueRegistration] = useState('')
  const [visitForm, setVisitForm] = useState({ registration_id:'', diagnosis:'', treatment:'', notes:'' })

  const load = async () => {
    setLoading(true); setError('')
    try {
      const [d,p,s,r,q,v] = await Promise.all([
        getDoctors(), getPatients(), getSchedules(), getRegistrations(), getQueues(), getVisits()
      ])
      setDoctors(arrayData(d)); setPatients(arrayData(p)); setSchedules(arrayData(s))
      setRegistrations(arrayData(r)); setQueues(arrayData(q)); setVisits(arrayData(v))
    } catch (e) { setError(messageOf(e, 'Gagal memuat data modul.')) }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [page])

  useEffect(() => {
    if (page !== 'Monitoring Real-Time') return

    let socket
    let reconnectTimer
    let stopped = false

    const connect = () => {
      console.log('WEBSOCKET CONNECT DIPANGGIL')
      if (stopped) return
      const token = localStorage.getItem('access_token')
      if (!token) {
        setSocketStatus('disconnected')
        return
      }

      socket = new WebSocket(getQueueWebSocketUrl())
      setSocketStatus('connecting')

      socket.onopen = () => {
        setSocketStatus('connected')
        setSocketDetail('')
      }
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data)
          if (message.event === 'queue_created' || message.event === 'queue_status_updated') {
            load()
          }
        } catch {
          // Abaikan pesan yang formatnya tidak dikenali.
        }
      }
      socket.onerror = () => setSocketStatus('disconnected')
      socket.onclose = (event) => {
        setSocketStatus('disconnected')
        setSocketDetail(`Kode ${event.code}: ${event.reason || 'Koneksi ditutup oleh server'}`)
        if (!stopped) reconnectTimer = setTimeout(connect, 3000)
      }
    }

    connect()
    return () => {
      stopped = true
      clearTimeout(reconnectTimer)
      if (socket) socket.close()
    }
  }, [page])

  const submitSchedule = async (e) => {
    e.preventDefault()
    if (!canManage) return
    setSaving(true); setError('')
    try {
      const data = { ...scheduleForm, doctor_id:Number(scheduleForm.doctor_id), quota:Number(scheduleForm.quota) }
      if (editing) await updateSchedule(editing.id, data)
      else await createSchedule(data)
      setShowForm(false); setEditing(null); await load()
    } catch (e) { setError(messageOf(e, 'Gagal menyimpan jadwal praktik.')) }
    finally { setSaving(false) }
  }
  const removeSchedule = async (id) => {
    if (!window.confirm('Hapus jadwal praktik ini?')) return
    try { await deleteSchedule(id); await load() }
    catch (e) { setError(messageOf(e, 'Jadwal tidak dapat dihapus.')) }
  }
  const submitRegistration = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try {
      await createRegistration({ patient_id:Number(registrationForm.patient_id), schedule_id:Number(registrationForm.schedule_id), complaint:registrationForm.complaint.trim() })
      setRegistrationForm({ patient_id:'', schedule_id:'', complaint:'' }); await load()
    } catch (e) { setError(messageOf(e, 'Gagal membuat pendaftaran.')) }
    finally { setSaving(false) }
  }
  const submitQueue = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try { await createQueue({ registration_id:Number(queueRegistration) }); setQueueRegistration(''); await load() }
    catch (e) { setError(messageOf(e, 'Gagal membuat antrean.')) }
    finally { setSaving(false) }
  }
  const changeQueue = async (id, status) => {
    try { await updateQueueStatus(id, status); await load() }
    catch (e) { setError(messageOf(e, 'Gagal mengubah status antrean.')) }
  }
  const submitVisit = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try {
      await createVisit({ ...visitForm, registration_id:Number(visitForm.registration_id), notes:visitForm.notes.trim() || null })
      setVisitForm({ registration_id:'', diagnosis:'', treatment:'', notes:'' }); await load()
    } catch (e) { setError(messageOf(e, 'Gagal menyimpan pemeriksaan.')) }
    finally { setSaving(false) }
  }
  const patientName = (id) => patients.find(x => x.id === id)?.name || `Pasien #${id}`
  const doctorName = (id) => {
    const d = doctors.find(x => x.id === id)
    return d ? `Dokter #${d.id} — ${d.specialization || 'Dokter'}` : `Dokter #${id}`
  }
  const scheduleName = (id) => {
    const s = schedules.find(x => x.id === id)
    return s ? `${doctorName(s.doctor_id)} | ${dateOf(s.practice_date)} (${timeOf(s.start_time)}–${timeOf(s.end_time)})` : `Jadwal #${id}`
  }
  const registrationName = (id) => {
    const r = registrations.find(x => x.id === id)
    return r ? `Pendaftaran #${id} — ${patientName(r.patient_id)}` : `Pendaftaran #${id}`
  }
  const card = (title, desc, children) => <section className="content-card">
    <div className="card-header"><div><h3>{title}</h3><p>{desc}</p></div>
      <button className="cancel-button" type="button" onClick={load} disabled={loading}><RefreshCw size={16}/> Refresh</button>
    </div>{children}
  </section>
  const field = (label, child) => <div className="form-group"><label>{label}</label>{child}</div>
  const table = (headers, rows, empty) => <div className="table-wrapper"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{loading ? <tr><td colSpan={headers.length}>Memuat data...</td></tr> : rows.length ? rows : <tr><td colSpan={headers.length}>{empty}</td></tr>}</tbody></table></div>
  const errorBox = error && <p className="error-message">{error}</p>

  if (page === 'Jadwal Praktik') return <>
    <section className="welcome-section"><div><span className="welcome-label">SCHEDULE MANAGEMENT</span><h2>Jadwal Praktik</h2><p>Atur tanggal, jam pelayanan, dokter, dan kuota praktik.</p></div></section>
    {errorBox}
    {canManage && (showForm || editing) && <section className="content-card"><div className="card-header"><div><h3>{editing ? 'Edit Jadwal' : 'Tambah Jadwal'}</h3></div></div>
      <form onSubmit={submitSchedule}><div className="form-grid">
        {field('Dokter', <select required value={scheduleForm.doctor_id} onChange={e=>setScheduleForm({...scheduleForm,doctor_id:e.target.value})}><option value="">Pilih dokter</option>{doctors.map(d=><option key={d.id} value={d.id}>Dokter #{d.id} — {d.specialization}</option>)}</select>)}
        {field('Tanggal Praktik', <input type="date" required min={today()} value={scheduleForm.practice_date} onChange={e=>setScheduleForm({...scheduleForm,practice_date:e.target.value})}/>)}
        {field('Jam Mulai', <input type="time" required value={scheduleForm.start_time} onChange={e=>setScheduleForm({...scheduleForm,start_time:e.target.value})}/>)}
        {field('Jam Selesai', <input type="time" required value={scheduleForm.end_time} onChange={e=>setScheduleForm({...scheduleForm,end_time:e.target.value})}/>)}
        {field('Kuota Pasien', <input type="number" min="1" required value={scheduleForm.quota} onChange={e=>setScheduleForm({...scheduleForm,quota:e.target.value})}/>)}
      </div><div className="form-actions"><button className="primary-button" disabled={saving}>{saving?'Menyimpan...':'Simpan Jadwal'}</button><button type="button" className="cancel-button" onClick={()=>{setShowForm(false);setEditing(null)}}>Batal</button></div></form>
    </section>}
    {card('Daftar Jadwal Praktik','Jadwal yang tersimpan pada database.',<>
      {canManage && <div className="form-actions"><button className="primary-button" onClick={()=>{setEditing(null);setScheduleForm({doctor_id:doctors[0]?.id || '',practice_date:today(),start_time:'08:00',end_time:'12:00',quota:20});setShowForm(true)}}><Plus size={16}/> Tambah Jadwal</button></div>}
      {table(['ID','DOKTER','TANGGAL','JAM PRAKTIK','KUOTA','AKSI'],schedules.map(s=><tr key={s.id}><td>{s.id}</td><td>{doctorName(s.doctor_id)}</td><td>{dateOf(s.practice_date)}</td><td>{timeOf(s.start_time)}–{timeOf(s.end_time)}</td><td>{s.quota}</td><td>{canManage?<><button className="cancel-button" onClick={()=>{setEditing(s);setShowForm(false);setScheduleForm({...s,practice_date:String(s.practice_date).slice(0,10),start_time:timeOf(s.start_time),end_time:timeOf(s.end_time)})}}>Edit</button> <button className="cancel-button" onClick={()=>removeSchedule(s.id)}>Hapus</button></>:'Lihat saja'}</td></tr>),'Belum ada jadwal praktik.') }
    </>)}
  </>

  if (page === 'Pendaftaran') return <>
    <section className="welcome-section"><div><span className="welcome-label">PATIENT REGISTRATION</span><h2>Pendaftaran Pemeriksaan</h2><p>Daftarkan pasien ke jadwal praktik yang tersedia.</p></div></section>{errorBox}
    {canManage && card('Form Pendaftaran','Pilih pasien dan jadwal praktik.',<form onSubmit={submitRegistration}><div className="form-grid">
      {field('Pasien',<select required value={registrationForm.patient_id} onChange={e=>setRegistrationForm({...registrationForm,patient_id:e.target.value})}><option value="">Pilih pasien</option>{patients.map(p=><option key={p.id} value={p.id}>{p.name} (ID {p.id})</option>)}</select>)}
      {field('Jadwal Praktik',<select required value={registrationForm.schedule_id} onChange={e=>setRegistrationForm({...registrationForm,schedule_id:e.target.value})}><option value="">Pilih jadwal</option>{schedules.map(s=><option key={s.id} value={s.id}>#{s.id} — {scheduleName(s.id)} — kuota {s.quota}</option>)}</select>)}
      {field('Keluhan',<textarea required minLength="3" value={registrationForm.complaint} onChange={e=>setRegistrationForm({...registrationForm,complaint:e.target.value})}/>)}
    </div><div className="form-actions"><button className="primary-button" disabled={saving}> {saving?'Menyimpan...':'Daftarkan Pasien'}</button></div></form>)}
    {card('Daftar Pendaftaran','Data pendaftaran pasien.',table(['ID','PASIEN','JADWAL','WAKTU DAFTAR','KELUHAN','STATUS'],registrations.map(r=><tr key={r.id}><td>{r.id}</td><td>{patientName(r.patient_id)}</td><td>{scheduleName(r.schedule_id)}</td><td>{dateOf(r.registration_time)}</td><td>{r.complaint}</td><td>{r.status}</td></tr>),'Belum ada pendaftaran.'))}
  </>

  if (page === 'Antrean Digital' || page === 'Monitoring Real-Time') return <>
    <section className="welcome-section"><div><span className="welcome-label">QUEUE MONITORING</span><h2>{page === 'Antrean Digital' ? 'Antrean Digital' : 'Monitoring Antrean'}</h2><p>Kelola nomor antrean dan status pelayanan pasien.</p>
      {page === 'Monitoring Real-Time' && <p className="connection-status">
        Koneksi WebSocket: <strong>{socketStatus === 'connected' ? 'Terhubung' : socketStatus === 'connecting' ? 'Menghubungkan...' : 'Terputus — mencoba menyambungkan kembali'}</strong>
        {socketDetail && <span> ({socketDetail})</span>}
      </p>}
    </div></section>{errorBox}
    {canManage && card('Buat Nomor Antrean','Pilih pendaftaran yang belum memiliki antrean.',<form onSubmit={submitQueue}><div className="form-grid">{field('Pendaftaran',<select required value={queueRegistration} onChange={e=>setQueueRegistration(e.target.value)}><option value="">Pilih pendaftaran</option>{registrations.filter(r=>!queues.some(q=>q.registration_id===r.id)).map(r=><option key={r.id} value={r.id}>#{r.id} — {patientName(r.patient_id)}</option>)}</select>)}</div><div className="form-actions"><button className="primary-button" disabled={saving || !queueRegistration}>{saving?'Membuat...':'Buat Antrean'}</button></div></form>)}
    {card('Daftar Antrean','Perubahan status diperbarui melalui API.',table(['NO. ANTREAN','PASIEN','JADWAL','STATUS','WAKTU DIPANGGIL','AKSI'],queues.map(q=>{const r=registrations.find(x=>x.id===q.registration_id);return <tr key={q.id}><td><strong>{String(q.queue_number).padStart(3,'0')}</strong></td><td>{r?patientName(r.patient_id):registrationName(q.registration_id)}</td><td>{r?scheduleName(r.schedule_id):'-'}</td><td>{q.status}</td><td>{q.called_at?new Date(q.called_at).toLocaleString('id-ID'):'-'}</td><td>{q.status==='waiting' && !isDoctor ? <button className="primary-button" onClick={()=>changeQueue(q.id,'called')}>Panggil</button> : q.status==='called' && !isDoctor ? <><button className="cancel-button" onClick={()=>changeQueue(q.id,'waiting')}>Kembalikan</button> <button className="primary-button" onClick={()=>changeQueue(q.id,'completed')}>Selesai</button></> : '—'}</td></tr>}),'Belum ada antrean.'))}
  </>

  if (page === 'Riwayat Kunjungan') return <>
    <section className="welcome-section"><div><span className="welcome-label">VISIT HISTORY</span><h2>Riwayat Kunjungan</h2><p>Catat hasil pemeriksaan pasien dan lihat riwayat kunjungan.</p></div></section>{errorBox}
    {isDoctor && card('Catat Pemeriksaan','Hanya pendaftaran dengan antrean berstatus dipanggil yang dapat diperiksa.',<form onSubmit={submitVisit}><div className="form-grid">
      {field('Pendaftaran',<select required value={visitForm.registration_id} onChange={e=>setVisitForm({...visitForm,registration_id:e.target.value})}><option value="">Pilih pasien yang dipanggil</option>{registrations.filter(r=>queues.some(q=>q.registration_id===r.id && q.status==='called') && !visits.some(v=>v.registration_id===r.id)).map(r=><option key={r.id} value={r.id}>#{r.id} — {patientName(r.patient_id)}</option>)}</select>)}
      {field('Diagnosis',<textarea required minLength="3" value={visitForm.diagnosis} onChange={e=>setVisitForm({...visitForm,diagnosis:e.target.value})}/>)}
      {field('Tindakan / Pengobatan',<textarea required minLength="3" value={visitForm.treatment} onChange={e=>setVisitForm({...visitForm,treatment:e.target.value})}/>)}
      {field('Catatan Tambahan',<textarea value={visitForm.notes} onChange={e=>setVisitForm({...visitForm,notes:e.target.value})}/>)}
    </div><div className="form-actions"><button className="primary-button" disabled={saving}>{saving?'Menyimpan...':'Simpan Pemeriksaan'}</button></div></form>)}
    {card('Riwayat Pemeriksaan','Data kunjungan yang tersimpan.',table(['ID','PENDAFTARAN','DIAGNOSIS','TINDAKAN','CATATAN','WAKTU'],visits.map(v=><tr key={v.id}><td>{v.id}</td><td>{registrationName(v.registration_id)}</td><td>{v.diagnosis}</td><td>{v.treatment}</td><td>{v.notes || '-'}</td><td>{new Date(v.visit_time).toLocaleString('id-ID')}</td></tr>),'Belum ada riwayat kunjungan.'))}
  </>
  return null
}
