import { html, useState, useEffect, useRef, useMemo, useCallback, supabase, run, authStore, connectClassroom, dropToken, syncClassroom, TokenError,
  signIn, configOk, themeStore, toggleTheme, useRealtime, useDebounced, fdate, eur, parseISO } from './lib.js?v=5'
import { Icon, Spinner, Modal, Field, Select, DatePicker, TimePicker, EmptyState, ErrorNote } from './ui.js?v=5'

const errText = (e) => e?.message || 'Ha ocurrido un error inesperado'

// ============ LOGIN ============
export function Login() {
  const [busy, setBusy] = useState(false), dark = themeStore.use().dark
  return html`<div class="min-h-screen grid place-items-center px-6">
    <button class="icon-btn fixed top-4 right-4" onClick=${toggleTheme} aria-label="Cambiar tema"><${Icon} n=${dark ? 'moon' : 'sun'} c="h-[18px] w-[18px]" /></button>
    <div class="flex flex-col items-center text-center max-w-sm a-up">
      <img src="public/logo-web.png" alt="" class="h-44 w-auto" />
      <h1 class="text-4xl font-semibold tracking-tight mt-5">ClassPay</h1>
      <p class="text-muted mt-3">Controla los pagos de excursiones y actividades de tus clases, directamente desde Google Classroom.</p>
      <button class="btn-primary mt-8 h-12 px-6 w-full" disabled=${busy || !configOk} onClick=${() => { setBusy(true); signIn().catch(() => setBusy(false)) }}>
        ${busy ? html`<${Spinner} c="h-4 w-4" />` : html`<${Icon} n="login" />`}Continuar con Google</button>
      ${!configOk && html`<p class="text-xs text-bad mt-3">La URL de Supabase en config.js no es válida. Cópiala desde Supabase → Project Settings → API.</p>`}
    </div></div>`
}

