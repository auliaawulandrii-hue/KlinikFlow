import { useCallback, useEffect, useRef, useState } from 'react'
import { getDashboardStats, getQueueWebSocketUrl, getApiErrorMessage } from './services/api'

const refreshInterval = 30000
const relevantEvents = new Set(['connected', 'queue_created', 'queue_status_updated', 'visit_created', 'visit_updated'])

export function useDashboardStats(enabled) {
  const [state, setState] = useState({ data: null, loading: true, error: '' })
  const refreshRef = useRef(() => {})
  const refresh = useCallback(() => refreshRef.current(), [])

  useEffect(() => {
    if (!enabled) return

    let stopped = false
    let inFlight = false
    let pending = false
    let socket
    let reconnectTimer
    let handshakeTimer
    let retryDelay = 1000

    const load = async () => {
      if (stopped) return
      if (inFlight) {
        pending = true
        return
      }
      inFlight = true
      setState(previous => ({ ...previous, loading: true }))
      try {
        const data = await getDashboardStats()
        if (!stopped) setState({ data, loading: false, error: '' })
      } catch (error) {
        if (!stopped) {
          const detail = getApiErrorMessage(error)
          setState({
            data: null,
            loading: false,
            error: typeof detail === 'string' ? detail : 'Gagal mengambil statistik klinik.',
          })
        }
      } finally {
        inFlight = false
        if (pending && !stopped) {
          pending = false
          load()
        }
      }
    }

    refreshRef.current = load
    const reconnect = () => {
      if (stopped) return
      reconnectTimer = setTimeout(connect, retryDelay)
      retryDelay = Math.min(retryDelay * 2, 15000)
    }
    const connect = () => {
      if (stopped) return
      const token = localStorage.getItem('access_token')
      if (!token) return
      try {
        const connection = new WebSocket(getQueueWebSocketUrl())
        socket = connection
        const active = () => !stopped && socket === connection
        handshakeTimer = setTimeout(() => {
          if (active()) connection.close()
        }, 15000)
        connection.onopen = () => {
          if (active()) connection.send(JSON.stringify({ type: 'auth', token }))
        }
        connection.onmessage = (event) => {
          if (!active()) return
          try {
            const message = JSON.parse(event.data)
            if (message.event === 'connected') {
              clearTimeout(handshakeTimer)
              retryDelay = 1000
            }
            if (relevantEvents.has(message.event)) load()
          } catch {
            // Ignore malformed or unrelated events.
          }
        }
        connection.onclose = (event) => {
          if (!active()) return
          clearTimeout(handshakeTimer)
          if (event.code !== 1008) reconnect()
        }
      } catch {
        reconnect()
      }
    }

    // Queue/visit events refresh immediately. Polling covers other mutations,
    // reconnection gaps and midnight rollover without touching operational pages.
    const firstLoad = setTimeout(load, 0)
    reconnectTimer = setTimeout(connect, 0)
    const onVisible = () => { if (!document.hidden) load() }
    const interval = setInterval(onVisible, refreshInterval)
    window.addEventListener('focus', onVisible)
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      stopped = true
      refreshRef.current = () => {}
      clearTimeout(firstLoad)
      clearTimeout(reconnectTimer)
      clearTimeout(handshakeTimer)
      clearInterval(interval)
      window.removeEventListener('focus', onVisible)
      document.removeEventListener('visibilitychange', onVisible)
      if (socket) {
        socket.onopen = socket.onmessage = socket.onclose = null
        socket.close()
      }
    }
  }, [enabled])

  const value = (key) => state.data ? state.data[key].toLocaleString('id-ID') : state.loading ? '...' : '—'
  return { ...state, value, refresh }
}
