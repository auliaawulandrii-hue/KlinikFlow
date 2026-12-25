import { useState } from 'react'
import { Monitor, Server } from 'lucide-react'

const renderBase = (import.meta.env.VITE_RENDER_URL || 'http://127.0.0.1:8003').replace(/\/$/, '')

export default function RenderingComparison() {
  const [message, setMessage] = useState('')
  const openRendering = (event) => {
    const token = localStorage.getItem('access_token')
    if (!token) {
      event.preventDefault()
      setMessage('Sesi login tidak tersedia. Silakan masuk kembali.')
      return
    }
    setMessage('')
    // Native POST navigation keeps the JWT out of the URL and history.
    // Only an opaque HttpOnly session cookie is issued to the rendering tab.
    const tokenInput = event.currentTarget.elements.namedItem('token')
    tokenInput.value = token
    setTimeout(() => { tokenInput.value = '' }, 300)
  }
  return <>
    <section className="welcome-section">
      <div>
        <h2>Perbandingan CSR dan SSR</h2>
        <p>Bandingkan dua cara menampilkan ringkasan antrean dari database KlinikFlow menggunakan statistik yang sama.</p>
      </div>
    </section>
    {message && <p className="error-message">{message}</p>}
    <section className="content-card">
      <div className="card-header">
        <div>
          <h3>Client-Side Rendering (CSR)</h3>
          <p>Browser menerima HTML awal, mengambil statistik melalui API, dan menampilkannya setelah respons diterima.</p>
        </div>
        <Monitor size={28} aria-hidden="true" />
      </div>
      <div className="form-actions">
        <form method="POST" action={renderBase + '/session'} target="_blank" rel="noopener" onSubmit={openRendering}>
          <input type="hidden" name="mode" value="csr" />
          <input type="hidden" name="token" defaultValue="" />
          <button type="submit" className="primary-button">Buka halaman CSR</button>
        </form>
      </div>
    </section>
    <section className="content-card">
      <div className="card-header">
        <div>
          <h3>Server-Side Rendering (SSR)</h3>
          <p>Server mengambil statistik asli, lalu menyusun HTML berisi data sebelum mengirimkannya ke browser.</p>
        </div>
        <Server size={28} aria-hidden="true" />
      </div>
      <div className="form-actions">
        <form method="POST" action={renderBase + '/session'} target="_blank" rel="noopener" onSubmit={openRendering}>
          <input type="hidden" name="mode" value="ssr" />
          <input type="hidden" name="token" defaultValue="" />
          <button type="submit" className="primary-button">Buka halaman SSR</button>
        </form>
      </div>
    </section>
    <section className="content-card">
      <p>Jalankan <code>npm start</code> dalam folder <code>rendering-server</code> jika layanan Materi 10 belum aktif. Hanya statistik antrean yang ditampilkan, tanpa identitas pasien. Akses menggunakan sesi login KlinikFlow.</p>
    </section>
  </>
}