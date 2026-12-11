import { html, render, useState, useEffect, authStore, themeStore, saveStore, toggleTheme, signOut, retryLast } from './lib.js?v=5'
import { Icon, Spinner, Modal } from './ui.js?v=5'
import { Login, Classes, ClassDetail, ListDetail } from './pages.js?v=5'
import { AdminGate, ADMIN_EMAIL } from './admin.js?v=5'

function SaveIndicator() {
  const { status, message } = saveStore.use()
  return html`<div class="text-xs text-muted min-w-[88px] flex justify-end" aria-live="polite">
    ${status === 'saving' && html`<span class="inline-flex items-center gap-1.5 a-fade"><${Spinner} c="h-3.5 w-3.5" />Guardando…</span>`}
    ${status === 'saved' && html`<span class="inline-flex items-center gap-1.5 a-fade"><${Icon} n="check" c="h-3.5 w-3.5 text-good" />Guardado</span>`}
    ${status === 'error' && html`<button onClick=${retryLast} title=${message} class="inline-flex items-center gap-1.5 text-bad hover:underline"><${Icon} n="alert" c="h-3.5 w-3.5" />Error · Reintentar</button>`}</div>`
}

function Layout({ route, children }) {
  const dark = themeStore.use().dark, [out, setOut] = useState(false), [busy, setBusy] = useState(false)
  const logout = async () => { setBusy(true); await signOut(); authStore.set({ session: null }); location.hash = '#/' } // vuelve a la pantalla de inicio de sesión
  return html`<div class="min-h-screen">
    <header class="sticky top-0 z-20 backdrop-blur-xl bg-bg/80 border-b border-line">
      <div class="mx-auto max-w-5xl h-16 px-4 sm:px-6 flex items-center gap-3">
        <a href="#/" class="flex items-center gap-2.5 mr-auto"><img src="public/logo-web-sm.png" alt="" class="h-12 w-auto" /><span class="font-semibold tracking-tight text-lg">ClassPay</span></a>
        <${SaveIndicator} />
        <button class="icon-btn" onClick=${toggleTheme} aria-label="Cambiar tema"><span key=${dark} class="a-rot"><${Icon} n=${dark ? 'moon' : 'sun'} c="h-[18px] w-[18px]" /></span></button>
        <button class="icon-btn" onClick=${() => setOut(true)} aria-label="Cerrar sesión"><${Icon} n="logout" c="h-[18px] w-[18px]" /></button>
      </div></header>
    <main key=${route} class="mx-auto max-w-5xl px-4 sm:px-6 py-8 a-up">${children}</main>
    <${Modal} open=${out} onClose=${() => !busy && setOut(false)} title="Cerrar sesión"
      footer=${html`<div class="flex justify-end gap-2"><button class="btn-ghost" onClick=${() => setOut(false)} disabled=${busy}>Cancelar</button>
        <button class="btn-primary" onClick=${logout} disabled=${busy}>${busy && html`<${Spinner} c="h-4 w-4" />`}Cerrar sesión</button></div>`}>
      <p class="text-sm text-muted">¿Seguro que quieres cerrar sesión?</p><//></div>`
}

function App() {
  const { session, loading } = authStore.use()
  const [route, setRoute] = useState(location.hash.slice(1) || '/')
  useEffect(() => { const f = () => { setRoute(location.hash.slice(1) || '/'); scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  if (loading) return html`<div class="min-h-screen grid place-items-center"><${Spinner} c="h-6 w-6" /></div>`
  if (!session) return html`<${Login} />`
  const m = route.match(/^\/clase\/([^/]+)(?:\/lista\/([^/]+))?$/)
  const page = m ? (m[2] ? html`<${ListDetail} classId=${m[1]} listId=${m[2]} />` : html`<${ClassDetail} classId=${m[1]} />`) : html`<${Classes} />`
  const isAdmin = (session.user.email || '').toLowerCase() === ADMIN_EMAIL // solo decide si se escucha la tecla K; la validación real es del servidor
  return html`<${Layout} route=${route}>${page}<//>${isAdmin && html`<${AdminGate} />`}`
}
render(html`<${App} />`, document.getElementById('root'))
