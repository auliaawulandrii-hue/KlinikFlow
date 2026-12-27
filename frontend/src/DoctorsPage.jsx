import { RefreshCw, Plus, MoreHorizontal } from 'lucide-react'

export default function DoctorsPage({ canManageDoctors, editingDoctor, newDoctor, setEditingDoctor, setNewDoctor, handleEditDoctor, handleAddDoctor, savingDoctor, setShowAddDoctor, fetchDoctors, loadingDoctors, emptyDoctor, doctorError, doctors, activeActionDoctorId, setActiveActionDoctorId, handleDeleteDoctor, showAddDoctor }) {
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
