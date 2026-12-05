import { h, render } from 'https://esm.sh/preact@10.24.3'
import { useState, useEffect, useRef, useMemo, useCallback } from 'https://esm.sh/preact@10.24.3/hooks'
import htm from 'https://esm.sh/htm@3.1.1'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js'

export { h, render, useState, useEffect, useRef, useMemo, useCallback }
export const html = htm.bind(h)

export const configOk = /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(SUPABASE_URL) && !!SUPABASE_KEY
export const supabase = createClient(configOk ? SUPABASE_URL : 'https://invalid.supabase.co', SUPABASE_KEY || 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
})

// ---------- mini store ----------
export function store(init) {
  let s = init; const subs = new Set()
  return {
    get: () => s,
    set(p) { s = { ...s, ...p }; subs.forEach((f) => f()) },
    use() { const [, f] = useState(0); useEffect(() => { const u = () => f((n) => n + 1); subs.add(u); return () => subs.delete(u) }, []); return s },
  }
}

// ---------- utilidades ----------
const pad = (n) => String(n).padStart(2, '0')
export const parseISO = (d) => { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd) }
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const fdate = (d) => parseISO(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
export const eur = (n) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n)
export const navigate = (p) => { location.hash = p }

// ---------- tema ----------
export const themeStore = store({ dark: document.documentElement.classList.contains('dark') })
export function toggleTheme() {
  const dark = !themeStore.get().dark, el = document.documentElement
  el.classList.add('theme-anim'); el.classList.toggle('dark', dark)
  setTimeout(() => el.classList.remove('theme-anim'), 450)
  try { localStorage.setItem('classpay.theme', dark ? 'dark' : 'light') } catch (e) {}
  themeStore.set({ dark })
}

// ---------- guardado automático ----------
export const saveStore = store({ status: 'idle', message: '' })
let pending = 0, failed = null, savedTimer
addEventListener('beforeunload', (e) => { if (pending > 0) e.preventDefault() })
export async function run(fn) {
  pending++; clearTimeout(savedTimer); saveStore.set({ status: 'saving' })
  let last = ''
  for (let i = 0; i < 4; i++) {
    if (!navigator.onLine) await new Promise((r) => addEventListener('online', r, { once: true }))
    try {
      const res = await fn()
      if (!res.error) {
        if (--pending === 0) { saveStore.set({ status: 'saved' }); savedTimer = setTimeout(() => saveStore.set({ status: 'idle' }), 1800) }
        return { ok: true, data: res.data ?? null }
      }
      last = res.error.message
    } catch (e) { last = e.message || 'Sin conexión' }
    await new Promise((r) => setTimeout(r, 500 * 2 ** i))
  }
  pending--; failed = fn; saveStore.set({ status: 'error', message: last })
  return { ok: false, data: null }
}
export const retryLast = () => { const f = failed; if (f) { failed = null; run(f) } }

// ---------- autenticación ----------
const TOKEN_KEY = 'classpay.gtoken'
export const SCOPES = 'https://www.googleapis.com/auth/classroom.courses.readonly https://www.googleapis.com/auth/classroom.rosters.readonly'
export const authStore = store({ session: null, loading: true, gtoken: sessionStorage.getItem(TOKEN_KEY) })
const take = (s) => {
  const p = { session: s, loading: false }
  if (s?.provider_token) { sessionStorage.setItem(TOKEN_KEY, s.provider_token); p.gtoken = s.provider_token }
  authStore.set(p)
}
supabase.auth.getSession().then(({ data }) => take(data.session)).catch(() => authStore.set({ loading: false }))
supabase.auth.onAuthStateChange((_e, s) => take(s))

const redirectTo = () => location.origin + location.pathname
const oauth = (extra) => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectTo(), ...extra } })
// Un solo clic: inicia sesión y pide ya los permisos de solo lectura de Classroom.
export const signIn = () => oauth({ scopes: SCOPES, queryParams: { include_granted_scopes: 'true' } })
export const connectClassroom = () => oauth({ scopes: SCOPES, queryParams: { access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true' } })
export const dropToken = () => { sessionStorage.removeItem(TOKEN_KEY); authStore.set({ gtoken: null }) }
export const signOut = async () => { dropToken(); await supabase.auth.signOut() }

// ---------- Google Classroom ----------
const API = 'https://classroom.googleapis.com/v1'
export class TokenError extends Error {}
async function gget(path, token) {
  const r = await fetch(API + path, { headers: { Authorization: `Bearer ${token}` } })
  if (r.status === 401) throw new TokenError('La sesión de Google Classroom ha caducado.')
  if (!r.ok) {
    const b = await r.json().catch(() => null), msg = b?.error?.message || `Google Classroom respondió ${r.status}`
    // 403 por permisos insuficientes: la sesión se abrió sin los permisos de Classroom → hay que reconectar.
    if (r.status === 403 && /insufficient|scope/i.test(JSON.stringify(b?.error || '')) ) throw new TokenError('Faltan permisos de Classroom.')
    throw new Error(msg)
  }
  return r.json()
}
async function paged(path, key, token) {
  const out = []; let page = ''
  do {
    const d = await gget(`${path}${path.includes('?') ? '&' : '?'}pageSize=100${page}`, token)
    out.push(...(d[key] || [])); page = d.nextPageToken ? `&pageToken=${encodeURIComponent(d.nextPageToken)}` : ''
  } while (page)
  return out
}

// Clases y alumnos de Classroom → Supabase (se conserva el orden original en "position").
export async function syncClassroom(token, userId) {
  const courses = await paged('/courses?courseStates=ACTIVE&teacherId=me', 'courses', token)
  if (courses.length) {
    const { error } = await supabase.from('classes').upsert(
      courses.map((c) => ({ user_id: userId, google_course_id: c.id, name: c.name, section: c.section || null })), { onConflict: 'user_id,google_course_id' })
    if (error) throw error
  }
  const { data: rows, error: e2 } = await supabase.from('classes').select('id,google_course_id').eq('user_id', userId)
  if (e2) throw e2
  const byCourse = new Map(rows.map((r) => [r.google_course_id, r.id]))
  await Promise.all(courses.map(async (c) => {
    const classId = byCourse.get(c.id); if (!classId) return
    const roster = await paged(`/courses/${c.id}/students`, 'students', token)
    if (roster.length) {
      const { error } = await supabase.from('students').upsert(
        roster.map((s, i) => ({ user_id: userId, class_id: classId, google_user_id: s.userId, full_name: s.profile?.name?.fullName || 'Sin nombre', position: i })),
        { onConflict: 'class_id,google_user_id' })
      if (error) throw error
    }
    const { data: ex } = await supabase.from('students').select('id,google_user_id').eq('class_id', classId)
    const keep = new Set(roster.map((s) => s.userId))
    const gone = (ex || []).filter((s) => !keep.has(s.google_user_id)).map((s) => s.id)
    if (gone.length) await supabase.from('students').delete().in('id', gone)
  }))
}

// ---------- Realtime ----------
export function useRealtime(name, subs, cb) {
  const ref = useRef(cb); ref.current = cb
  useEffect(() => {
    let ch = supabase.channel(name)
    for (const s of subs) ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: s.table, ...(s.filter ? { filter: s.filter } : {}) }, (p) => ref.current(p))
    ch.subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [name])
}
export function useDebounced(fn, ms = 400) {
  const t = useRef(), f = useRef(fn); f.current = fn
  return () => { clearTimeout(t.current); t.current = setTimeout(() => f.current(), ms) }
}
