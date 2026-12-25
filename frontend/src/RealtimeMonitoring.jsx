import './RealtimeMonitoring.css'

const clock = (timestamp) => timestamp ? new Date(timestamp).toLocaleTimeString('id-ID', {
  hour: '2-digit', minute: '2-digit', second: '2-digit',
}) : '-'

export default function RealtimeMonitoring({ state }) {
  const { status, snapshot, lastPush, history } = state
  const connected = status === 'connected'
  const count = connected && snapshot ? snapshot.onlineCount : null
  const summary = connected && snapshot?.queueSummary?.available ? snapshot.queueSummary : null
  const counts = summary?.counts
  const labels = {
    connected: 'Terhubung',
    connecting: 'Menghubungkan...',
    disconnected: 'Terputus - mencoba kembali',
    unauthorized: 'Sesi tidak valid',
  }
  return <section className="content-card realtime-monitor" aria-label="Monitoring WebSocket Node.js">
    <div className="card-header">
      <div>
        <h3>Monitoring Server Real-Time</h3>
        <p>Jumlah koneksi aktif dan ringkasan antrean dikirim oleh server Node.js setiap 5 detik.</p>
      </div>
      <span className={'monitor-status ' + (connected ? 'monitor-online' : '')} role="status">{labels[status]}</span>
    </div>
    {status === 'disconnected' && <p className="monitor-notice">Server monitoring belum terhubung. Antrean dan pemeriksaan tetap menggunakan koneksi FastAPI.</p>}
    {status === 'unauthorized' && <p className="monitor-notice">Silakan login kembali untuk mengaktifkan monitoring.</p>}
    <div className="monitor-metrics">
      <div className="monitor-metric">
        <span>Pengguna online</span>
        <strong data-testid="monitor-online-count">{count ?? '-'}</strong>
        <small>Jumlah klien aktif</small>
      </div>
      <div className="monitor-metric">
        <span>Push terakhir</span>
        <strong data-testid="monitor-last-push">{clock(lastPush)}</strong>
        <small>Interval 5 detik</small>
      </div>
      <div className="monitor-metric">
        <span>Antrean menunggu</span>
        <strong>{counts?.waiting ?? '-'}</strong>
        <small>waiting</small>
      </div>
      <div className="monitor-metric">
        <span>Antrean dipanggil</span>
        <strong>{counts?.called ?? '-'}</strong>
        <small>called</small>
      </div>
      <div className="monitor-metric">
        <span>Antrean selesai</span>
        <strong>{counts?.completed ?? '-'}</strong>
        <small>completed</small>
      </div>
    </div>
    <p className="monitor-summary-time">{summary ? 'Ringkasan seluruh antrean diperbarui pukul ' + clock(summary.asOf) : 'Ringkasan antrean belum tersedia.'}</p>
    <div className="monitor-history-header">
      <h4>Riwayat Pesan WebSocket</h4>
      <span>{history.length} pesan terakhir</span>
    </div>
    <div className="monitor-history">
      {history.length ? <table><thead><tr><th>Waktu server</th><th>Aktivitas</th><th>Klien aktif</th></tr></thead><tbody>
        {history.map(msg => <tr key={msg.id}><td>{clock(msg.timestamp)}</td><td>{msg.message}</td><td>{msg.onlineCount}</td></tr>)}
      </tbody></table> : <p className="monitor-notice">Belum ada pesan monitoring.</p>}
    </div>
  </section>
}
