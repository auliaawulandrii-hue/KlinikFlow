// Executed before the application entry; injected by Vite with its resolved API URL.
(() => {
  try {
    const token = localStorage.getItem('access_token')
    if (!token) return
    const apiBase = "__KLINIKFLOW_API_BASE__".replace(/\/+$/, '')
    const abort = new AbortController()
    const timeout = setTimeout(() => abort.abort(), 15000)
    const request = fetch(apiBase + '/auth/me', {
      method: 'GET',
      headers: {
        Accept: 'application/json, text/plain, */*',
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
      },
      signal: abort.signal,
      cache: 'no-store',
    }).then(async response => {
      if (response.status === 401 || response.status === 403) {
        return { unauthorized: true }
      }
      if (!response.ok) return null
      const profile = await response.json()
      return profile && typeof profile === 'object' && !Array.isArray(profile)
        ? { ok: true, profile }
        : null
    }).catch(() => null).finally(() => clearTimeout(timeout))

    window.__klinikflowInitialSession = {
      read(currentToken) {
        return currentToken === token ? request : null
      },
    }
  } catch {
    // Browser storage or early network unavailable: App uses its normal auth flow.
  }
})()
