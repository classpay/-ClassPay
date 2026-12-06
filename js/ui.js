import { html, render, useState, useEffect, useRef, parseISO, toISO } from './lib.js?v=5'

// Iconos Lucide (24x24, trazo) en línea: sin dependencias externas.
const P = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-17.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4m-5-4 5-5-5-5m5 5H3"/>',
  check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  loader: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  cap: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0zM22 10v6M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4"/>',
  trash: '<path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  bus: '<path d="M8 6v6M15 6v6M2 12h19.6M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3M9 18h5"/><circle cx="7" cy="18" r="2"/><circle cx="16" cy="18" r="2"/>',
  walk: '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0ZM20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0ZM16 17h4M4 13h4"/>',
  note: '<path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8ZM15 3v4a2 2 0 0 0 2 2h4"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
}
export const Icon = ({ n, c = 'h-4 w-4', sw = 2 }) => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" class=${c} aria-hidden="true" dangerouslySetInnerHTML=${{ __html: P[n] }} />`
export const Spinner = ({ c = 'h-5 w-5' }) => html`<${Icon} n="loader" c="${c} a-spin text-muted" />`

export function useOutside(ref, cb) {
  useEffect(() => {
    const f = (e) => { if (ref.current && !ref.current.contains(e.target)) cb() }
    document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f)
  })
}
// Mantiene montado el elemento durante la animación de cierre.
export function useMounted(open, ms = 180) {
  const [m, setM] = useState(open)
  useEffect(() => { if (open) { setM(true); return } const t = setTimeout(() => setM(false), ms); return () => clearTimeout(t) }, [open])
  return [m || open, !open]
}

// Portal propio: el popup se monta directamente en <body>, fuera de cualquier contenedor
// (sin problemas de overflow, transform ni z-index de los padres).
function Portal({ children }) {
  const host = useRef(null)
  if (!host.current) host.current = document.createElement('div')
  useEffect(() => { document.body.appendChild(host.current); return () => { render(null, host.current); host.current.remove() } }, [])
  useEffect(() => { render(children, host.current) })
  return null
}

let locks = 0 // bloqueo de scroll del fondo (admite popups anidados)
function lockScroll() {
  if (locks++ === 0) {
    const sw = window.innerWidth - document.documentElement.clientWidth
    document.body.style.overflow = 'hidden'; if (sw > 0) document.body.style.paddingRight = sw + 'px'
  }
}
function unlockScroll() { if (--locks === 0) { document.body.style.overflow = ''; document.body.style.paddingRight = '' } }

const SIZES = { md: 'sm:max-w-md', xl: 'sm:max-w-xl', '3xl': 'sm:max-w-3xl' }

function ModalView({ open, closing, onClose, title, size, dirty, footer, children }) {
  const dlg = useRef(), [vv, setVv] = useState(null), [nudge, setNudge] = useState(0)
  const attempt = () => { if (dirty) setNudge((n) => n + 1); else onClose() } // con cambios pendientes no se cierra por clic fuera / Esc

  useEffect(() => { if (!open) return; const k = (e) => e.key === 'Escape' && attempt(); addEventListener('keydown', k); return () => removeEventListener('keydown', k) })
  useEffect(() => { // el overlay sigue al viewport visible (teclado virtual en móvil)
    const v = window.visualViewport; if (!v) return
    const f = () => setVv({ top: v.offsetTop, height: v.height })
    f(); v.addEventListener('resize', f); v.addEventListener('scroll', f)
    return () => { v.removeEventListener('resize', f); v.removeEventListener('scroll', f) }
  }, [])
  useEffect(() => { // al enfocar un campo, se desplaza hasta verse por encima del teclado
    const el = dlg.current; if (!el) return
    const f = (e) => { const t = e.target; if (/^(INPUT|TEXTAREA)$/.test(t.tagName)) setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300) }
    el.addEventListener('focusin', f); return () => el.removeEventListener('focusin', f)
  }, [])
  useEffect(() => { if (!nudge || !dlg.current) return; const c = dlg.current.classList; c.remove('a-shake'); void dlg.current.offsetWidth; c.add('a-shake') }, [nudge])
  useEffect(() => { if (open) setNudge(0) }, [open])

  return html`<div class="fixed left-0 right-0 top-0 h-[100dvh] z-[100] flex items-center justify-center p-3 sm:p-6 bg-black/40 backdrop-blur-sm ${closing ? 'a-fadeout' : 'a-fade'}"
      style=${vv ? `top:${vv.top}px;height:${vv.height}px` : ''} onMouseDown=${(e) => e.target === e.currentTarget && attempt()}>
    <div ref=${dlg} role="dialog" aria-modal="true" aria-label=${title} class="card w-full ${SIZES[size]} max-h-full flex flex-col overflow-hidden shadow-2xl ${closing ? 'a-popout' : 'a-pop'}">
      <div class="flex items-center justify-between gap-3 px-5 sm:px-6 pt-5 pb-3 shrink-0">
        <h2 class="text-lg font-semibold tracking-tight truncate">${title}</h2>
        <button type="button" class="icon-btn -mr-2 shrink-0" aria-label="Cerrar" onClick=${onClose}><${Icon} n="x" c="h-5 w-5" /></button>
      </div>
      <div class="px-5 sm:px-6 pb-5 overflow-y-auto overscroll-contain flex-1 min-h-0">${children}</div>
      ${footer && html`<div class="shrink-0 border-t border-line px-5 sm:px-6 py-3.5">
        ${nudge > 0 && dirty && html`<p class="text-xs text-muted mb-2.5 a-fade">Tienes cambios sin guardar. Usa «Cancelar» o la X para salir.</p>`}${footer}</div>`}
    </div></div>`
}

