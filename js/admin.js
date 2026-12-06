import { html, useState, useEffect, useRef, useMemo, supabase, run } from './lib.js?v=5'
import { Icon, Spinner, Modal } from './ui.js?v=5'

// Solo decide si se escucha la tecla K. NO es una protección: el código y los permisos se validan en Supabase.
export const ADMIN_EMAIL = 'mgmotero@gmail.com'

export function AdminGate() {
  const [stage, setStage] = useState('closed') // closed | code | panel
  useEffect(() => {
    const f = (e) => {
      if (e.key.toLowerCase() !== 'k' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      const t = e.target
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return
      if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return // solo ordenador
      e.preventDefault(); setStage((s) => (s === 'closed' ? 'code' : s))
    }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])
  const closePanel = () => { setStage('closed'); supabase.rpc('admin_end_session') }
  return html`<${CodeModal} open=${stage === 'code'} onClose=${() => setStage('closed')} onOk=${() => setStage('panel')} />
    <${Panel} open=${stage === 'panel'} onClose=${closePanel} onExpired=${() => setStage('code')} />`
}

function CodeModal({ open, onClose, onOk }) {
  const [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [shake, setShake] = useState(0), input = useRef()
  useEffect(() => { if (open) { setCode(''); setErr(''); setBusy(false); setTimeout(() => input.current?.focus(), 120) } }, [open])
  const submit = async (c) => {
    setBusy(true); setErr('')
    const { data, error } = await supabase.rpc('admin_verify_code', { p_code: c })
    setBusy(false)
    if (error) { setErr('No se pudo comprobar el código. Inténtalo de nuevo.'); setCode(''); return }
    if (data?.ok) return onOk()
    setShake((n) => n + 1); setCode('')
    setErr(data?.error === 'locked' ? `Demasiados intentos. Prueba de nuevo en ${Math.max(1, Math.ceil(data.retry_after / 60))} min.`
      : data?.error === 'invalid' ? `Código incorrecto. Te quedan ${data.remaining} ${data.remaining === 1 ? 'intento' : 'intentos'}.`
      : data?.error === 'not_configured' ? 'El código de acceso aún no está configurado en el servidor.' : 'Acceso no permitido.')
    setTimeout(() => input.current?.focus(), 50)
  }
  const change = (e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); setCode(v); setErr(''); if (v.length === 6 && !busy) submit(v) }
  return html`<${Modal} open=${open} onClose=${onClose} title="Acceso restringido">
    <p class="text-sm text-muted mb-5">Introduce el código de 6 dígitos.</p>
    <div key=${shake} class=${shake ? 'a-shake' : ''}>
      <input ref=${input} type="password" inputmode="numeric" autocomplete="off" maxlength="6" aria-label="Código de acceso" disabled=${busy} value=${code} onInput=${change}
        class="field !h-14 text-center text-2xl tracking-[.5em] ${err ? 'field-error' : ''}" placeholder="••••••" />
    </div>
    <div class="h-5 mt-3 text-sm text-center">${busy ? html`<${Spinner} c="h-4 w-4 inline" />` : err && html`<span class="text-bad a-fade">${err}</span>`}</div><//>`
}

const fmt = (t) => (t ? new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')

function PlanSwitch({ plan, onChange }) {
  return html`<div class="inline-flex p-0.5 rounded-xl bg-ink/5 text-xs font-medium shrink-0 self-start sm:self-center" role="radiogroup" aria-label="Plan">
    ${[['standard', 'Standard'], ['premium', 'Premium']].map(([k, l]) => html`<button key=${k} role="radio" aria-checked=${plan === k} onClick=${() => onChange(k)}
      class="px-3.5 h-8 rounded-[10px] transition ${plan === k ? 'bg-card shadow-sm ' + (k === 'premium' ? 'text-accent' : 'text-ink') : 'text-muted hover:text-ink'}">${l}</button>`)}</div>`
}

function Panel({ open, onClose, onExpired }) {
  const [users, setUsers] = useState(null), [q, setQ] = useState(''), [err, setErr] = useState('')
  useEffect(() => {
    if (!open) return
    setUsers(null); setErr(''); setQ('')
    supabase.rpc('admin_list_users').then(({ data, error }) => {
      if (error) return /no_session/.test(error.message) ? onExpired() : setErr(error.message)
      setUsers(data)
    })
  }, [open])
  const setPlan = async (u, plan) => {
    if (u.plan === plan) return
    const prev = u.plan, upd = (pl) => setUsers((l) => l.map((x) => (x.id === u.id ? { ...x, plan: pl } : x)))
    upd(plan)
    const r = await run(() => supabase.rpc('admin_set_plan', { p_user: u.id, p_plan: plan }))
    if (!r.ok) upd(prev)
  }
  const shown = useMemo(() => (users || []).filter((u) => `${u.full_name || ''} ${u.email}`.toLowerCase().includes(q.trim().toLowerCase())), [users, q])
  const premium = (users || []).filter((u) => u.plan === 'premium').length
  return html`<${Modal} open=${open} onClose=${onClose} size="3xl" title="Panel de administración"
    footer=${html`<div class="flex justify-end"><button class="btn-primary" onClick=${onClose}>Cerrar panel</button></div>`}>
    ${err && html`<div class="card !border-bad/30 text-sm text-bad px-4 py-3 mb-4">${err}</div>`}
    ${users === null && !err ? html`<div class="grid place-items-center py-16"><${Spinner} c="h-6 w-6" /></div>` : users && html`
      <div class="grid grid-cols-3 gap-3 mb-4">${[['Usuarios', users.length], ['Standard', users.length - premium], ['Premium', premium]].map(([l, n]) =>
        html`<div class="card px-4 py-3"><div class="text-xs text-muted">${l}</div><div class="text-2xl font-semibold">${n}</div></div>`)}</div>
      <input class="field mb-2" placeholder="Buscar por nombre o correo" value=${q} onInput=${(e) => setQ(e.target.value)} />
      ${shown.length === 0 ? html`<p class="text-sm text-muted text-center py-10">No hay usuarios que coincidan.</p>` : html`<ul class="divide-y divide-line">${shown.map((u) => html`
        <li key=${u.id} class="py-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
          <div class="flex items-center gap-3 flex-1 min-w-0">
            ${u.avatar_url ? html`<img src=${u.avatar_url} alt="" referrerpolicy="no-referrer" class="h-10 w-10 rounded-full object-cover shrink-0" />`
              : html`<div class="h-10 w-10 rounded-full bg-accent/15 text-accent grid place-items-center font-semibold shrink-0">${(u.full_name || u.email || '?').charAt(0).toUpperCase()}</div>`}
            <div class="min-w-0"><div class="font-medium truncate">${u.full_name || 'Sin nombre'}</div><div class="text-xs text-muted truncate">${u.email}</div>
              <div class="text-xs text-muted mt-0.5">Alta ${fmt(u.created_at)} · Último acceso ${fmt(u.last_sign_in_at)} · ${u.classes_count} clases · ${u.lists_count} listas</div></div>
          </div>
          <${PlanSwitch} plan=${u.plan} onChange=${(p) => setPlan(u, p)} /></li>`)}</ul>`}`}<//>`
}