// ============ CLASES ============
export function Classes() {
  const { session, gtoken } = authStore.use()
  const [classes, setClasses] = useState(null), [syncing, setSyncing] = useState(false), [synced, setSynced] = useState(false)
  const [error, setError] = useState(''), [expired, setExpired] = useState(false), started = useRef(false)

  const load = useCallback(async () => {
    const c = await supabase.from('classes').select('id,classroom_id,name').order('name')
    if (c.error) { setError('Base de datos: ' + c.error.message); setClasses((p) => p ?? []); return }
    const st = await supabase.from('students').select('class_id').eq('is_active', true), n = {}
    ;(st.data || []).forEach((x) => { n[x.class_id] = (n[x.class_id] || 0) + 1 })
    setError(''); setClasses(c.data.map((x) => ({ ...x, students: [{ count: n[x.id] || 0 }] })))
  }, [])
  const sync = async () => {
    const t = authStore.get().gtoken
    if (!t || !session) return
    setSyncing(true); setError('')
    try { await syncClassroom(t, session.user.id); setExpired(false) }
    catch (e) { if (e instanceof TokenError) { dropToken(); setExpired(true) } else setError(errText(e)) }
    await load(); setSyncing(false); setSynced(true)
  }
  useEffect(() => { load() }, [])
  useEffect(() => { if (gtoken && session && !started.current) { started.current = true; sync() } }, [gtoken, session])
  const reload = useDebounced(load)
  useRealtime('classes-page', [{ table: 'classes' }, { table: 'students' }], reload)

  if (classes === null) return html`<div class="grid place-items-center py-24"><${Spinner} c="h-6 w-6" /></div>`
  if (classes.length === 0 && !gtoken && !syncing)
    return html`<${EmptyState} icon="cap" title=${expired ? 'Reconecta Google Classroom' : 'Conecta Google Classroom'}
      text="Autoriza el acceso de solo lectura a tus clases y alumnos para empezar."
      action=${html`<button class="btn-primary" onClick=${connectClassroom}>Conectar Google Classroom</button>`} />`
  return html`<div class="space-y-6">
    <div class="flex items-end justify-between gap-4">
      <div><h1 class="text-3xl font-semibold tracking-tight">Tus clases</h1><p class="text-muted text-sm mt-1">Selecciona una clase para gestionar sus pagos.</p></div>
      <button class="btn-ghost" disabled=${syncing || !gtoken} onClick=${sync}><${Icon} n="refresh" c="h-4 w-4 ${syncing ? 'a-spin' : ''}" /><span class="hidden sm:inline">Sincronizar</span></button>
    </div>
    ${error && html`<${ErrorNote}>${error}<//>`}
    ${!gtoken && classes.length > 0 && html`<div class="card px-4 py-3 text-sm flex items-center justify-between gap-3">
      <span class="text-muted">Para actualizar clases y alumnos, vuelve a conectar Classroom.</span><button class="btn-ghost shrink-0" onClick=${connectClassroom}>Reconectar</button></div>`}
    ${classes.length === 0
      ? (syncing || !synced ? html`<div class="grid place-items-center py-16"><${Spinner} c="h-6 w-6" /></div>`
        : html`<${EmptyState} icon="cap" title="No hay clases activas" text="Solo se muestran las clases en las que eres profesor y que están activas." action=${html`<button class="btn-primary" onClick=${connectClassroom}>Reconectar Classroom</button>`} />`)
      : html`<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">${classes.map((c, i) => html`
        <a key=${c.id} href=${'#/clase/' + c.id} style=${'animation-delay:' + i * 40 + 'ms'} class="card p-5 flex flex-col gap-3 group transition hover:-translate-y-0.5 hover:border-accent/40 a-up">
          <div class="flex items-start justify-between gap-2"><h2 class="font-semibold leading-snug">${c.name}</h2>
            <${Icon} n="right" c="h-4 w-4 text-muted mt-1 transition group-hover:translate-x-0.5" /></div>
          <div class="flex items-center gap-1.5 text-sm text-muted"><${Icon} n="users" />${c.students?.[0]?.count ?? 0} alumnos</div>
          ${c.section && html`<p class="text-xs text-muted">${c.section}</p>`}</a>`)}</div>`}
  </div>`
}

// ============ LISTAS DE UNA CLASE ============
function status(l) {
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const open = l.payment_entries.filter((e) => e.status !== 'paid').length
  if (parseISO(l.activity_date) < today) return ['Realizada', 'text-muted bg-ink/5']
  if (l.payment_entries.length && !open) return ['Todo pagado', 'text-good bg-good/10']
  if (parseISO(l.due_date) < today) return ['Plazo vencido', 'text-bad bg-bad/10']
  return ['Abierta', 'text-accent bg-accent/10']
}

export function ClassDetail({ classId }) {
  const [name, setName] = useState(''), [lists, setLists] = useState(null), [error, setError] = useState('')
  const [modal, setModal] = useState({ open: false, list: null }), [del, setDel] = useState(null), [delBusy, setDelBusy] = useState(false)
  const load = useCallback(async () => {
    const [c, l] = await Promise.all([
      supabase.from('classes').select('name').eq('id', classId).maybeSingle(),
      supabase.from('payment_lists').select('*').eq('class_id', classId).order('activity_date', { ascending: false })])
    if (l.error) return setError(l.error.message)
    let ent = []
    if (l.data.length) {
      const e = await supabase.from('payment_entries').select('payment_list_id,status').in('payment_list_id', l.data.map((x) => x.id))
      if (e.error) return setError(e.error.message)
      ent = e.data
    }
    setName(c.data?.name ?? ''); setLists(l.data.map((x) => ({ ...x, payment_entries: ent.filter((e) => e.payment_list_id === x.id) })))
  }, [classId])
  useEffect(() => { load() }, [classId])
  const reload = useDebounced(load)
  useRealtime('lists-' + classId, [{ table: 'payment_lists', filter: 'class_id=eq.' + classId }, { table: 'payment_entries' }], reload)

  const confirmDelete = async () => {
    setDelBusy(true)
    await run(() => supabase.from('payment_entries').delete().eq('payment_list_id', del.id))
    const r = await run(() => supabase.from('payment_lists').delete().eq('id', del.id))
    setDelBusy(false)
    if (r.ok) { setLists((p) => p.filter((x) => x.id !== del.id)); setDel(null) }
  }
  const newBtn = html`<button class="btn-primary" onClick=${() => setModal({ open: true, list: null })}><${Icon} n="plus" />Crear lista</button>`
  return html`<div class="space-y-6">
    <a href="#/" class="inline-flex items-center gap-1 text-sm text-muted hover:text-ink transition"><${Icon} n="left" />Clases</a>
    <div class="flex items-end justify-between gap-4"><div><p class="text-sm text-muted">${name}</p><h1 class="text-3xl font-semibold tracking-tight">Listas de pagos</h1></div>
      ${lists?.length > 0 && newBtn}</div>
    ${error && html`<${ErrorNote}>${error}<//>`}
    ${lists === null && !error ? html`<div class="grid place-items-center py-16"><${Spinner} c="h-6 w-6" /></div>`
      : lists?.length === 0 ? html`<${EmptyState} icon="wallet" title="Aún no hay listas" text="Crea una lista para una excursión o actividad y controla quién ha pagado." action=${newBtn} />`
      : html`<div class="grid gap-4 sm:grid-cols-2">${lists?.map((l, i) => {
        const [label, cls] = status(l), paid = l.payment_entries.filter((e) => e.status === 'paid').length, href = `#/clase/${classId}/lista/${l.id}`
        return html`<div key=${l.id} style=${'animation-delay:' + i * 40 + 'ms'} class="card p-5 transition hover:border-accent/40 a-up">
          <div class="flex items-start gap-2"><a href=${href} class="flex-1 min-w-0"><h2 class="font-semibold leading-snug truncate">${l.title}</h2></a>
            <span class="text-[11px] font-medium rounded-full px-2.5 py-1 shrink-0 ${cls}">${label}</span></div>
          <a href=${href} class="block mt-3 space-y-1.5 text-sm text-muted">
            <div class="flex items-center gap-2"><${Icon} n="cal" />${fdate(l.activity_date)} · ${l.activity_time.slice(0, 5)}<${Icon} n=${l.transport === 'bus' ? 'bus' : 'walk'} c="h-4 w-4 ml-1" /></div>
            <div><span class="text-ink font-medium">${eur(l.price)}</span> por alumno · límite ${fdate(l.due_date)}</div>
            <div>${paid} de ${l.payment_entries.length} pagados</div></a>
          <div class="flex justify-end gap-1 mt-3 -mb-1">
            <button class="icon-btn" aria-label="Editar" onClick=${() => setModal({ open: true, list: l })}><${Icon} n="pencil" /></button>
            <button class="icon-btn hover:!text-bad" aria-label="Eliminar" onClick=${() => setDel(l)}><${Icon} n="trash" /></button></div></div>`
      })}</div>`}
    <${ListModal} open=${modal.open} initial=${modal.list} classId=${classId} onClose=${() => setModal((m) => ({ ...m, open: false }))} onDone=${load} />
    <${Modal} open=${!!del} onClose=${() => setDel(null)} title="Eliminar lista" footer=${html`<div class="flex justify-end gap-2"><button class="btn-ghost" onClick=${() => setDel(null)} disabled=${delBusy}>Cancelar</button>
        <button class="btn-danger" onClick=${confirmDelete} disabled=${delBusy}>${delBusy && html`<${Spinner} c="h-4 w-4" />`}Eliminar</button></div>`}>
      <p class="text-sm text-muted">Se eliminará «${del?.title}» junto con todos los pagos y notas de sus alumnos. Esta acción no se puede deshacer.</p><//>
  </div>`
}

