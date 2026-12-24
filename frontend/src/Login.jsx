
import { useState } from 'react'
import { HeartPulse, Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react'
import { loginUser } from './services/api'
import './Login.css'

function Login({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      await loginUser(email, password)
      await onLogin()
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        'Login gagal. Periksa email dan password.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-decoration">
        <div className="decoration-circle circle-one"></div>
        <div className="decoration-circle circle-two"></div>

        <div className="login-brand">
          <div className="login-brand-icon">
            <HeartPulse size={30} />
          </div>
          <div>
            <h2>KlinikFlow</h2>
            <span>Clinic Management System</span>
          </div>
        </div>

        <div className="login-illustration">
          <div className="illustration-icon">
            <HeartPulse size={70} />
          </div>
          <h1>Pelayanan Klinik<br />Lebih Mudah dan Terintegrasi</h1>
          <p>
            Kelola data pasien dan aktivitas klinik
            dalam satu platform yang praktis.
          </p>
        </div>

        <span className="login-copyright">
          © 2026 KlinikFlow. All rights reserved.
        </span>
      </div>

      <div className="login-form-section">
        <div className="login-form-container">
          <div className="login-mobile-brand">
            <HeartPulse size={28} />
            <strong>KlinikFlow</strong>
          </div>

          <span className="form-eyebrow">WELCOME BACK</span>
          <h1>Selamat Datang!</h1>
          <p className="form-description">
            Silakan masuk menggunakan akun klinik Anda.
          </p>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="email">Email</label>
              <div className="input-wrapper">
                <Mail size={19} />
                <input
                  id="email"
                  type="email"
                  placeholder="nama@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <div className="input-wrapper">
                <Lock size={19} />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Masukkan password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Tampilkan password"
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="login-error">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="login-submit"
              disabled={loading}
            >
              {loading ? 'Sedang masuk...' : 'Masuk ke Dashboard'}
              {!loading && <ArrowRight size={19} />}
            </button>
          </form>

          <div className="login-security">
            <Lock size={15} />
            <span>Akses aman untuk pengguna KlinikFlow</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Login
