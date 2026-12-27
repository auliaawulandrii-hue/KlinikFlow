import { LogOut } from 'lucide-react'

export default function SettingsPage({ displayName, user, displayRole, onLogout }) {
  return (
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
}
