
import { useEffect, useMemo, useState } from 'react'
import Login from './Login'
import OperationalModules from './OperationalModules'
import PatientDetail from './PatientDetail'
import AIEvaluator from './AIEvaluator'
import AuditLogPage from './AuditLogPage'
import RenderingComparison from './RenderingComparison'
import { useDashboardStats } from './useDashboardStats'

import {
  getCurrentUser,
  logoutUser,
  getPatients,
  createPatient,
  updatePatient,
  deletePatient,
  getReport,
  exportReport,

  // Doctor Management
  getDoctors,
  createDoctor,
  updateDoctor,
  deleteDoctor,
} from './services/api'

import {
  LayoutDashboard,
  Users,
  ClipboardList,
  FileText,
  Settings,
  LogOut,
  Bell,
  Search,
  UserRound,
  CalendarDays,
  Activity,
  Plus,
  MoreHorizontal,
  HeartPulse,
  Menu,
  RefreshCw,
  Download,
  Stethoscope,
  CalendarClock,
  ClipboardPlus,
  ListOrdered,
  Radio,
  History,
  BrainCircuit,
  ShieldCheck,
  LockKeyhole,
  X,
  ChevronRight,
  Clock,
  AlertCircle,
  CheckCircle2,
  UserCog,
} from 'lucide-react'

import './App.css'

// ==================================================
// NAVIGATION CONFIGURATION
// ==================================================

const navigationGroups = [
  {
    title: 'MENU UTAMA',
    items: [
      { label: 'Dashboard', icon: LayoutDashboard, status: 'ready' },
      { label: 'Data Pasien', icon: Users, status: 'ready' },
      { label: 'Manajemen Dokter', icon: Stethoscope, status: 'ready' },
      { label: 'Jadwal Praktik', icon: CalendarClock, status: 'ready' },
      { label: 'Pendaftaran', icon: ClipboardPlus, status: 'ready' },
      { label: 'Antrean Digital', icon: ListOrdered, status: 'ready' },
      { label: 'Monitoring Real-Time', icon: Radio, status: 'ready' },
      { label: 'Riwayat Kunjungan', icon: History, status: 'ready' },
    ],
  },
  {
    title: 'SISTEM',
    items: [
      { label: 'AI Evaluator', icon: BrainCircuit, status: 'ready' },
      { label: 'Audit Log', icon: ClipboardList, status: 'ready' },
      { label: 'Laporan', icon: FileText, status: 'ready' },
      { label: 'CSR & SSR', icon: LayoutDashboard, status: 'ready' },
    ],
  },
]

const settingsNavigation = {
  label: 'Pengaturan',
  icon: Settings,
}

// ==================================================
// HELPER FUNCTIONS
// ==================================================

const PATIENT_PHONE_ERROR = 'Nomor telepon harus 12 atau 13 digit angka dan diawali 08.'
const isValidPatientPhone = (value) => typeof value === 'string' && (value.length === 12 || value.length === 13) && /^08[0-9]{10,11}$/.test(value)
const formatPatientNumber = (number) => `PT-${String(number).padStart(3, '0')}`

const formatDate = (value) => {
  if (!value) return '-'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return String(value)

  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

const formatDateTime = (value) => {
  if (!value) return '-'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return String(value)

  return date.toLocaleString('id-ID')
}

const getRoleName = (role) => {
  const roles = {
    admin: 'Administrator',
    doctor: 'Dokter',
    staff: 'Staff',
  }

  return roles[role] || role || 'Pengguna'
}

const getInitials = (name) => {
  if (!name) return 'U'

  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
}

const getArrayData = (data) => {
  if (Array.isArray(data)) return data

  if (Array.isArray(data?.items)) return data.items
  if (Array.isArray(data?.logs)) return data.logs
  if (Array.isArray(data?.history)) return data.history
  if (Array.isArray(data?.data)) return data.data

  return []
}

const getErrorMessage = (error, fallback) => {
  const detail = error?.response?.data?.detail

  if (typeof detail === 'string') return detail

  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg).join(', ')
  }

  return fallback
}

// ==================================================
// PLACEHOLDER PAGE
// ==================================================

function ModulePlaceholder({ title, description, icon: Icon }) {
  return (
    <section className="content-card module-placeholder">

      <div className="module-placeholder-icon">
        <Icon size={34} />
      </div>

      <span className="welcome-label">MODUL KLINIKFLOW</span>

      <h2>{title}</h2>

      <p>{description}</p>

      <div className="module-status">
        <Clock size={17} />
        <span>
          Antarmuka disiapkan — menunggu integrasi endpoint backend.
        </span>
      </div>

      <p className="module-note">
        Modul ini belum mengambil atau menyimpan data.
        Fungsionalitas akan diaktifkan setelah API dan struktur
        database terkait tersedia.
      </p>

    </section>
  )
}

// ==================================================
// MAIN DASHBOARD
// ==================================================