// ============ MODAL CREAR / EDITAR LISTA ============
const EMPTY = { title: '', due_date: '', price: '', transport: 'bus', activity_date: '', activity_time: '' }
function ListModal({ open, onClose, classId, initial, onDone }) {
  const base = useRef(null), [f, setF] = useState(EMPTY), [err, setErr] = useState({}), [busy, setBusy] = useState(false), [fail, setFail] = useState('')
  useEffect(() => {
    if (!open) return
    setErr({}); setFail(''); setBusy(false)
    const init = initial ? { title: initial.title, due_date: initial.due_date, price: String(initial.price), transport: initial.transport, activity_date: initial.activity_date, activity_time: initial.activity_time.slice(0, 5) } : EMPTY; base.current = JSON.stringify(init); setF(init)
  }, [open, initial])
  const set = (k, v) => { setF((p) => ({ ...p, [k]: v })); setErr((p) => ({ ...p, [k]: '' })) }

  const submit = async () => {
    const e = {}, price = Number(f.price.replace(',', '.'))
    if (!f.title.trim()) e.title = 'Escribe el título de la actividad'
    if (!f.due_date) e.due_date = 'Elige la fecha límite de pago'
    if (!f.price.trim() || !isFinite(price) || price < 0) e.price = 'Introduce un precio válido'
    if (!f.activity_date) e.activity_date = 'Elige la fecha de la actividad'
    if (!f.activity_time) e.activity_time = 'Elige la hora'
    setErr(e); if (Object.keys(e).length) return
    setBusy(true); setFail('')
    const uid = authStore.get().session?.user.id
    const row = { title: f.title.trim(), due_date: f.due_date, price, transport: f.transport, activity_date: f.activity_date, activity_time: f.activity_time }
    if (initial) {
      const r = await run(() => supabase.from('payment_lists').update(row).eq('id', initial.id))
      if (!r.ok) { setBusy(false); return setFail('No se pudo guardar. Inténtalo de nuevo.') }
    } else {
      const r = await run(() => supabase.from('payment_lists').insert({ ...row, class_id: classId, user_id: uid }).select('id').single())
      if (!r.ok || !r.data?.id) { setBusy(false); return setFail('No se pudo crear la lista. Inténtalo de nuevo.') }
      const { data: students } = await supabase.from('students').select('id').eq('class_id', classId).eq('is_active', true)
      if (students?.length) { // un registro de pago por alumno
        const r2 = await run(() => supabase.from('payment_entries').insert(students.map((s) => ({ user_id: uid, payment_list_id: r.data.id, student_id: s.id }))))
        if (!r2.ok) { setBusy(false); onDone(); return setFail('La lista se creó, pero falló el registro de alumnos. Ábrela para completarlo.') }
      }
    }
    setBusy(false); onDone(); onClose()
  }
  const inv = (k) => (err[k] ? 'field-error' : '')
  const dirty = open && base.current !== null && JSON.stringify(f) !== base.current
  const footer = html`${fail && html`<p class="text-sm text-bad mb-3">${fail}</p>`}
    <div class="flex justify-end gap-2"><button class="btn-ghost" onClick=${onClose} disabled=${busy}>Cancelar</button>
      <button class="btn-primary" onClick=${submit} disabled=${busy}>${busy && html`<${Spinner} c="h-4 w-4" />`}${initial ? 'Guardar cambios' : 'Crear lista'}</button></div>`
  return html`<${Modal} open=${open} onClose=${onClose} title=${initial ? 'Editar lista' : 'Nueva lista de pagos'} size="xl" dirty=${dirty} footer=${footer}>
    <div class="space-y-4">
      <${Field} label="Título de la actividad" error=${err.title}><input class="field ${inv('title')}" value=${f.title} onInput=${(e) => set('title', e.target.value)} placeholder="Excursión al museo" /><//>
      <div class="grid sm:grid-cols-2 gap-4">
        <${Field} label="Precio por alumno (€)" error=${err.price}><input class="field ${inv('price')}" inputmode="decimal" value=${f.price} onInput=${(e) => set('price', e.target.value)} placeholder="12,50" /><//>
        <${Field} label="Fecha límite de pago" error=${err.due_date}><${DatePicker} value=${f.due_date} onChange=${(v) => set('due_date', v)} invalid=${!!err.due_date} /><//>
        <${Field} label="Fecha de la actividad" error=${err.activity_date}><${DatePicker} value=${f.activity_date} onChange=${(v) => set('activity_date', v)} invalid=${!!err.activity_date} /><//>
        <${Field} label="Hora de la actividad" error=${err.activity_time}><${TimePicker} value=${f.activity_time} onChange=${(v) => set('activity_time', v)} invalid=${!!err.activity_time} /><//>
      </div>
      <${Field} label="Transporte"><${Select} value=${f.transport} onChange=${(v) => set('transport', v)} options=${[{ value: 'bus', label: 'Autobús', icon: 'bus' }, { value: 'walking', label: 'Andando', icon: 'walk' }]} /><//>
    </div><//>`
}

