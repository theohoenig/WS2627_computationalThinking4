import { createServerClient } from '@supabase/ssr'
import { type Context, Hono } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'
import { saveProfile } from './storage.js'

// Login with Google via Supabase Auth. Only the backend talks to Supabase:
// it keeps the session (access and refresh token) in cookies that the browser cannot read.
export const FRONTEND_URL = 'http://localhost:3000'

export const auth = new Hono()

// One Supabase client per request, reading and writing that request's cookies.
// It also renews an expired access token with the refresh token and stores the new one.
function supabaseFor(c: Context) {
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    cookies: {
      getAll: () => Object.entries(getCookie(c)).map(([name, value]) => ({ name, value })),
      setAll: (cookies, headers) => {
        cookies.forEach(({ name, value, options }) => setCookie(c, name, value, {
          path: options.path,
          maxAge: options.maxAge,
          sameSite: 'Lax',
          httpOnly: true,
        }))
        Object.entries(headers).forEach(([name, value]) => c.header(name, value))
      },
    },
  })
}

// Sends the browser to Google. Afterwards Supabase sends it back to /auth/callback with a code.
auth.get('/login', async (c) => {
  const redirectTo = new URL('/auth/callback', c.req.url).href
  const { data, error } = await supabaseFor(c).auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })
  if (error) return c.json({ error: error.message }, 500)
  return c.redirect(data.url)
})

// Trades the code for a session (stored in the cookies), saves the profile and returns to the overview.
auth.get('/callback', async (c) => {
  const code = c.req.query('code')
  if (!code) return c.json({ error: 'Missing code' }, 400)
  const { data, error } = await supabaseFor(c).auth.exchangeCodeForSession(code)
  if (error) return c.json({ error: error.message }, 401)
  const { user } = data
  const { full_name: name, avatar_url } = user.user_metadata
  await saveProfile({ id: user.id, email: user.email!, name, avatar_url: avatar_url ?? null })
  return c.redirect(FRONTEND_URL)
})

// The user from the cookies, or null if nobody is logged in.
export async function currentUser(c: Context) {
  const { data: { user } } = await supabaseFor(c).auth.getUser()
  return user
}

// Who is logged in. Google provides the name and the avatar.
auth.get('/me', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'Not logged in' }, 401)
  return c.json({ name: user.user_metadata.full_name, avatarUrl: user.user_metadata.avatar_url })
})

auth.post('/logout', async (c) => {
  await supabaseFor(c).auth.signOut()
  return c.body(null, 204)
})
