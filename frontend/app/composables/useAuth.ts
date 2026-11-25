import type { User } from '~/types/user'

// Who is logged in. The backend does the login and keeps the session in cookies,
// so the frontend only asks it and sends the cookies along (credentials: 'include').
export function useAuth() {
  const apiBase = useRuntimeConfig().public.apiBase
  const api = $fetch.create({ baseURL: apiBase, credentials: 'include' })
  const user = useState<User | null>('user', () => null)

  // The backend answers 401 when nobody is logged in.
  async function load() {
    user.value = await api<User>('/auth/me').catch(() => null)
  }

  // A full page load, because the login goes through Google and comes back via the backend.
  function login() {
    window.location.href = `${apiBase}/auth/login`
  }

  async function logout() {
    await api('/auth/logout', { method: 'POST' })
    user.value = null
  }

  return { user: readonly(user), load, login, logout }
}