function Dashboard({ user, onLogout }) {

  // -----------------------------------------------
  // PAGE STATE
  // -----------------------------------------------

  const [activePage, setActivePage] = useState('Dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // -----------------------------------------------
  // DATA STATE
  // -----------------------------------------------

  const [patients, setPatients] = useState([])
  const [report, setReport] = useState(null)

  // DOCTOR DATA STATE
  const [doctors, setDoctors] = useState([])
  const [loadingDoctors, setLoadingDoctors] = useState(false)
  const [savingDoctor, setSavingDoctor] = useState(false)
  const [doctorError, setDoctorError] = useState('')

  const [showAddDoctor, setShowAddDoctor] = useState(false)
  const [editingDoctor, setEditingDoctor] = useState(null)
  const [activeActionDoctorId, setActiveActionDoctorId] = useState(null)

  const emptyDoctor = {
    user_id: '',
    specialization: '',
    license_number: '',
  }

  const [newDoctor, setNewDoctor] = useState(emptyDoctor)

  // -----------------------------------------------
  // LOADING STATE
  // -----------------------------------------------

  const [loadingPatients, setLoadingPatients] = useState(true)
  const [loadingReport, setLoadingReport] = useState(false)

  const [savingPatient, setSavingPatient] = useState(false)
  const [exporting, setExporting] = useState(false)

  // -----------------------------------------------
  // ERROR STATE
  // -----------------------------------------------

  const [patientError, setPatientError] = useState('')
  const [patientPhoneError, setPatientPhoneError] = useState(false)
  const [pageError, setPageError] = useState('')

  // -----------------------------------------------
  // PATIENT FORM STATE
  // -----------------------------------------------

  const [showAddPatient, setShowAddPatient] = useState(false)
  const [editingPatient, setEditingPatient] = useState(null)
  const [selectedPatientDetail, setSelectedPatientDetail] = useState(null)
  const [activeActionPatientId, setActiveActionPatientId] = useState(null)

  const [searchPatient, setSearchPatient] = useState('')

  const emptyPatient = {
    name: '',
    birth_date: '',
    phone: '',
    address: '',
  }

  const [newPatient, setNewPatient] = useState(emptyPatient)

  // -----------------------------------------------
  // REPORT STATE
  // -----------------------------------------------

  const [reportKind, setReportKind] = useState('status')

  // -----------------------------------------------
  // USER ROLE
  // -----------------------------------------------

  const userRole = String(user?.role || '').toLowerCase()

  const canViewPatients = [
    'admin',
    'doctor',
    'staff',
  ].includes(userRole)

  const canCreatePatients = [
    'admin',
    'staff',
  ].includes(userRole)

  const canEditPatients = [
    'admin',
    'staff',
  ].includes(userRole)

  const canDeletePatients = userRole === 'admin'

  // Hak akses manajemen dokter
  const canViewDoctors = ['admin', 'doctor', 'staff'].includes(userRole)
  const canManageDoctors = userRole === 'admin'
  const dashboardStats = useDashboardStats(activePage === 'Dashboard' && canViewPatients)

  const displayName =
    user?.full_name ||
    user?.name ||
    user?.email ||
    'Pengguna Klinik'

  const displayRole = getRoleName(userRole)

  // ==================================================
  // FETCH PATIENTS
  // ==================================================

  const fetchPatients = async () => {
    dashboardStats.refresh()
    try {
      setLoadingPatients(true)
      setPatientError('')

      const response = await getPatients()

      setPatients(getArrayData(response))

    } catch (error) {
      setPatientError(
        getErrorMessage(error, 'Gagal mengambil data pasien.')
      )
    } finally {
      setLoadingPatients(false)
    }
  }

  // ==================================================
  // FETCH REPORT
  // ==================================================

  const fetchReport = async (kind = reportKind) => {
    try {
      setLoadingReport(true)
      setPageError('')

      const response = await getReport(kind)

      setReport(response)

    } catch (error) {
      setPageError(
        getErrorMessage(error, 'Gagal mengambil laporan.')
      )
    } finally {
      setLoadingReport(false)
    }
  }

  // ==================================================
  // FETCH DOCTORS
  // ==================================================

  const fetchDoctors = async () => {
    try {
      setLoadingDoctors(true)
      setDoctorError('')

      const response = await getDoctors()
      setDoctors(getArrayData(response))
    } catch (error) {
      setDoctorError(
        getErrorMessage(error, 'Gagal mengambil data dokter.')
      )
    } finally {
      setLoadingDoctors(false)
    }
  }

  // ==================================================
  // DOCTOR CRUD
  // ==================================================

  const handleAddDoctor = async (event) => {
    event.preventDefault()

    if (!canManageDoctors) {
      setDoctorError('Hanya Admin yang dapat menambahkan data dokter.')
      return
    }

    try {
      setSavingDoctor(true)
      setDoctorError('')

      await createDoctor({
        user_id: Number(newDoctor.user_id),
        specialization: newDoctor.specialization.trim(),
        license_number: newDoctor.license_number.trim(),
      })

      await fetchDoctors()
      setNewDoctor(emptyDoctor)
      setShowAddDoctor(false)
    } catch (error) {
      setDoctorError(
        getErrorMessage(error, 'Gagal menambahkan data dokter.')
      )
    } finally {
      setSavingDoctor(false)
    }
  }

  const handleEditDoctor = async (event) => {
    event.preventDefault()

    if (!canManageDoctors || !editingDoctor) return

    try {
      setSavingDoctor(true)
      setDoctorError('')

      await updateDoctor(editingDoctor.id, {
        user_id: Number(editingDoctor.user_id),
        specialization: editingDoctor.specialization.trim(),
        license_number: editingDoctor.license_number.trim(),
      })

      await fetchDoctors()
      setEditingDoctor(null)
    } catch (error) {
      setDoctorError(
        getErrorMessage(error, 'Gagal memperbarui data dokter.')
      )
    } finally {
      setSavingDoctor(false)
    }
  }

  const handleDeleteDoctor = async (doctor) => {
    if (!canManageDoctors) {
      setDoctorError('Hanya Admin yang dapat menghapus data dokter.')
      return
    }

    const confirmed = window.confirm(
      `Apakah kamu yakin ingin menghapus data dokter dengan ID ${doctor.id}?`
    )

    if (!confirmed) return

    try {
      setDoctorError('')
      await deleteDoctor(doctor.id)
      await fetchDoctors()
    } catch (error) {
      setDoctorError(
        getErrorMessage(
          error,
          'Gagal menghapus data dokter. Pastikan dokter tidak memiliki jadwal praktik.'
        )
      )
    }
  }

  // ==================================================
  // INITIAL DATA
  // ==================================================

  useEffect(() => {
    if (canViewPatients) {
      fetchPatients()
    } else {
      setLoadingPatients(false)
    }
  }, [userRole])

  useEffect(() => {
    if (activePage === 'Laporan') {
      fetchReport(reportKind)
    }

    if (activePage === 'Manajemen Dokter' && canViewDoctors) {
      fetchDoctors()
    }
  }, [activePage, userRole])

  // ==================================================
  // ADD PATIENT
  // ==================================================

  const handleAddPatient = async (event) => {
    event.preventDefault()

    if (!canCreatePatients) {
      setPatientError('Kamu tidak memiliki izin menambahkan pasien.')
      return
    }

    if (!isValidPatientPhone(newPatient.phone)) {
      setPatientPhoneError(true)
      return
    }

    try {
      setSavingPatient(true)
      setPatientError('')

      await createPatient(newPatient)

      await fetchPatients()

      setNewPatient(emptyPatient)
      setShowAddPatient(false)

    } catch (error) {
      setPatientError(
        getErrorMessage(error, 'Gagal menambahkan data pasien.')
      )
    } finally {
      setSavingPatient(false)
    }
  }

  // ==================================================
  // EDIT PATIENT
  // ==================================================

  const handleEditPatient = async (event) => {
    event.preventDefault()

    if (!canEditPatients || !editingPatient) return
    if (!isValidPatientPhone(editingPatient.phone)) {
      setPatientPhoneError(true)
      return
    }

    try {
      setSavingPatient(true)
      setPatientError('')

      await updatePatient(editingPatient.id, {
        name: editingPatient.name,
        birth_date: editingPatient.birth_date,
        phone: editingPatient.phone,
        address: editingPatient.address,
      })

      await fetchPatients()

      setEditingPatient(null)

    } catch (error) {
      setPatientError(
        getErrorMessage(error, 'Gagal memperbarui data pasien.')
      )
    } finally {
      setSavingPatient(false)
    }
  }

  // ==================================================
  // DELETE PATIENT
  // ==================================================

  const handleDeletePatient = async (patient) => {

    if (!canDeletePatients) {
      setPatientError('Hanya Admin yang dapat menghapus pasien.')
      return
    }

    const confirmed = window.confirm(
      `Apakah kamu yakin ingin menghapus pasien ${patient.name}?`
    )

    if (!confirmed) return

    try {
      setPatientError('')

      await deletePatient(patient.id)

      await fetchPatients()

    } catch (error) {
      setPatientError(
        getErrorMessage(
          error,
          'Gagal menghapus data pasien.'
        )
      )
    }
  }

  // ==================================================
  // EXPORT REPORT
  // ==================================================

  const handleExportReport = async () => {
    try {
      setExporting(true)
      setPageError('')

      const data = await exportReport(reportKind)

      const url = window.URL.createObjectURL(
        new Blob([data], { type: 'text/csv' })
      )

      const link = document.createElement('a')

      link.href = url
      link.download = `klinikflow-${reportKind}-report.csv`

      document.body.appendChild(link)
      link.click()
      link.remove()

      window.URL.revokeObjectURL(url)

    } catch (error) {
      setPageError(
        getErrorMessage(error, 'Gagal mengekspor laporan.')
      )
    } finally {
      setExporting(false)
    }
  }

  // ==================================================
  // NAVIGATION
  // ==================================================

  const handleNavigation = (page) => {
    setActivePage(page)
    setSidebarOpen(false)

    setShowAddPatient(false)
    setEditingPatient(null)
    setPatientPhoneError(false)
    setSelectedPatientDetail(null)
    setActiveActionPatientId(null)

    setShowAddDoctor(false)
    setEditingDoctor(null)
    setActiveActionDoctorId(null)

    setPatientError('')
    setDoctorError('')
    setPageError('')
  }

  // ==================================================
  // SEARCH PATIENT
  // ==================================================

  // Nomor urut hanya untuk tampilan; ID database tetap dipakai untuk semua aksi.
  const patientNumberById = useMemo(() => new Map(patients.map((patient, index) => [patient.id, formatPatientNumber(index + 1)])), [patients])

  const filteredPatients = useMemo(() => {
    const keyword = searchPatient.toLowerCase().trim()

    if (!keyword) return patients

    return patients.filter((patient) => {
      return (
        String(patient.name || '').toLowerCase().includes(keyword) ||
        String(patient.phone || '').toLowerCase().includes(keyword) ||
        String(patient.address || '').toLowerCase().includes(keyword) ||
        String(patient.id || '').includes(keyword) ||
        (patientNumberById.get(patient.id) || '').toLowerCase().includes(keyword)
      )
    })
  }, [patients, searchPatient, patientNumberById])

  // ==================================================
  // PATIENT FORM
  // ==================================================

  const renderPatientForm = (isEditing = false) => {

    if (isEditing && !canEditPatients) return null
    if (!isEditing && !canCreatePatients) return null

    const patient = isEditing ? editingPatient : newPatient
    const phoneInvalid = patientPhoneError && !isValidPatientPhone(patient.phone)

    const setPatient = isEditing
      ? setEditingPatient
      : setNewPatient

    const submitHandler = isEditing
      ? handleEditPatient
      : handleAddPatient

    return (
      <section className="content-card patient-form-card">

        <div className="card-header">
          <div>
            <h3>
              {isEditing ? 'Edit Data Pasien' : 'Tambah Pasien Baru'}
            </h3>

            <p>
              {isEditing
                ? 'Perbarui informasi pasien.'
                : 'Masukkan informasi pasien yang akan didaftarkan.'}
            </p>
          </div>
        </div>

        <form onSubmit={submitHandler}>

          <div className="form-grid">

            <div className="form-group">
              <label htmlFor="patient-name">Nama Pasien</label>

              <input
                id="patient-name"
                type="text"
                value={patient.name}
                onChange={(event) =>
                  setPatient({
                    ...patient,
                    name: event.target.value,
                  })
                }
                placeholder="Masukkan nama pasien"
                minLength="3"
                maxLength="100"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="patient-birth">Tanggal Lahir</label>

              <input
                id="patient-birth"
                type="date"
                value={patient.birth_date || ''}
                onChange={(event) =>
                  setPatient({
                    ...patient,
                    birth_date: event.target.value,
                  })
                }
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="patient-phone">Nomor Telepon</label>

              <input
                id="patient-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                value={patient.phone}
                onChange={(event) => {
                  setPatientPhoneError(false)
                  setPatient({
                    ...patient,
                    phone: event.target.value,
                  })
                }}
                onInvalid={(event) => {
                  event.preventDefault()
                  setPatientPhoneError(true)
                }}
                placeholder="Contoh: 081234567890"
                pattern="08[0-9]{10,11}"
                minLength={12}
                aria-describedby={phoneInvalid ? 'patient-phone-hint' : undefined}
                aria-invalid={phoneInvalid}
                required
              />
              {phoneInvalid && (
                <small id="patient-phone-hint" className="patient-phone-error" role="alert">
                  {PATIENT_PHONE_ERROR}
                </small>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="patient-address">Alamat</label>

              <input
                id="patient-address"
                type="text"
                value={patient.address}
                onChange={(event) =>
                  setPatient({
                    ...patient,
                    address: event.target.value,
                  })
                }
                placeholder="Masukkan alamat pasien"
                minLength="3"
                maxLength="250"
                required
              />
            </div>

          </div>

          <div className="form-actions">

            <button
              type="submit"
              className="primary-button"
              disabled={savingPatient}
            >
              {savingPatient
                ? 'Menyimpan...'
                : isEditing
                  ? 'Simpan Perubahan'
                  : 'Simpan Pasien'}
            </button>

            <button
              type="button"
              className="cancel-button"
              onClick={() => {
                setShowAddPatient(false)
                setEditingPatient(null)
                setPatientPhoneError(false)
              }}
              disabled={savingPatient}
            >
              Batal
            </button>

          </div>

        </form>
      </section>
    )
  }

  // ==================================================
  // PATIENT TABLE
  // ==================================================

  const renderPatientTable = (limit = null) => {

    const displayedPatients = limit
      ? filteredPatients.slice(0, limit)
      : filteredPatients

    return (
      <section className="content-card">

        <div className="card-header">

          <div>
            <h3>
              {limit ? 'Pasien Terbaru' : 'Daftar Pasien'}
            </h3>

            <p>
              Data pasien yang tersimpan di database klinik.
            </p>
          </div>

          <div className="form-actions">

            <button
              className="cancel-button"
              type="button"
              onClick={fetchPatients}
              disabled={loadingPatients}
            >
              <RefreshCw size={16} />
              Refresh
            </button>

            {!limit && canCreatePatients && (
              <button
                className="primary-button"
                type="button"
                onClick={() => {
                  setEditingPatient(null)
                  setPatientPhoneError(false)
                  setShowAddPatient(true)
                }}
              >
                <Plus size={18} />
                Tambah Pasien
              </button>
            )}

          </div>

        </div>

        {patientError && (
          <p className="error-message">{patientError}</p>
        )}

        {!limit && (
          <div className="patient-search">
            <Search size={18} />

            <input
              type="search"
              placeholder="Cari nama, nomor telepon, atau alamat..."
              value={searchPatient}
              onChange={(event) => setSearchPatient(event.target.value)}
            />
          </div>
        )}

        <div className="table-wrapper">

          <table>

            <thead>
              <tr>
                <th title="Nomor urut daftar, bukan ID permanen database">NO. URUT PASIEN</th>
                <th>NAMA PASIEN</th>
                <th>TANGGAL LAHIR</th>
                <th>TELEPON</th>
                <th>ALAMAT</th>
                <th>AKSI</th>
              </tr>
            </thead>

            <tbody>

              {loadingPatients ? (
                <tr>
                  <td colSpan="6">Memuat data pasien...</td>
                </tr>
              ) : displayedPatients.length === 0 ? (
                <tr>
                  <td colSpan="6">
                    {searchPatient
                      ? 'Tidak ditemukan pasien yang sesuai.'
                      : 'Belum ada data pasien.'}
                  </td>
                </tr>
              ) : (

                displayedPatients.map((patient) => (

                  <tr key={patient.id}>

                    <td className="patient-id" title={`ID permanen database: ${patient.id}`}>
                      {patientNumberById.get(patient.id)}
                    </td>

                    <td>
                      <div className="patient-name">
                        <div className="patient-avatar">
                          {patient.name?.charAt(0)?.toUpperCase()}
                        </div>

                        <strong>{patient.name}</strong>
                      </div>
                    </td>

                    <td>{formatDate(patient.birth_date)}</td>
                    <td>{patient.phone || '-'}</td>
                    <td>{patient.address || '-'}</td>

                    <td>

                      {canViewPatients ? (

                        <div className="patient-action-wrapper">

                          <button
                            className="action-button"
                            type="button"
                            aria-label={`Aksi ${patient.name}`}
                            onClick={() =>
                              setActiveActionPatientId(
                                activeActionPatientId === patient.id
                                  ? null
                                  : patient.id
                              )
                            }
                          >
                            <MoreHorizontal size={20} />
                          </button>

                          {activeActionPatientId === patient.id && (

                            <div className="patient-action-menu">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedPatientDetail({
                                    id: patient.id,
                                    number: patientNumberById.get(patient.id),
                                  })
                                  setActiveActionPatientId(null)
                                }}
                              >
                                Lihat Detail
                              </button>

                              {canEditPatients && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPatientPhoneError(false)
                                    setEditingPatient({
                                      ...patient,
                                      birth_date:
                                        patient.birth_date?.slice(0, 10),
                                    })

                                    setShowAddPatient(false)
                                    setActiveActionPatientId(null)
                                  }}
                                >
                                  Edit Pasien
                                </button>
                              )}

                              {canDeletePatients && (
                                <button
                                  type="button"
                                  className="delete-action"
                                  onClick={() => {
                                    setActiveActionPatientId(null)
                                    handleDeletePatient(patient)
                                  }}
                                >
                                  Hapus Pasien
                                </button>
                              )}

                            </div>
                          )}

                        </div>

                      ) : (
                        <span className="read-only-label">Lihat saja</span>
                      )}

                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

        <div className="table-footer">
          Menampilkan {displayedPatients.length} dari {filteredPatients.length} pasien

          {limit && patients.length > limit && (
            <button
              type="button"
              onClick={() => handleNavigation('Data Pasien')}
            >
              Lihat Semua Pasien →
            </button>
          )}
        </div>

      </section>
    )
  }

  // ==================================================
  // DOCTOR FORM
  // ==================================================

  const renderDoctorForm = (isEditing = false) => {
    if (!canManageDoctors) return null

    const doctor = isEditing ? editingDoctor : newDoctor
    const setDoctor = isEditing ? setEditingDoctor : setNewDoctor
    const submitHandler = isEditing ? handleEditDoctor : handleAddDoctor

    return (
      <section className="content-card patient-form-card">
        <div className="card-header">
          <div>
            <h3>{isEditing ? 'Edit Data Dokter' : 'Tambah Dokter Baru'}</h3>
            <p>
              {isEditing
                ? 'Perbarui informasi dokter.'
                : 'Masukkan ID akun pengguna yang memiliki role dokter.'}
            </p>
          </div>
        </div>

        <form onSubmit={submitHandler}>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor={isEditing ? 'edit-doctor-user' : 'doctor-user'}>
                User ID
              </label>
              <input
                id={isEditing ? 'edit-doctor-user' : 'doctor-user'}
                type="number"
                min="1"
                value={doctor.user_id ?? ''}
                onChange={(event) =>
                  setDoctor({ ...doctor, user_id: event.target.value })
                }
                placeholder="Masukkan ID akun pengguna dokter"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor={isEditing ? 'edit-doctor-specialization' : 'doctor-specialization'}>
                Spesialisasi
              </label>
              <input
                id={isEditing ? 'edit-doctor-specialization' : 'doctor-specialization'}
                type="text"
                minLength="3"
                maxLength="100"
                value={doctor.specialization || ''}
                onChange={(event) =>
                  setDoctor({ ...doctor, specialization: event.target.value })
                }
                placeholder="Contoh: Dokter Umum"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor={isEditing ? 'edit-doctor-license' : 'doctor-license'}>
                Nomor SIP
              </label>
              <input
                id={isEditing ? 'edit-doctor-license' : 'doctor-license'}
                type="text"
                minLength="3"
                maxLength="50"
                value={doctor.license_number || ''}
                onChange={(event) =>
                  setDoctor({ ...doctor, license_number: event.target.value })
                }
                placeholder="Masukkan nomor izin praktik"
                required
              />
            </div>
          </div>

          <div className="form-actions">
            <button
              type="submit"
              className="primary-button"
              disabled={savingDoctor}
            >
              {savingDoctor
                ? 'Menyimpan...'
                : isEditing
                  ? 'Simpan Perubahan'
                  : 'Simpan Dokter'}
            </button>

            <button
              type="button"
              className="cancel-button"
              onClick={() => {
                setShowAddDoctor(false)
                setEditingDoctor(null)
              }}
              disabled={savingDoctor}
            >
              Batal
            </button>
          </div>
        </form>
      </section>
    )
  }

  // ==================================================
  // DOCTOR TABLE
  // ==================================================

  const renderDoctorTable = () => (
    <section className="content-card">
      <div className="card-header">
        <div>
          <h3>Daftar Dokter</h3>
          <p>Data dokter yang tersimpan di database KlinikFlow.</p>
        </div>

        <div className="form-actions">
          <button
            className="cancel-button"
            type="button"
            onClick={fetchDoctors}
            disabled={loadingDoctors}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          {canManageDoctors && (
            <button
              className="primary-button"
              type="button"
              onClick={() => {
                setEditingDoctor(null)
                setNewDoctor(emptyDoctor)
                setShowAddDoctor(true)
              }}
            >
              <Plus size={18} />
              Tambah Dokter
            </button>
          )}
        </div>
      </div>

      {doctorError && (
        <p className="error-message">{doctorError}</p>
      )}

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>ID DOKTER</th>
              <th>USER ID</th>
              <th>SPESIALISASI</th>
              <th>NOMOR SIP</th>
              <th>AKSI</th>
            </tr>
          </thead>

          <tbody>
            {loadingDoctors ? (
              <tr>
                <td colSpan="5">Memuat data dokter...</td>
              </tr>
            ) : doctors.length === 0 ? (
              <tr>
                <td colSpan="5">Belum ada data dokter.</td>
              </tr>
            ) : (
              doctors.map((doctor) => (
                <tr key={doctor.id}>
                  <td className="patient-id">
                    DR-{String(doctor.id).padStart(3, '0')}
                  </td>
                  <td>{doctor.user_id}</td>
                  <td>{doctor.specialization || '-'}</td>
                  <td>{doctor.license_number || '-'}</td>
                  <td>
                    {canManageDoctors ? (
                      <div className="patient-action-wrapper">
                        <button
                          className="action-button"
                          type="button"
                          aria-label={`Aksi dokter ${doctor.id}`}
                          onClick={() =>
                            setActiveActionDoctorId(
                              activeActionDoctorId === doctor.id
                                ? null
                                : doctor.id
                            )
                          }
                        >
                          <MoreHorizontal size={20} />
                        </button>

                        {activeActionDoctorId === doctor.id && (
                          <div className="patient-action-menu">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDoctor({
                                  ...doctor,
                                  user_id: String(doctor.user_id),
                                })
                                setShowAddDoctor(false)
                                setActiveActionDoctorId(null)
                              }}
                            >
                              Edit Dokter
                            </button>

                            <button
                              type="button"
                              className="delete-action"
                              onClick={() => {
                                setActiveActionDoctorId(null)
                                handleDeleteDoctor(doctor)
                              }}
                            >
                              Hapus Dokter
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="read-only-label">Lihat saja</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="table-footer">
        Menampilkan {doctors.length} dokter
      </div>
    </section>
  )

  // ==================================================
  // DOCTOR PAGE
  // ==================================================

  const renderDoctorsPage = () => {
    if (!canViewDoctors) {
      return (
        <ModulePlaceholder
          title="Akses Ditolak"
          description="Role akun ini tidak memiliki izin melihat data dokter."
          icon={LockKeyhole}
        />
      )
    }

    return (
      <>
        <section className="welcome-section">
          <div>
            <span className="welcome-label">DOCTOR MANAGEMENT</span>
            <h2>Manajemen Dokter</h2>
            <p>Kelola data akun dokter, spesialisasi, dan nomor izin praktik.</p>
          </div>
        </section>

        {showAddDoctor && renderDoctorForm(false)}
        {editingDoctor && renderDoctorForm(true)}
        {renderDoctorTable()}
      </>
    )
  }

  // ==================================================
  // DASHBOARD PAGE
  // ==================================================

  const renderDashboard = () => (
    <>

      <section className="welcome-section">

        <div>
          <span className="welcome-label">OVERVIEW</span>
          <h2>Ringkasan Klinik</h2>

          <p>
            Selamat datang, {displayName}. Pantau informasi KlinikFlow.
          </p>
        </div>

        <div className="date-button">
          <CalendarDays size={17} />
          {new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Asia/Makassar' }).format(dashboardStats.data ? new Date(dashboardStats.data.clinic_date + 'T00:00:00+08:00') : new Date())}
        </div>

      </section>

      {dashboardStats.error && (
        <div className="error-message" role="status">
          Statistik dashboard gagal dimuat. {dashboardStats.error}{' '}
          <button type="button" className="cancel-button" onClick={dashboardStats.refresh} disabled={dashboardStats.loading}>Coba lagi</button>
        </div>
      )}

      <section className="stats-grid">

        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-icon blue">
              <Users size={22} />
            </div>
          </div>

          <p>Total Pasien</p>

          <h3>{dashboardStats.value('total_patients')}</h3>

          <span className="stat-description">
            Berdasarkan data pasien backend
          </span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-icon green">
              <Stethoscope size={22} />
            </div>
          </div>

          <p>Total Dokter</p>
          <h3>{dashboardStats.value('total_doctors')}</h3>

          <span className="stat-description">
            Dokter terdaftar dalam database
          </span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-icon orange">
              <CalendarDays size={22} />
            </div>
          </div>

          <p>Kunjungan Hari Ini</p>
          <h3>{dashboardStats.value('visits_today')}</h3>

          <span className="stat-description">
            Pemeriksaan tercatat hari ini (WITA)
          </span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-icon purple">
              <ListOrdered size={22} />
            </div>
          </div>

          <p>Antrean Aktif</p>
          <h3>{dashboardStats.value('active_queues')}</h3>

          <span className="stat-description">
            Antrean menunggu atau dipanggil
          </span>
        </div>

      </section>

      {canViewPatients && renderPatientTable(5)}

    </>
  )

  // ==================================================
  // PATIENT PAGE
  // ==================================================

  const renderPatientsPage = () => {

    if (!canViewPatients) {
      return (
        <ModulePlaceholder
          title="Akses Ditolak"
          description="Role akun ini tidak memiliki izin melihat data pasien."
          icon={LockKeyhole}
        />
      )
    }

    return (
      <>

        <section className="welcome-section">
          <div>
            <span className="welcome-label">PATIENT MANAGEMENT</span>
            <h2>Manajemen Pasien</h2>

            <p>
              Kelola informasi pasien yang tersimpan di database.
            </p>
          </div>
        </section>

        {showAddPatient && renderPatientForm(false)}

        {editingPatient && renderPatientForm(true)}

        {renderPatientTable()}

      </>
    )
  }

  // ==================================================
  // AUDIT LOG PAGE
  // ==================================================

  // REPORT PAGE
  // ==================================================

  const renderReportPage = () => (
    <>

      <section className="welcome-section">
        <div>
          <span className="welcome-label">ANALYTICS</span>
          <h2>Laporan Klinik</h2>

          <p>
            Statistik dan ringkasan aktivitas sistem.
          </p>
        </div>
      </section>

      <section className="content-card">

        <div className="card-header">
          <div>
            <h3>Filter Laporan</h3>
            <p>Pilih jenis laporan yang ingin ditampilkan.</p>
          </div>
        </div>

        {pageError && (
          <p className="error-message">{pageError}</p>
        )}

        <div className="form-group">
          <label htmlFor="report-kind">Jenis Laporan</label>

          <select
            id="report-kind"
            value={reportKind}
            onChange={(event) => {
              setReportKind(event.target.value)
              fetchReport(event.target.value)
            }}
          >
            <option value="status">Status</option>
            <option value="success">Success</option>
            <option value="errors">Errors</option>
          </select>
        </div>

        <div className="form-actions">

          <button
            className="primary-button"
            type="button"
            onClick={() => fetchReport(reportKind)}
            disabled={loadingReport}
          >
            <RefreshCw size={16} />
            {loadingReport ? 'Memuat...' : 'Tampilkan Laporan'}
          </button>

          <button
            className="cancel-button"
            type="button"
            onClick={handleExportReport}
            disabled={exporting}
          >
            <Download size={16} />
            {exporting ? 'Mengekspor...' : 'Ekspor CSV'}
          </button>

        </div>

      </section>

      <section className="content-card report-result">

        <div className="card-header">
          <div>
            <h3>Hasil Laporan</h3>
            <p>Respons laporan yang dikirim backend.</p>
          </div>
        </div>

        {loadingReport ? (
          <p>Memuat laporan...</p>
        ) : report ? (
          <pre className="report-json">
            {JSON.stringify(report, null, 2)}
          </pre>
        ) : (
          <p>Belum ada laporan yang dimuat.</p>
        )}

      </section>

    </>
  )

  // ==================================================
  // SETTINGS PAGE
  // ==================================================

  const renderSettingsPage = () => (
    <>

      <section className="welcome-section">
        <div>
          <span className="welcome-label">ACCOUNT</span>
          <h2>Pengaturan Akun</h2>
          <p>Informasi pengguna yang sedang login.</p>
        </div>
      </section>

      <section className="content-card">

        <div className="card-header">
          <div>
            <h3>Profil Pengguna</h3>
            <p>Data profil dari endpoint /auth/me.</p>
          </div>
        </div>

        <div className="form-grid">

          <div className="form-group">
            <label>Nama Lengkap</label>
            <input value={displayName} readOnly />
          </div>

          <div className="form-group">
            <label>Email</label>
            <input value={user?.email || '-'} readOnly />
          </div>

          <div className="form-group">
            <label>Role</label>
            <input value={displayRole} readOnly />
          </div>

          <div className="form-group">
            <label>Status Akun</label>
            <input
              value={
                user?.is_active === true
                  ? 'Aktif'
                  : user?.is_active === false
                    ? 'Tidak aktif'
                    : 'Tidak diketahui'
              }
              readOnly
            />
          </div>

        </div>

        <div className="form-actions">
          <button
            className="cancel-button"
            type="button"
            onClick={onLogout}
          >
            <LogOut size={17} />
            Keluar dari Akun
          </button>
        </div>

      </section>

    </>
  )

  // ==================================================
  // PAGE ROUTER
  // ==================================================

  const renderPageContent = () => {

    switch (activePage) {

      case 'Dashboard':
        return renderDashboard()

      case 'Data Pasien':
        return renderPatientsPage()

      case 'Audit Log':
        return <AuditLogPage user={user} />

      case 'Laporan':
        return renderReportPage()

      case 'Pengaturan':
        return renderSettingsPage()

      case 'Manajemen Dokter':
        return renderDoctorsPage()

      case 'Jadwal Praktik':
      case 'Pendaftaran':
      case 'Antrean Digital':
      case 'Monitoring Real-Time':
      case 'Riwayat Kunjungan':
        return <OperationalModules page={activePage} user={user} />

      case 'AI Evaluator':
        return <AIEvaluator user={user} />

      case 'CSR & SSR':
        return <RenderingComparison />

      default:
        return renderDashboard()
    }
  }

  // ==================================================
  // MAIN LAYOUT
  // ==================================================

  return (

    <div className="app-container">

      {/* MOBILE OVERLAY */}

      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Tutup menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}

      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>

        <div className="brand">

          <div className="brand-icon">
            <HeartPulse size={25} />
          </div>

          <div>
            <h2>KlinikFlow</h2>
            <span>Clinic Management</span>
          </div>

          <button
            className="sidebar-close"
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup sidebar"
          >
            <X size={20} />
          </button>

        </div>

        {navigationGroups.map((group) => (

          <div className="navigation-group" key={group.title}>

            <div className="menu-label">
              {group.title}
            </div>

            <nav className="sidebar-nav">

              {group.items.map((item) => {

                const Icon = item.icon

                return (
                  <button
                    key={item.label}
                    type="button"
                    className={`nav-item ${
                      activePage === item.label ? 'active' : ''
                    }`}
                    onClick={() => handleNavigation(item.label)}
                  >

                    <Icon size={19} />

                    <span>{item.label}</span>

                    {item.status === 'planned' && (
                      <span className="nav-planned-dot" title="Belum terintegrasi" />
                    )}

                    {activePage === item.label && (
                      <ChevronRight size={15} className="nav-chevron" />
                    )}

                  </button>
                )

              })}

            </nav>

          </div>

        ))}

        <div className="menu-label settings-label">
          PREFERENSI
        </div>

        <button
          type="button"
          className={`nav-item ${
            activePage === 'Pengaturan' ? 'active' : ''
          }`}
          onClick={() => handleNavigation('Pengaturan')}
        >
          <Settings size={19} />
          <span>Pengaturan</span>
        </button>

        {/* SIDEBAR PROFILE */}

        <div className="sidebar-bottom">

          <div className="profile-card">

            <div className="avatar">
              {getInitials(displayName)}
            </div>

            <div className="profile-info">
              <strong>{displayName}</strong>
              <span>{displayRole}</span>
            </div>

            <UserCog size={19} />

          </div>

          <button
            className="logout-button"
            type="button"
            onClick={onLogout}
          >
            <LogOut size={18} />
            Keluar
          </button>

        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="main-content">

        {/* TOPBAR */}

        <header className="topbar">

          <div className="page-heading">

            <button
              className="mobile-menu"
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu"
            >
              <Menu size={22} />
            </button>

            <div>
              <h1>{activePage}</h1>
              <p>Clinic Management System</p>
            </div>

          </div>

          <div className="topbar-actions">

            <button
              className="search-button"
              type="button"
              onClick={() => handleNavigation('Data Pasien')}
              title="Cari pasien"
            >
              <Search size={19} />
            </button>

            <button
              className="notification-button"
              type="button"
              onClick={() => handleNavigation('Audit Log')}
              title="Lihat audit log"
            >
              <Bell size={20} />
            </button>

            <div className="topbar-profile">

              <div className="avatar">
                {getInitials(displayName)}
              </div>

              <div>
                <strong>{displayName}</strong>
                <span>{displayRole}</span>
              </div>

            </div>

          </div>

        </header>

        {/* PAGE CONTENT */}

        <div className="dashboard-content">
          {renderPageContent()}
        </div>

        {/* FOOTER */}

        <footer className="dashboard-footer">
          <span>© 2026 KlinikFlow. All rights reserved.</span>
          <span>Clinic Management System</span>
        </footer>

      </main>
      {canViewPatients && selectedPatientDetail && (
        <PatientDetail
          key={selectedPatientDetail.id}
          patientId={selectedPatientDetail.id}
          displayNumber={patientNumberById.get(selectedPatientDetail.id) || selectedPatientDetail.number}
          onClose={() => setSelectedPatientDetail(null)}
        />
      )}
    </div>

  )
}

// ==================================================
// APPLICATION AUTHENTICATION
// ==================================================

function App() {

  const [user, setUser] = useState(null)
  const [checkingAuth, setCheckingAuth] = useState(true)
  const [authError, setAuthError] = useState('')

  // -----------------------------------------------
  // LOAD CURRENT USER
  // -----------------------------------------------

  const loadUser = async () => {
    const profile = await getCurrentUser()
    setUser(profile)
    setAuthError('')
    return profile
  }

  // -----------------------------------------------
  // CHECK EXISTING TOKEN
  // -----------------------------------------------

  useEffect(() => {

    let mounted = true

    const checkAuthentication = async () => {

      const token = localStorage.getItem('access_token')

      if (!token) {
        if (mounted) setCheckingAuth(false)
        return
      }

      try {
        const profile = await getCurrentUser()

        if (mounted) {
          setUser(profile)
        }

      } catch {
        logoutUser()

        if (mounted) {
          setUser(null)
          setAuthError('Sesi login berakhir. Silakan login kembali.')
        }

      } finally {
        if (mounted) {
          setCheckingAuth(false)
        }
      }

    }

    checkAuthentication()

    return () => {
      mounted = false
    }

  }, [])

  // -----------------------------------------------
  // LOGIN SUCCESS
  // -----------------------------------------------

  const handleLogin = async () => {
    try {
      setAuthError('')
      await loadUser()
    } catch (error) {
      logoutUser()

      setAuthError(
        getErrorMessage(error, 'Gagal mengambil profil pengguna.')
      )

      throw error
    }
  }

  // -----------------------------------------------
  // LOGOUT
  // -----------------------------------------------

  const handleLogout = () => {
    logoutUser()
    setUser(null)
    setAuthError('')
  }

  // -----------------------------------------------
  // LOADING
  // -----------------------------------------------

  if (checkingAuth) {
    return (
      <div className="auth-loading">
        <HeartPulse size={34} />
        <p>Memeriksa sesi login KlinikFlow...</p>
      </div>
    )
  }

  // -----------------------------------------------
  // LOGIN PAGE
  // -----------------------------------------------

  if (!user) {
    return (
      <>
        {authError && (
          <div className="auth-error-message">
            <AlertCircle size={17} />
            {authError}
          </div>
        )}

        <Login onLogin={handleLogin} />
      </>
    )
  }

  // -----------------------------------------------
  // APPLICATION
  // -----------------------------------------------

  return (
    <Dashboard
      user={user}
      onLogout={handleLogout}
    />
  )
}

export default App