// ============ TABLA DE ALUMNOS ============
const Box = ({ checked, tone, label, onClick }) => html`<button role="checkbox" aria-checked=${checked} aria-label=${label} onClick=${onClick}
  class="h-6 w-6 rounded-full border grid place-items-center transition active:scale-90 ${checked ? (tone === 'good' ? 'bg-good border-good' : 'bg-bad border-bad') : 'border-ink/20 hover:border-muted'}">
  ${checked && html`<span class="text-white a-tick"><${Icon} n=${tone === 'good' ? 'check' : 'x'} c="h-3.5 w-3.5" sw=${3} /></span>`}</button>`

export function ListDetail({ classId, listId }) {
  const [list, setList] = useState(null), [students, setStudents] = useState([]), [entries, setEntries] = useState({}), [error, setError] = useState(''), [noteFor, setNoteFor] = useState(null), [pop, setPop] = useState({ open: false, kind: 'paid' })
  const load = useCallback(async () => {
    const l = await supabase.from('payment_lists').select('*').eq('id', listId).maybeSingle()
    if (l.error || !l.data) return setError(l.error?.message || 'La lista no existe o no tienes acceso.')
    const [s, e] = await Promise.all([
      supabase.from('students').select('id,class_id,full_name,roster_position').eq('class_id', l.data.class_id).eq('is_active', true).order('roster_position'),
      supabase.from('payment_entries').select('id,payment_list_id,student_id,status,note').eq('payment_list_id', listId)])
    if (s.error || e.error) return setError((s.error || e.error).message)
    let rows = e.data
    const have = new Set(rows.map((r) => r.student_id)), missing = s.data.filter((x) => !have.has(x.id))
    if (missing.length) { // alumnos nuevos tras sincronizar
      const ins = await supabase.from('payment_entries').insert(missing.map((m) => ({ user_id: authStore.get().session?.user.id, payment_list_id: listId, student_id: m.id }))).select('id,payment_list_id,student_id,status,note')
      if (!ins.error && ins.data) rows = [...rows, ...ins.data]
    }
    setList(l.data); setStudents(s.data); setEntries(Object.fromEntries(rows.map((r) => [r.student_id, r])))
  }, [listId])
  useEffect(() => { load() }, [listId])
  useRealtime('entries-' + listId, [{ table: 'payment_entries', filter: 'payment_list_id=eq.' + listId }, { table: 'payment_lists', filter: 'id=eq.' + listId }, { table: 'students' }], (p) => {
    if (p.table === 'payment_entries' && p.new?.student_id) setEntries((c) => ({ ...c, [p.new.student_id]: { ...c[p.new.student_id], ...p.new } }))
    else load()
  })

  const patch = async (sid, changes) => {
    const cur = entries[sid]; if (!cur) return false
    setEntries((p) => ({ ...p, [sid]: { ...cur, ...changes } })) // optimista
    const r = await run(() => supabase.from('payment_entries').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', cur.id))
    if (!r.ok) setEntries((p) => ({ ...p, [sid]: cur })) // revierte si no se pudo guardar
    return r.ok
  }
  const toggle = (sid, target) => patch(sid, { status: entries[sid]?.status === target ? 'pending' : target })
  const stats = useMemo(() => { const v = Object.values(entries); return { paid: v.filter((e) => e.status === 'paid').length, unpaid: v.filter((e) => e.status === 'unpaid').length, pending: v.filter((e) => e.status === 'pending').length } }, [entries])

  if (error) return html`<${ErrorNote}>${error}<//>`
  if (!list) return html`<div class="grid place-items-center py-24"><${Spinner} c="h-6 w-6" /></div>`
  const ns = students.find((s) => s.id === noteFor)
  const LABEL = { paid: 'Pagado', pending: 'Pendiente', unpaid: 'No pagado' }
  const people = students.filter((s) => (entries[s.id]?.status || 'pending') === pop.kind)
  return html`<div class="space-y-6">
    <a href=${'#/clase/' + classId} class="inline-flex items-center gap-1 text-sm text-muted hover:text-ink transition"><${Icon} n="left" />Listas de pagos</a>
    <div><h1 class="text-3xl font-semibold tracking-tight">${list.title}</h1>
      <p class="text-sm text-muted mt-1">${fdate(list.activity_date)} · ${list.activity_time.slice(0, 5)} · ${eur(list.price)} por alumno · límite ${fdate(list.due_date)}</p></div>
    <div class="grid grid-cols-3 gap-3">${[['paid', 'Pagado', stats.paid, 'text-good'], ['pending', 'Pendiente', stats.pending, 'text-ink'], ['unpaid', 'No pagado', stats.unpaid, 'text-bad']].map(([k, l, n, c]) =>
      html`<button key=${k} onClick=${() => setPop({ open: true, kind: k })} class="card px-4 py-3 text-left transition hover:-translate-y-0.5 hover:border-accent/40 active:scale-[.98]">
        <div class="flex items-center justify-between text-xs text-muted">${l}<${Icon} n="right" c="h-3.5 w-3.5" /></div><div class="text-2xl font-semibold ${c}">${n}</div></button>`)}</div>
    <p class="text-sm text-muted -mt-2">Recaudado: <span class="text-ink font-medium">${eur(stats.paid * list.price)}</span> de ${eur(students.length * list.price)}</p>
    <div class="card overflow-hidden"><div class="overflow-x-auto"><table class="w-full text-sm">
      <thead><tr class="text-left text-xs text-muted border-b border-line"><th class="font-medium px-4 py-3">Alumno</th><th class="font-medium px-2 py-3 text-center w-14">Notas</th>
        <th class="font-medium px-2 py-3 text-center w-16 sm:w-24">Pagado</th><th class="font-medium px-2 sm:px-4 py-3 text-center w-16 sm:w-24">No pagado</th></tr></thead>
      <tbody>${students.map((s) => { const e = entries[s.id], has = !!e?.note?.trim()
        return html`<tr key=${s.id} class="border-b border-line last:border-0 hover:bg-ink/[.02] transition">
          <td class="px-4 py-2.5 font-medium">${s.full_name}</td>
          <td class="px-2 text-center"><button class="icon-btn mx-auto relative ${has ? '!text-accent' : ''}" aria-label=${'Notas de ' + s.full_name} onClick=${() => setNoteFor(s.id)}>
            <${Icon} n="note" />${has && html`<span class="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-accent"></span>`}</button></td>
          <td class="px-2"><div class="flex justify-center"><${Box} checked=${e?.status === 'paid'} tone="good" label="Pagado" onClick=${() => toggle(s.id, 'paid')} /></div></td>
          <td class="px-2 sm:px-4"><div class="flex justify-center"><${Box} checked=${e?.status === 'unpaid'} tone="bad" label="No pagado" onClick=${() => toggle(s.id, 'unpaid')} /></div></td></tr>` })}</tbody>
    </table></div>
    ${students.length === 0 && html`<p class="text-center text-sm text-muted py-12">Esta clase no tiene alumnos sincronizados.</p>`}</div>
    <${Modal} open=${pop.open} onClose=${() => setPop((p) => ({ ...p, open: false }))} title=${LABEL[pop.kind] + ' · ' + people.length + (people.length === 1 ? ' alumno' : ' alumnos')}
      footer=${html`<div class="flex justify-end"><button class="btn-primary" onClick=${() => setPop((p) => ({ ...p, open: false }))}>Cerrar</button></div>`}>
      ${people.length === 0 ? html`<p class="text-sm text-muted py-6 text-center">No hay alumnos en este estado.</p>`
        : html`<ul class="divide-y divide-line">${people.map((s, i) => html`<li key=${s.id} class="flex items-center gap-3 py-2.5 text-sm">
          <span class="w-6 text-xs text-muted tabular-nums">${i + 1}</span><span class="flex-1 font-medium">${s.full_name}</span>
          ${entries[s.id]?.note?.trim() && html`<span class="text-accent" title="Tiene notas"><${Icon} n="note" /></span>`}</li>`)}</ul>`}<//>
    <${NotesModal} open=${!!noteFor} name=${ns?.full_name || ''} initial=${noteFor ? entries[noteFor]?.note || '' : ''}
      onSave=${(v) => (noteFor ? patch(noteFor, { note: v }) : true)} onClose=${() => setNoteFor(null)} />
  </div>`
}

function NotesModal({ open, name, initial, onSave, onClose }) {
  const [text, setText] = useState(''), timer = useRef(), dirty = useRef(false), latest = useRef('')
  useEffect(() => { if (open) { setText(initial); latest.current = initial; dirty.current = false } }, [open])
  const flush = () => { clearTimeout(timer.current); if (dirty.current) { dirty.current = false; onSave(latest.current) } }
  const change = (v) => { setText(v); latest.current = v; dirty.current = true; clearTimeout(timer.current); timer.current = setTimeout(flush, 600) }
  const close = () => { flush(); onClose() }
  return html`<${Modal} open=${open} onClose=${close} title=${'Notas · ' + name}
    footer=${html`<div class="flex items-center justify-between"><span class="text-xs text-muted">Se guarda automáticamente</span><button class="btn-primary" onClick=${close}>Hecho</button></div>`}>
    <textarea class="field !h-40 py-3 resize-none" value=${text} onInput=${(e) => change(e.target.value)} placeholder="Escribe una nota sobre este alumno para esta actividad…"></textarea><//>`
}
