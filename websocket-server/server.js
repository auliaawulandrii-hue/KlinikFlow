import http from 'node:http'
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import WebSocket, { WebSocketServer } from 'ws'

const allowedRoles = new Set(['admin', 'staff', 'doctor'])
const defaultOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173']

// FastAPI remains the authority for JWT validation and clinical data.
// Node only publishes aggregate queue counts and authenticated client presence.
export function createMonitoringServer({
  host = '127.0.0.1',
  port = 8002,
  apiBase = 'http://127.0.0.1:8001',
  allowedOrigins = defaultOrigins,
  intervalMs = 5000,
} = {}) {
  const endpoint = (path) => new URL(path, apiBase)
  const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ status: 'healthy', service: 'KlinikFlow Monitoring' }))
    } else {
      res.writeHead(404)
      res.end()
    }
  })
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16384 })
  const sessions = new Map()
  const origins = new Set(allowedOrigins)
  let queueSummary = { available: false, asOf: null, counts: null }
  let refreshPending = false
  let closing = false
  let pushTimer

  function send(socket, message) {
    if (socket.readyState !== WebSocket.OPEN) return
    if (socket.bufferedAmount > 128 * 1024) {
      socket.terminate()
      return
    }
    socket.send(JSON.stringify(message), error => {
      if (error) socket.terminate()
    })
  }

  function packet(event, message) {
    return {
      id: randomUUID(),
      event,
      timestamp: new Date().toISOString(),
      onlineCount: sessions.size,
      pushIntervalMs: intervalMs,
      queueSummary,
      message,
    }
  }

  function broadcast(event, message) {
    if (closing) return
    const payload = packet(event, message)
    for (const socket of sessions.keys()) send(socket, payload)
  }

  function remove(socket) {
    if (sessions.delete(socket)) {
      if (sessions.size === 0) queueSummary = { available: false, asOf: null, counts: null }
      broadcast('presence', 'Satu klien monitoring terputus.')
    }
  }

  // Never trust JWT contents alone. Verify through the protected FastAPI endpoint first.
  async function authenticate(token) {
    const response = await fetch(endpoint('/auth/me'), {
      headers: { Authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    })
    if (response.status === 401 || response.status === 403) return null
    if (!response.ok) throw new Error('Authentication service unavailable')
    const profile = await response.json()
    if (!allowedRoles.has(String(profile.role || '').trim().toLowerCase())) return null
    if (profile.is_active === false) return null
    let claims
    try {
      claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'))
    } catch {
      return null
    }
    if (String(claims.sub) !== String(profile.id) ||
        !Number.isFinite(claims.exp) || claims.exp * 1000 <= Date.now()) return null
    return { token, expiresAt: claims.exp * 1000 }
  }

  function closeSession(socket, code, reason) {
    remove(socket)
    if (socket.readyState === WebSocket.OPEN) socket.close(code, reason)
  }

  async function refreshQueueSummary() {
    if (refreshPending || closing || !sessions.size) return
    const entry = [...sessions.entries()].find(([, session]) => session.expiresAt > Date.now())
    if (!entry) return
    const [socket, session] = entry
    refreshPending = true
    try {
      // Distribute no patient names, IDs, descriptions or examination data.
      const response = await fetch(endpoint('/api/queues'), {
        headers: { Authorization: 'Bearer ' + session.token },
        signal: AbortSignal.timeout(3000),
        redirect: 'error',
      })
      if (response.status === 401 || response.status === 403) {
        closeSession(socket, 1008, 'Sesi tidak valid')
        throw new Error('Session rejected')
      }
      if (!response.ok) throw new Error('Queue service unavailable')
      const rows = await response.json()
      if (!Array.isArray(rows)) throw new Error('Invalid queue response')
      if (closing || !sessions.size || !sessions.has(socket)) return
      const counts = { waiting: 0, called: 0, completed: 0 }
      for (const row of rows) {
        if (Object.hasOwn(counts, row.status)) counts[row.status]++
      }
      const changed = !queueSummary.available ||
        JSON.stringify(queueSummary.counts) !== JSON.stringify(counts)
      queueSummary = { available: true, counts, asOf: new Date().toISOString() }
      if (changed) broadcast('queue_summary', 'Ringkasan status antrean diperbarui.')
    } catch {
      if (closing || !sessions.size) return
      if (queueSummary.available) {
        queueSummary = { available: false, counts: null, asOf: null }
        broadcast('queue_summary', 'Ringkasan antrean sementara tidak tersedia.')
      }
    } finally {
      refreshPending = false
    }
  }

  server.on('upgrade', (request, socket, head) => {
    if (closing || request.url !== '/ws/monitoring') {
      socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n')
      socket.destroy()
      return
    }
    const origin = request.headers.origin
    if (origin && !origins.has(origin)) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      socket.destroy()
      return
    }
    if (wss.clients.size >= 100) {
      socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n')
      socket.destroy()
      return
    }
    wss.handleUpgrade(request, socket, head, ws => wss.emit('connection', ws, request))
  })

  wss.on('connection', socket => {
    let authenticating = false
    let alive = true
    socket.on('pong', () => { alive = true })
    socket.isAlive = () => alive
    socket.markPing = () => { alive = false }
    const timer = setTimeout(() => {
      if (!sessions.has(socket) && socket.readyState === WebSocket.OPEN) {
        socket.close(1008, 'Autentikasi diperlukan')
      }
    }, 10000)

    socket.on('message', async raw => {
      if (sessions.has(socket)) return // clients cannot publish or spoof monitoring events
      if (authenticating) return
      authenticating = true
      let body
      try {
        body = JSON.parse(raw.toString())
      } catch {
        socket.close(1008, 'Format autentikasi salah')
        return
      }
      if (body?.type !== 'auth' || typeof body.token !== 'string' || !body.token) {
        socket.close(1008, 'Token diperlukan')
        return
      }
      try {
        const session = await authenticate(body.token)
        if (closing || socket.readyState !== WebSocket.OPEN) return
        if (!session) {
          socket.close(1008, 'Sesi tidak valid atau kedaluwarsa')
          return
        }
        clearTimeout(timer)
        if (sessions.size === 0) queueSummary = { available: false, asOf: null, counts: null }
        sessions.set(socket, session)
        send(socket, packet('connected', 'Koneksi monitoring berhasil diautentikasi.'))
        broadcast('presence', 'Satu klien monitoring terhubung.')
        void refreshQueueSummary()
      } catch {
        if (socket.readyState === WebSocket.OPEN) socket.close(1013, 'Layanan autentikasi tidak tersedia')
      }
    })

    socket.on('close', () => { clearTimeout(timer); remove(socket) })
    socket.on('error', () => { clearTimeout(timer); remove(socket); socket.terminate() })
  })

  async function start() {
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(port, host, () => {
        server.removeListener('error', reject)
        resolve()
      })
    })
    // Unsolicited server push: every 5 seconds even when clients send nothing.
    pushTimer = setInterval(() => {
      for (const [socket, session] of sessions) {
        if (session.expiresAt <= Date.now()) {
          closeSession(socket, 1008, 'Sesi kedaluwarsa')
        } else if (!socket.isAlive()) {
          remove(socket)
          socket.terminate()
        } else {
          socket.markPing()
          if (socket.readyState === WebSocket.OPEN) socket.ping()
        }
      }
      if (sessions.size) {
        broadcast('server_push', 'Pembaruan monitoring otomatis.')
        void refreshQueueSummary()
      }
    }, intervalMs)
    return server.address().port
  }

  async function stop() {
    closing = true
    clearInterval(pushTimer)
    sessions.clear()
    for (const socket of wss.clients) socket.terminate()
    await new Promise(resolve => wss.close(resolve))
    if (server.listening) await new Promise(resolve => server.close(resolve))
  }

  return { start, stop }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const monitor = createMonitoringServer({
    host: process.env.MONITOR_HOST || '127.0.0.1',
    port: Number(process.env.MONITOR_PORT || process.env.PORT || 8002),
    apiBase: process.env.KLINIKFLOW_API_URL || 'http://127.0.0.1:8001',
    allowedOrigins: process.env.MONITOR_ALLOWED_ORIGINS?.split(',').map(v => v.trim()) || defaultOrigins,
  })
  try {
    const port = await monitor.start()
    console.log('KlinikFlow Monitoring WebSocket active on port ' + port + ' (push every 5 seconds)')
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => {
      await monitor.stop()
      process.exit(0)
    })
  } catch (error) {
    console.error('Monitoring server failed to start: ' + (error.code || error.name))
    process.exitCode = 1
  }
}
