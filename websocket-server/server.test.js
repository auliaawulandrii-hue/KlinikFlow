import assert from 'node:assert/strict'
import http from 'node:http'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { test } from 'node:test'
import WebSocket from 'ws'
import { createMonitoringServer } from './server.js'

function fakeToken(id, seconds = 60) {
  // Fake tokens are accepted ONLY by the mock API; production uses FastAPI JWT validation.
  const payload = Buffer.from(JSON.stringify({
    sub: String(id), exp: Math.floor(Date.now() / 1000) + seconds,
  })).toString('base64url')
  return 'test.' + payload + '.signature'
}

async function waitFor(messages, predicate, timeout = 12000) {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    const message = messages.find(predicate)
    if (message) return message
    await delay(40)
  }
  assert.fail('Expected monitoring message was not delivered')
}

async function fixture(t, options = {}) {
  const tokens = new Map([
    [fakeToken(1), { id: 1, role: 'staff', is_active: true }],
    [fakeToken(2), { id: 2, role: 'doctor', is_active: true }],
    [fakeToken(3), { id: 3, role: 'unknown', is_active: true }],
  ])
  const state = { queues: [
    { id: 1, status: 'waiting', patientName: 'DO NOT BROADCAST' },
    { id: 2, status: 'called' },
    { id: 3, status: 'completed' },
  ] }
  const api = http.createServer((req, res) => {
    const profile = tokens.get(req.headers.authorization?.replace(/^Bearer /, ''))
    res.setHeader('Content-Type', 'application/json')
    if (!profile) {
      res.statusCode = 401
      return res.end('{}')
    }
    if (req.url === '/auth/me') return res.end(JSON.stringify(profile))
    if (req.url === '/api/queues') return res.end(JSON.stringify(state.queues))
    res.statusCode = 404
    res.end('{}')
  })
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve))
  const monitor = createMonitoringServer({
    port: 0,
    apiBase: 'http://127.0.0.1:' + api.address().port,
    ...options,
  })
  const port = await monitor.start()
  t.after(async () => {
    await monitor.stop()
    await new Promise(resolve => api.close(resolve))
  })
  return { url: 'ws://127.0.0.1:' + port + '/ws/monitoring', tokens, state }
}

async function connect(url, token, origin = 'http://localhost:5173') {
  const socket = new WebSocket(url, { origin })
  const messages = []
  socket.on('message', raw => messages.push(JSON.parse(raw.toString())))
  await once(socket, 'open')
  socket.send(JSON.stringify({ type: 'auth', token }))
  return { socket, messages }
}

test('two authenticated clients receive presence, timestamps, automatic 5-second pushes and aggregate queue updates', async t => {
  const { url, tokens, state } = await fixture(t)
  const [staff, doctor] = tokens.keys()
  const a = await connect(url, staff)
  const first = await waitFor(a.messages, m => m.event === 'connected')
  assert.equal(first.onlineCount, 1)
  assert.ok(Number.isFinite(Date.parse(first.timestamp)))

  const b = await connect(url, doctor)
  await waitFor(b.messages, m => m.event === 'connected' && m.onlineCount === 2)
  const join = await waitFor(a.messages, m => m.event === 'presence' && m.onlineCount === 2)
  assert.equal((await waitFor(b.messages, m => m.id === join.id)).onlineCount, 2)

  const aggregate = await waitFor(a.messages, m => m.event === 'queue_summary' && m.queueSummary.available)
  assert.deepEqual(aggregate.queueSummary.counts, { waiting: 1, called: 1, completed: 1 })
  assert.ok(!JSON.stringify(aggregate).includes('DO NOT BROADCAST'))

  // Neither client sends another message while the server sends both pushes.
  const push1 = await waitFor(a.messages, m => m.event === 'server_push')
  assert.equal(push1.pushIntervalMs, 5000)
  await waitFor(b.messages, m => m.id === push1.id)
  state.queues[0].status = 'called'
  const push2 = await waitFor(a.messages, m => m.event === 'server_push' && m.id !== push1.id)
  assert.ok(Date.parse(push2.timestamp) - Date.parse(push1.timestamp) >= 4500)
  assert.ok(Date.parse(push2.timestamp) - Date.parse(push1.timestamp) <= 7000)
  await waitFor(b.messages, m => m.id === push2.id)
  const changed = await waitFor(a.messages, m => m.event === 'queue_summary' && m.queueSummary.counts?.called === 2)
  await waitFor(b.messages, m => m.id === changed.id)
  assert.deepEqual(changed.queueSummary.counts, { waiting: 0, called: 2, completed: 1 })

  b.socket.close()
  const leave = await waitFor(a.messages, m => m.event === 'presence' && m.onlineCount === 1 && Date.parse(m.timestamp) > Date.parse(join.timestamp))
  assert.ok(leave.message.includes('terputus'))
  a.socket.close()
})

test('invalid JWT and unsupported account role are rejected and never counted', async t => {
  const { url, tokens } = await fixture(t, { intervalMs: 100 })
  const [staff, , unsupported] = tokens.keys()
  const valid = await connect(url, staff)
  await waitFor(valid.messages, m => m.event === 'connected')
  for (const token of ['invalid-token', unsupported]) {
    const denied = await connect(url, token)
    const [code] = await once(denied.socket, 'close')
    assert.equal(code, 1008)
    assert.equal(denied.messages.length, 0)
  }
  await waitFor(valid.messages, m => m.event === 'server_push')
  assert.ok(valid.messages.every(m => m.onlineCount === 1))
  valid.socket.close()
})

test('foreign browser origin cannot upgrade the socket', async t => {
  const { url } = await fixture(t)
  const denied = new WebSocket(url, { origin: 'https://not-klinikflow.example' })
  const [error] = await once(denied, 'error')
  assert.match(error.message, /403/)
})

test('client cannot spoof a presence or server push event', async t => {
  const { url, tokens } = await fixture(t, { intervalMs: 100 })
  const [staff] = tokens.keys()
  const client = await connect(url, staff)
  await waitFor(client.messages, m => m.event === 'connected')
  client.socket.send(JSON.stringify({ event: 'presence', onlineCount: 999, message: 'spoof' }))
  await waitFor(client.messages, m => m.event === 'server_push')
  assert.ok(client.messages.every(m => m.onlineCount === 1 && m.message !== 'spoof'))
  client.socket.close()
})
