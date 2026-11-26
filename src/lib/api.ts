const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

const TOKEN_KEY = 'finanzas_token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export async function apiFetch(path: string, options: RequestInit = {}) {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_URL}${path}`, { ...options, headers })
  if (!res.ok) {
    let msg = `Error ${res.status}`
    try {
      const body = await res.json()
      if (body?.error) msg = body.error
    } catch {}
    throw new Error(msg)
  }
  if (res.status === 204) return null
  const text = await res.text()
  return text ? JSON.parse(text) : null
}

function parseJwt(token: string): any {
  try {
    const part = token.split('.')[1]
    return JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')))
  } catch {
    return null
  }
}

export const supabase = {
  auth: {
    async signUp({ email, password, options }: { email: string; password: string; options?: { data?: { nombre?: string } } }) {
      try {
        const data = await apiFetch('/api/auth/signup', {
          method: 'POST',
          body: JSON.stringify({ email, password, nombre: options?.data?.nombre }),
        })
        if (data?.token) setToken(data.token)
        return { data: { user: data.user, session: data.token ? { access_token: data.token, user: data.user } : null }, error: null }
      } catch (e: any) {
        return { data: { user: null, session: null }, error: { message: e.message } }
      }
    },
    async signInWithPassword({ email, password }: { email: string; password: string }) {
      try {
        const data = await apiFetch('/api/auth/signin', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        })
        if (data?.token) setToken(data.token)
        return { data: { user: data.user, session: data.token ? { access_token: data.token, user: data.user } : null }, error: null }
      } catch (e: any) {
        return { data: { user: null, session: null }, error: { message: e.message } }
      }
    },
    async rpc(name: string) {
      if (name === 'delete_my_account') {
        try {
          await apiFetch('/api/auth/account', { method: 'DELETE' })
          setToken(null)
          return { data: null, error: null }
        } catch (e: any) {
          return { data: null, error: { message: e.message } }
        }
      }
      return { data: null, error: { message: 'RPC no implementado' } }
    },
    async signOut() {
      setToken(null)
      try { await apiFetch('/api/auth/signout', { method: 'POST' }) } catch {}
      return { error: null }
    },
    async getSession() {
      const token = getToken()
      if (!token) return { data: { session: null }, error: null }
      try {
        const data = await apiFetch('/api/auth/session')
        return { data: { session: { access_token: token, user: data.user, aal: data.aal } }, error: null }
      } catch (e: any) {
        setToken(null)
        return { data: { session: null }, error: { message: e.message } }
      }
    },
    onAuthStateChange(_cb: any) {
      return { data: { subscription: { unsubscribe() {} } } }
    },
    async getUser() {
      const token = getToken()
      if (!token) return { data: { user: null }, error: null }
      try {
        const data = await apiFetch('/api/auth/session')
        return { data: { user: data.user }, error: null }
      } catch (e: any) {
        return { data: { user: null }, error: { message: e.message } }
      }
    },
    async resetPasswordForEmail(email: string, _opts?: any) {
      try {
        await apiFetch('/api/auth/password/reset-request', { method: 'POST', body: JSON.stringify({ email }) })
        return { error: null }
      } catch (e: any) {
        return { error: { message: e.message } }
      }
    },
    async updateUser({ password }: { password: string }) {
      // used in reset password flow with token in URL
      const params = new URLSearchParams(window.location.search)
      const token = params.get('token')
      if (!token) return { error: { message: 'Token no encontrado' } }
      try {
        await apiFetch('/api/auth/password/reset', { method: 'POST', body: JSON.stringify({ token, password }) })
        return { data: { user: null }, error: null }
      } catch (e: any) {
        return { error: { message: e.message } }
      }
    },
    async changePassword({ password, code }: { password: string; code: string }) {
      try {
        await apiFetch('/api/auth/password/change', { method: 'POST', body: JSON.stringify({ password, code }) })
        return { error: null }
      } catch (e: any) {
        return { error: { message: e.message } }
      }
    },
    mfa: {
      async listFactors() {
        try {
          const data = await apiFetch('/api/auth/mfa/factors')
          return { data, error: null }
        } catch (e: any) {
          return { data: null, error: { message: e.message } }
        }
      },
      async enroll(_opts: any) {
        try {
          const data = await apiFetch('/api/auth/mfa/enroll', { method: 'POST', body: JSON.stringify({}) })
          return { data: { id: data.factorId, totp: { qr_code: data.qr, secret: data.secret, uri: data.uri }, factor_type: 'totp' }, error: null }
        } catch (e: any) {
          return { data: null, error: { message: e.message } }
        }
      },
      async unenroll({ factorId }: { factorId: string }) {
        try {
          await apiFetch('/api/auth/mfa/unenroll', { method: 'POST', body: JSON.stringify({ factorId }) })
          return { error: null }
        } catch (e: any) {
          return { error: { message: e.message } }
        }
      },
      async challengeAndVerify({ factorId, code }: { factorId: string; code: string }) {
        try {
          const data = await apiFetch('/api/auth/mfa/verify', { method: 'POST', body: JSON.stringify({ factorId, code }) })
          if (data?.token) setToken(data.token)
          return { error: null }
        } catch (e: any) {
          return { error: { message: e.message } }
        }
      },
      async getAuthenticatorAssuranceLevel() {
        const token = getToken()
        const payload = token ? parseJwt(token) : null
        const currentLevel = payload?.aal === 'aal2' ? 'aal2' : 'aal1'
        try {
          const data = await apiFetch('/api/auth/session')
          return { data: { currentLevel: data.aal === 'aal2' ? 'aal2' : currentLevel }, error: null }
        } catch {
          return { data: { currentLevel }, error: null }
        }
      },
    },
  },
}

export default supabase
