import { useEffect, useState } from 'react'

const url = import.meta.env.VITE_MONITOR_WS_URL || 'ws://127.0.0.1:8002/ws/monitoring'
const acceptedEvents = new Set(['connected', 'presence', 'server_push', 'queue_summary'])
export function useRealtimeMonitoring(enabled) {
  const [state, setState] = useState({ status: 'disconnected', snapshot: null, lastPush: null, history: [] })

  useEffect(() => {
    if (!enabled) return
    let socket, retryTimer, handshakeTimer
    let stopped = false
    let attempt = 0

    const changeStatus = (status) => {
      if (!stopped) setState(old => ({ ...old, status, snapshot: status === 'connected' ? old.snapshot : null, lastPush: status === 'connected' ? old.lastPush : null }))
    }

    function retry() {
      if (stopped) return
      retryTimer = setTimeout(connect, Math.min(1000 * 2 ** attempt++, 15000))
    }

    function connect() {
      if (stopped) return
      const token = localStorage.getItem('access_token')
      if (!token) { changeStatus('unauthorized'); return }
      changeStatus('connecting')
      try { socket = new WebSocket(url) } catch { changeStatus('disconnected'); retry(); return }
      const connection = socket
      const active = () => !stopped && socket === connection
      handshakeTimer = setTimeout(() => { if (active()) connection.close() }, 15000)
      connection.onopen = () => {
        if (active()) connection.send(JSON.stringify({ type: 'auth', token }))
      }
      connection.onmessage = (event) => {
        if (!active()) return
        let msg
        try { msg = JSON.parse(event.data) } catch { return }
        if (!acceptedEvents.has(msg?.event) || typeof msg.timestamp !== 'string' ||
            !Number.isInteger(msg.onlineCount) || msg.onlineCount < 0) return
        if (msg.event === 'connected') {
          clearTimeout(handshakeTimer)
          attempt = 0
        }
        setState(old => {
          if (msg.event !== 'connected' && old.status !== 'connected') return old
          return {
            status: 'connected',
            snapshot: msg,
            lastPush: msg.event === 'server_push' ? msg.timestamp : old.lastPush,
            history: [msg, ...old.history].slice(0, 30),
          }
        })
      }
      connection.onerror = () => { if (active()) connection.close() }
      connection.onclose = (event) => {
        if (!active()) return
        clearTimeout(handshakeTimer)
        if (event.code === 1008) { changeStatus('unauthorized'); return }
        changeStatus('disconnected')
        retry()
      }
    }
    retryTimer = setTimeout(connect, 0)
    return () => {
      stopped = true
      clearTimeout(retryTimer)
      clearTimeout(handshakeTimer)
      if (socket) {
        socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null
        socket.close()
      }
    }
  }, [enabled])

  return state
}