export function Modal({ open, onClose, title, wide, size, dirty, footer, children }) {
  const [mounted, closing] = useMounted(open)
  useEffect(() => { if (!mounted) return; lockScroll(); return unlockScroll }, [mounted])
  if (!mounted) return null
  return html`<${Portal}><${ModalView} open=${open} closing=${closing} onClose=${onClose} title=${title} size=${size || (wide ? 'xl' : 'md')} dirty=${dirty} footer=${footer}>${children}<//><//>`
}

export const Field = ({ label, error, children }) => html`<div>
  <label class="block text-xs font-medium text-muted mb-1.5">${label}</label>${children}
  ${error && html`<p class="text-xs text-bad mt-1.5 a-fade">${error}</p>`}</div>`

function Popover({ open, cls = '', children }) {
  const [mounted, closing] = useMounted(open, 150), ref = useRef()
  useEffect(() => { if (open) setTimeout(() => ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 40) }, [open])
  if (!mounted) return null
  return html`<div ref=${ref} class="relative mt-2 card shadow-lg p-3 w-full ${cls} ${closing ? 'a-dropout' : 'a-drop'}">${children}</div>`
}

export function Select({ value, onChange, options, invalid }) {
  const [open, setOpen] = useState(false), ref = useRef()
  useOutside(ref, () => setOpen(false))
  const cur = options.find((o) => o.value === value)
  return html`<div ref=${ref} class="relative">
    <button type="button" class="field flex items-center gap-2 ${invalid ? 'field-error' : ''}" onClick=${() => setOpen(!open)}>
      ${cur?.icon && html`<${Icon} n=${cur.icon} c="h-4 w-4 text-muted" />`}<span class="flex-1">${cur?.label}</span>
      <${Icon} n="down" c="h-4 w-4 text-muted transition-transform ${open ? 'rotate-180' : ''}" />
    </button>
    <${Popover} open=${open} cls="!p-1.5">
      ${options.map((o) => html`<button key=${o.value} type="button" onClick=${() => { onChange(o.value); setOpen(false) }} class="w-full flex items-center gap-2 px-3 h-10 rounded-lg text-sm hover:bg-ink/5 transition">
        ${o.icon && html`<${Icon} n=${o.icon} c="h-4 w-4 text-muted" />`}<span class="flex-1 text-left">${o.label}</span>${o.value === value && html`<${Icon} n="check" c="h-4 w-4 text-accent" />`}</button>`)}
    <//></div>`
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
export function DatePicker({ value, onChange, invalid }) {
  const [open, setOpen] = useState(false), [view, setView] = useState(() => (value ? parseISO(value) : new Date())), ref = useRef()
  useOutside(ref, () => setOpen(false))
  const sel = value ? parseISO(value) : null
  const y = view.getFullYear(), m = view.getMonth()
  const offset = (new Date(y, m, 1).getDay() + 6) % 7
  const total = Math.ceil((offset + new Date(y, m + 1, 0).getDate()) / 7) * 7
  const cells = Array.from({ length: total }, (_, i) => new Date(y, m, 1 - offset + i))
  const today = toISO(new Date())
  return html`<div ref=${ref} class="relative">
    <button type="button" class="field flex items-center gap-2 ${invalid ? 'field-error' : ''}" onClick=${() => { if (!open && sel) setView(sel); setOpen(!open) }}>
      <${Icon} n="cal" c="h-4 w-4 text-muted" />
      <span class=${sel ? '' : 'text-muted'}>${sel ? sel.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Elegir fecha'}</span>
    </button>
    <${Popover} open=${open} >
      <div class="flex items-center justify-between mb-2">
        <button type="button" class="icon-btn" aria-label="Mes anterior" onClick=${() => setView(new Date(y, m - 1, 1))}><${Icon} n="left" /></button>
        <span class="text-sm font-medium">${cap(view.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }))}</span>
        <button type="button" class="icon-btn" aria-label="Mes siguiente" onClick=${() => setView(new Date(y, m + 1, 1))}><${Icon} n="right" /></button>
      </div>
      <div class="grid grid-cols-7 text-center text-[11px] text-muted mb-1">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => html`<span>${d}</span>`)}</div>
      <div key=${y + '-' + m} class="grid grid-cols-7 gap-y-1 a-fade">
        ${cells.map((d) => {
          const iso = toISO(d), on = value === iso, inM = d.getMonth() === m
          return html`<button key=${iso} type="button" onClick=${() => { onChange(iso); setOpen(false) }}
            class="h-9 rounded-full text-sm transition ${on ? 'bg-ink text-bg font-semibold' : iso === today ? 'text-accent font-semibold hover:bg-ink/5' : inM ? 'hover:bg-ink/5' : 'text-muted/50 hover:bg-ink/5'}">${d.getDate()}</button>`
        })}
      </div>
    <//></div>`
}

export function TimePicker({ value, onChange, invalid }) {
  const [open, setOpen] = useState(false), [text, setText] = useState(value || ''), ref = useRef(), typing = useRef(false)
  useOutside(ref, () => setOpen(false))
  useEffect(() => { if (!typing.current) setText(value || '') }, [value])
  const [hh, mm] = value ? value.split(':') : ['', '']
  const pick = (a, b) => { typing.current = false; onChange(`${a || '09'}:${b || '00'}`) }
  const fmt = (raw, del) => {
    let d = raw.replace(/\D/g, '')
    if (d[0] > '2') d = '0' + d // "9" → "09"
    if (d.length >= 2 && Number(d.slice(0, 2)) > 23) d = '23' + d.slice(2)
    if (d.length >= 3 && d[2] > '5') d = d.slice(0, 2) + '0' + d.slice(2) // minutos 0-59
    d = d.slice(0, 4)
    return d.length > 2 ? d.slice(0, 2) + ':' + d.slice(2) : d.length === 2 && !del ? d + ':' : d
  }
  const input = (e) => { typing.current = true; const t = fmt(e.target.value, !!e.inputType?.startsWith('delete')); setText(t); onChange(t.length === 5 ? t : '') }
  const blur = () => {
    typing.current = false
    const d = text.replace(/\D/g, ''); if (!d) return
    const t = d.slice(0, 2).padStart(2, '0') + ':' + (d.slice(2) + '00').slice(0, 2)
    setText(t); onChange(t)
  }
  const col = (items, cur, f) => html`<div class="h-44 overflow-y-auto flex-1 flex flex-col gap-0.5 pr-1">
    ${items.map((i) => html`<button key=${i} type="button" onClick=${() => f(i)} class="h-9 shrink-0 rounded-lg text-sm transition ${i === cur ? 'bg-ink text-bg font-semibold' : 'hover:bg-ink/5'}">${i}</button>`)}</div>`
  const p2 = (n) => String(n).padStart(2, '0')
  return html`<div ref=${ref} class="relative">
    <div class="field flex items-center gap-1 !p-0 !pl-3.5 !pr-1 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 ${invalid ? 'field-error' : ''}">
      <input class="flex-1 min-w-0 h-full bg-transparent outline-none text-sm placeholder:text-muted" inputmode="numeric" autocomplete="off" maxlength="5"
        placeholder="HH:MM" aria-label="Hora" value=${text} onInput=${input} onBlur=${blur} />
      <button type="button" class="icon-btn !h-8 !w-8" aria-label="Elegir hora" onClick=${() => setOpen(!open)}><${Icon} n="clock" c="h-4 w-4" /></button>
    </div>
    <${Popover} open=${open}><div class="flex gap-2">
      ${col(Array.from({ length: 24 }, (_, i) => p2(i)), hh, (v) => pick(v, mm))}
      ${col(Array.from({ length: 12 }, (_, i) => p2(i * 5)), mm, (v) => pick(hh, v))}
    </div><//></div>`
}

export const EmptyState = ({ icon, title, text, action }) => html`<div class="card py-16 px-6 flex flex-col items-center text-center a-up">
  <div class="h-12 w-12 rounded-full bg-ink/5 grid place-items-center text-muted mb-4"><${Icon} n=${icon} c="h-6 w-6" /></div>
  <h3 class="font-semibold">${title}</h3>${text && html`<p class="text-sm text-muted mt-1 max-w-sm">${text}</p>`}${action && html`<div class="mt-5">${action}</div>`}</div>`
export const ErrorNote = ({ children }) => html`<div class="card !border-bad/30 text-sm text-bad px-4 py-3">${children}</div>`
