import { useEffect, useState } from 'react'
import Login from './Login'
import { getCurrentUser, logoutUser, getPatients, createPatient, updatePatient, deletePatient} from './services/api'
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
  TrendingUp,
  Plus,
  MoreHorizontal,
  HeartPulse,
  Menu
} from 'lucide-react'

import './App.css'

const navigation = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Data Pasien', icon: Users },
  { label: 'Audit Log', icon: ClipboardList },
  { label: 'Laporan', icon: FileText },
]


function Dashboard({ onLogout }) {
  const [patients, setPatients] = useState([])
  const [loadingPatients, setLoadingPatients] = useState(true)
  const [patientError, setPatientError] = useState('')

  const [showAddPatient, setShowAddPatient] = useState(false)
  const [savingPatient, setSavingPatient] = useState(false)
  const [editingPatient, setEditingPatient] = useState(null)
  const [activeActionPatientId, setActiveActionPatientId] = useState(null)
  const [newPatient, setNewPatient] = useState({
    name: '',
    birth_date: '',
    phone: '',
    address: ''
  })
  

  useEffect(() => {
    const fetchPatients = async () => {
      try {
        const data = await getPatients()
        setPatients(data)
      } catch (error) {
        setPatientError(
          error.response?.data?.detail || 'Gagal mengambil data pasien.'
        )
      } finally {
        setLoadingPatients(false)
      }
    }

    fetchPatients()
  }, [])

  const handleAddPatient = async (e) => {
    e.preventDefault()

    try {
      setSavingPatient(true)
      setPatientError('')

      await createPatient(newPatient)

      const updatedPatients = await getPatients()
      setPatients(updatedPatients)

      setNewPatient({
        name: '',
        birth_date: '',
        phone: '',
        address: ''
      })

      setShowAddPatient(false)
    } catch (error) {
      setPatientError(
        error.response?.data?.detail || 'Gagal menambahkan data pasien.'
      )
    } finally {
      setSavingPatient(false)
    }
  }

  const handleEditPatient = async (e) => {
    e.preventDefault()

    try {
      setSavingPatient(true)
      setPatientError('')

      await updatePatient(editingPatient.id, {
        name: editingPatient.name,
        birth_date: editingPatient.birth_date,
        phone: editingPatient.phone,
        address: editingPatient.address
      })

      const updatedPatients = await getPatients()
      setPatients(updatedPatients)

      setEditingPatient(null)
    } catch (error) {
      setPatientError(
        error.response?.data?.detail || 'Gagal memperbarui data pasien.'
      )
    } finally {
      setSavingPatient(false)
    }
  }

  const handleDeletePatient = async (patient) => {
    const confirmed = window.confirm(
      `Apakah kamu yakin ingin menghapus data pasien ${patient.name}?`
    )

    if (!confirmed) return

    try {
      setPatientError('')

      await deletePatient(patient.id)

      const updatedPatients = await getPatients()
      setPatients(updatedPatients)
    } catch (error) {
      if (error.response?.status === 403) {
        setPatientError(
          'Kamu tidak memiliki izin untuk menghapus data pasien. Hanya admin yang dapat melakukan penghapusan.'
        )
      } else {
        setPatientError(
          error.response?.data?.detail || 'Gagal menghapus data pasien.'
        )
      }
    }
  }

  return (
    <div className="app-container">

      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <HeartPulse size={25} />
          </div>
          <div>
            <h2>KlinikFlow</h2>
            <span>Clinic Management</span>
          </div>
        </div>

        <div className="menu-label">MENU UTAMA</div>

        <nav className="sidebar-nav">
          {navigation.map((item, index) => {
            const Icon = item.icon

            return (
              <button
                key={item.label}
                className={`nav-item ${index === 0 ? 'active' : ''}`}
                type="button"
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="menu-label settings-label">PREFERENSI</div>

        <button className="nav-item" type="button">
          <Settings size={19} />
          <span>Pengaturan</span>
        </button>

        <div className="sidebar-bottom">
          <div className="profile-card">
            <div className="avatar">AD</div>
            <div className="profile-info">
              <strong>Admin Klinik</strong>
              <span>Administrator</span>
            </div>
            <MoreHorizontal size={20} />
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

        {/* HEADER */}
        <header className="topbar">
          <div className="page-heading">
            <button className="mobile-menu" type="button">
              <Menu size={22} />
            </button>
            <div>
              <h1>Dashboard</h1>
              <p>Selamat datang kembali di KlinikFlow!</p>
            </div>
          </div>

          <div className="topbar-actions">
            <button className="search-button" type="button">
              <Search size={19} />
            </button>

            <button className="notification-button" type="button">
              <Bell size={20} />
              <span></span>
            </button>

            <div className="topbar-profile">
              <div className="avatar">AD</div>
              <div>
                <strong>Admin Klinik</strong>
                <span>Administrator</span>
              </div>
            </div>
          </div>
        </header>

        <div className="dashboard-content">

          {/* WELCOME */}
          <section className="welcome-section">
            <div>
              <span className="welcome-label">OVERVIEW</span>
              <h2>Ringkasan Klinik</h2>
              <p>Pantau aktivitas dan informasi klinik hari ini.</p>
            </div>

            <button className="date-button" type="button">
              <CalendarDays size={17} />
              24 Desember 2026
            </button>
          </section>

          {/* STATISTICS */}
          <section className="stats-grid">

            <div className="stat-card">
              <div className="stat-top">
                <div className="stat-icon blue">
                  <Users size={22} />
                </div>
                <span className="stat-trend">
                  <TrendingUp size={14} /> 12%
                </span>
              </div>
              <p>Total Pasien</p>
              <h3>1.248</h3>
              <span className="stat-description">
                Dibandingkan bulan lalu
              </span>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <div className="stat-icon green">
                  <UserRound size={22} />
                </div>
                <span className="stat-trend">
                  <TrendingUp size={14} /> 8%
                </span>
              </div>
              <p>Pasien Hari Ini</p>
              <h3>32</h3>
              <span className="stat-description">
                Kunjungan hari ini
              </span>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <div className="stat-icon orange">
                  <Activity size={22} />
                </div>
                <span className="stat-neutral">Aktif</span>
              </div>
              <p>Menunggu Pemeriksaan</p>
              <h3>8</h3>
              <span className="stat-description">
                Pasien dalam antrean
              </span>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <div className="stat-icon purple">
                  <ClipboardList size={22} />
                </div>
                <span className="stat-trend">
                  <TrendingUp size={14} /> 5%
                </span>
              </div>
              <p>Total Aktivitas</p>
              <h3>156</h3>
              <span className="stat-description">
                Aktivitas tercatat
              </span>
            </div>

          </section>
          
          {showAddPatient && (
            <div className="add-patient-form">
              <div className="card-header">
                <div>
                  <h3>Tambah Pasien Baru</h3>
                  <p>Masukkan informasi pasien yang akan didaftarkan.</p>
                </div>
              </div>

              <form onSubmit={handleAddPatient}>
                <div className="form-grid">

                  <div className="form-group">
                    <label>Nama Pasien</label>
                    <input
                      type="text"
                      value={newPatient.name}
                      onChange={(e) =>
                        setNewPatient({
                          ...newPatient,
                          name: e.target.value
                        })
                      }
                      placeholder="Masukkan nama pasien"
                      minLength="3"
                      maxLength="100"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Tanggal Lahir</label>
                    <input
                      type="date"
                      value={newPatient.birth_date}
                      onChange={(e) =>
                        setNewPatient({
                          ...newPatient,
                          birth_date: e.target.value
                        })
                      }
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Nomor Telepon</label>
                    <input
                      type="tel"
                      value={newPatient.phone}
                      onChange={(e) =>
                        setNewPatient({
                          ...newPatient,
                          phone: e.target.value
                        })
                      }
                      placeholder="Contoh: 081234567890"
                      pattern="\+?[0-9]{8,15}"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Alamat</label>
                    <input
                      type="text"
                      value={newPatient.address}
                      onChange={(e) =>
                        setNewPatient({
                          ...newPatient,
                          address: e.target.value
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
                    {savingPatient ? 'Menyimpan...' : 'Simpan Pasien'}
                  </button>

                  <button
                    type="button"
                    className="cancel-button"
                    onClick={() => setShowAddPatient(false)}
                    disabled={savingPatient}
                  >
                    Batal
                  </button>
                </div>
              </form>
            </div>
          )}

          {editingPatient && (
            <section className="edit-patient-form">
              <div className="card-header">
                <div>
                  <h3>Edit Data Pasien</h3>
                  <p>Perbarui informasi pasien yang terdaftar.</p>
                </div>
              </div>

              <form onSubmit={handleEditPatient}>
                <div className="form-grid">
                  <div className="form-group">
                    <label htmlFor="edit-name">Nama Pasien</label>
                    <input
                      id="edit-name"
                      type="text"
                      value={editingPatient.name}
                      onChange={(e) =>
                        setEditingPatient({
                          ...editingPatient,
                          name: e.target.value
                        })
                      }
                      minLength="3"
                      maxLength="100"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="edit-birth-date">Tanggal Lahir</label>
                    <input
                      id="edit-birth-date"
                      type="date"
                      value={editingPatient.birth_date}
                      onChange={(e) =>
                        setEditingPatient({
                          ...editingPatient,
                          birth_date: e.target.value
                        })
                      }
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="edit-phone">Nomor Telepon</label>
                    <input
                      id="edit-phone"
                      type="tel"
                      value={editingPatient.phone}
                      onChange={(e) =>
                        setEditingPatient({
                          ...editingPatient,
                          phone: e.target.value
                        })
                      }
                      pattern="\+?[0-9]{8,15}"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="edit-address">Alamat</label>
                    <input
                      id="edit-address"
                      type="text"
                      value={editingPatient.address}
                      onChange={(e) =>
                        setEditingPatient({
                          ...editingPatient,
                          address: e.target.value
                        })
                      }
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
                    {savingPatient ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>

                  <button
                    type="button"
                    className="cancel-button"
                    onClick={() => setEditingPatient(null)}
                    disabled={savingPatient}
                  >
                    Batal
                  </button>
                </div>
              </form>
            </section>
          )}


          {/* PATIENT TABLE */}
          <section className="content-card">

            <div className="card-header">
              <div>
                <h3>Pasien Terbaru</h3>
                <p>Daftar pasien yang terdaftar di klinik.</p>
              </div>

              <button
                className="primary-button"
                type="button"
                onClick={() => setShowAddPatient(true)}
              >
                <Plus size={18} />
                Tambah Pasien
              </button>
            </div>

            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>ID PASIEN</th>
                    <th>NAMA PASIEN</th>
                    <th>JENIS KELAMIN</th>
                    <th>TANGGAL</th>
                    <th>STATUS</th>
                    <th>AKSI</th>
                  </tr>
                </thead>

                <tbody>
                  {loadingPatients ? (
                    <tr>
                      <td colSpan="6">Memuat data pasien...</td>
                    </tr>
                  ) : patientError ? (
                    <tr>
                      <td colSpan="6">{patientError}</td>
                    </tr>
                  ) : patients.length === 0 ? (
                    <tr>
                      <td colSpan="6">Belum ada data pasien.</td>
                    </tr>
                  ) : (
                    patients.map((patient) => (
                      <tr key={patient.id}>
                        <td className="patient-id">
                          PT-{String(patient.id).padStart(3, '0')}
                        </td>

                        <td>
                          <div className="patient-name">
                            <div className="patient-avatar">
                              {patient.name.charAt(0)}
                            </div>
                            <strong>{patient.name}</strong>
                          </div>
                        </td>

                        <td>-</td>
                        <td>{patient.birth_date}</td>
                        <td>-</td>

                        <td>
                          <div style={{ position: 'relative' }}>
                            <button
                              className="action-button"
                              type="button"
                              aria-label={`Aksi ${patient.name}`}
                              onClick={() =>
                                setActiveActionPatientId(
                                  activeActionPatientId === patient.id ? null : patient.id
                                )
                              }
                            >
                              <MoreHorizontal size={20} />
                            </button>

                            {activeActionPatientId === patient.id && (
                              <div
                                style={{
                                  position: 'absolute',
                                  right: 0,
                                  top: '100%',
                                  background: 'white',
                                  border: '1px solid #e5e7eb',
                                  borderRadius: '8px',
                                  padding: '6px',
                                  minWidth: '130px',
                                  zIndex: 10,
                                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                                }}
                              >
                                <button
                                  type="button"
                                  style={{
                                    display: 'block',
                                    width: '100%',
                                    padding: '8px',
                                    border: 'none',
                                    background: 'transparent',
                                    textAlign: 'left',
                                    cursor: 'pointer'
                                  }}
                                  onClick={() => {
                                    setEditingPatient({ ...patient })
                                    setShowAddPatient(false)
                                    setActiveActionPatientId(null)
                                  }}
                                >
                                  Edit Pasien
                                </button>

                                <button
                                  type="button"
                                  style={{
                                    display: 'block',
                                    width: '100%',
                                    padding: '8px',
                                    border: 'none',
                                    background: 'transparent',
                                    color: '#dc2626',
                                    textAlign: 'left',
                                    cursor: 'pointer'
                                  }}
                                  onClick={() => {
                                    setActiveActionPatientId(null)
                                    handleDeletePatient(patient)
                                  }}
                                >
                                  Hapus Pasien
                                </button>
                              </div>
                            )}
                          </div>   
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="table-footer">
              Menampilkan 4 pasien terbaru
              <button type="button">Lihat Semua Pasien →</button>
            </div>

          </section>

          {/* FOOTER */}
          <footer className="dashboard-footer">
            <span>© 2026 KlinikFlow. All rights reserved.</span>
            <span>Clinic Management System</span>
          </footer>

        </div>
      </main>
    </div>
  )
}

function App() {
  const [user, setUser] = useState(null)
  const [checkingAuth, setCheckingAuth] = useState(true)

  const loadUser = async () => {
    try {
      const profile = await getCurrentUser()
      setUser(profile)
    } catch (error) {
      logoutUser()
      setUser(null)
      throw error
    }
  }

  useEffect(() => {
    const checkLogin = async () => {
      const token = localStorage.getItem('access_token')

      if (token) {
        try {
          await loadUser()
        } catch {
          // Token tidak valid, pengguna diminta login kembali
        }
      }

      setCheckingAuth(false)
    }

    checkLogin()
  }, [])

  if (checkingAuth) {
    return <div style={{ padding: 30 }}>Memeriksa sesi login...</div>
  }

  if (!user) {
    return <Login onLogin={loadUser} />
  }

  return (
    <Dashboard
      onLogout={() => {
        logoutUser()
        setUser(null)
      }}
    />
  )
}

export default App