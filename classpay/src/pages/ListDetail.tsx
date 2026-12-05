import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check as CheckIcon, ChevronLeft, StickyNote, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useSave } from '../lib/save'
import { useRealtime } from '../lib/realtime'
import type { Entry, PaymentList, Status, StudentRow } from '../lib/types'
import { ErrorNote, Modal, Spinner } from '../components/ui'
import { eur, fdate } from './ClassDetail'

function Box({ checked, tone, label, onClick }: { checked: boolean; tone: 'good' | 'bad'; label: string; onClick: () => void }) {
  const on = tone === 'good' ? 'bg-good border-good' : 'bg-bad border-bad'
  return (
    <button role="checkbox" aria-checked={checked} aria-label={label} onClick={onClick}
      className={`h-6 w-6 rounded-full border grid place-items-center transition active:scale-90 ${checked ? on : 'border-line hover:border-muted bg-transparent'}`}>
      <AnimatePresence>
        {checked && (
          <motion.span initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.3, opacity: 0 }} transition={{ duration: 0.15 }} className="text-white">
            {tone === 'good' ? <CheckIcon className="h-3.5 w-3.5" strokeWidth={3} /> : <X className="h-3.5 w-3.5" strokeWidth={3} />}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  )
}

export default function ListDetail() {
  const { classId = '', listId = '' } = useParams()
  const { run } = useSave()
  const [list, setList] = useState<PaymentList | null>(null)
  const [students, setStudents] = useState<StudentRow[]>([])
  const [entries, setEntries] = useState<Record<string, Entry>>({}) // por student_id
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [noteFor, setNoteFor] = useState<string | null>(null)

  const load = useCallback(async () => {
    const l = await supabase.from('payment_lists').select('*').eq('id', listId).maybeSingle()
    if (l.error || !l.data) return setError(l.error?.message ?? 'La lista no existe o no tienes acceso.')
    const [s, e] = await Promise.all([
      supabase.from('students').select('id,class_id,full_name,position').eq('class_id', l.data.class_id).order('position'),
      supabase.from('payment_entries').select('id,list_id,student_id,status,notes').eq('list_id', listId),
    ])
    if (s.error || e.error) return setError((s.error ?? e.error)!.message)
    let rows = e.data as Entry[]
    const have = new Set(rows.map((r) => r.student_id))
    const missing = (s.data as StudentRow[]).filter((x) => !have.has(x.id))
    if (missing.length) { // alumnos nuevos tras una sincronización
      const ins = await supabase.from('payment_entries').upsert(missing.map((m) => ({ list_id: listId, student_id: m.id })), { onConflict: 'list_id,student_id', ignoreDuplicates: true }).select('id,list_id,student_id,status,notes')
      if (!ins.error && ins.data) rows = [...rows, ...(ins.data as Entry[])]
    }
    setList(l.data as PaymentList); setStudents(s.data as StudentRow[])
    setEntries(Object.fromEntries(rows.map((r) => [r.student_id, r]))); setLoaded(true)
  }, [listId])

  useEffect(() => { void load() }, [load])

  useRealtime(`entries-${listId}`, [{ table: 'payment_entries', filter: `list_id=eq.${listId}` }, { table: 'payment_lists', filter: `id=eq.${listId}` }, { table: 'students' }], (p) => {
    if (p.table === 'payment_entries' && p.new?.student_id) setEntries((cur) => ({ ...cur, [p.new.student_id]: { ...cur[p.new.student_id], ...p.new } }))
    else void load()
  })

  const patch = async (studentId: string, changes: Partial<Pick<Entry, 'status' | 'notes'>>) => {
    const cur = entries[studentId]
    if (!cur) return false
    setEntries((p) => ({ ...p, [studentId]: { ...cur, ...changes } })) // optimista
    const r = await run(() => supabase.from('payment_entries').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', cur.id))
    if (!r.ok) setEntries((p) => ({ ...p, [studentId]: cur })) // revierte si no se pudo guardar
    return r.ok
  }
  const toggle = (sid: string, target: Status) => patch(sid, { status: entries[sid]?.status === target ? 'pending' : target })

  const stats = useMemo(() => {
    const v = Object.values(entries)
    const paid = v.filter((e) => e.status === 'paid').length
    return { paid, unpaid: v.filter((e) => e.status === 'unpaid').length, pending: v.filter((e) => e.status === 'pending').length }
  }, [entries])

  if (error) return <ErrorNote>{error}</ErrorNote>
  if (!loaded || !list) return <div className="grid place-items-center py-24"><Spinner className="h-6 w-6" /></div>

  const noteStudent = students.find((s) => s.id === noteFor)
  return (
    <div className="space-y-6">
      <Link to={`/clase/${classId}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink transition"><ChevronLeft className="h-4 w-4" />Listas de pagos</Link>
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{list.title}</h1>
        <p className="text-sm text-muted mt-1">{fdate(list.activity_date)} · {list.activity_time.slice(0, 5)} · {eur(list.price)} por alumno · límite {fdate(list.due_date)}</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[['Pagado', stats.paid, 'text-good'], ['Pendiente', stats.pending, 'text-ink'], ['No pagado', stats.unpaid, 'text-bad']].map(([l, n, c]) => (
          <div key={l as string} className="card px-4 py-3"><div className="text-xs text-muted">{l}</div><div className={`text-2xl font-semibold ${c}`}>{n}</div></div>
        ))}
      </div>
      <p className="text-sm text-muted -mt-2">Recaudado: <span className="text-ink font-medium">{eur(stats.paid * list.price)}</span> de {eur(students.length * list.price)}</p>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted border-b border-line">
                <th className="font-medium px-4 py-3">Alumno</th>
                <th className="font-medium px-2 py-3 text-center w-14">Notas</th>
                <th className="font-medium px-2 py-3 text-center w-16 sm:w-24">Pagado</th>
                <th className="font-medium px-2 sm:px-4 py-3 text-center w-16 sm:w-24">No pagado</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const e = entries[s.id]
                const has = !!e?.notes?.trim()
                return (
                  <tr key={s.id} className="border-b border-line last:border-0 hover:bg-ink/[.02] transition">
                    <td className="px-4 py-2.5 font-medium">{s.full_name}</td>
                    <td className="px-2 text-center">
                      <button className={`icon-btn mx-auto relative ${has ? '!text-accent' : ''}`} aria-label={`Notas de ${s.full_name}`} onClick={() => setNoteFor(s.id)}>
                        <StickyNote className="h-4 w-4" />{has && <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-accent" />}
                      </button>
                    </td>
                    <td className="px-2"><div className="flex justify-center"><Box checked={e?.status === 'paid'} tone="good" label="Pagado" onClick={() => toggle(s.id, 'paid')} /></div></td>
                    <td className="px-2 sm:px-4"><div className="flex justify-center"><Box checked={e?.status === 'unpaid'} tone="bad" label="No pagado" onClick={() => toggle(s.id, 'unpaid')} /></div></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {students.length === 0 && <p className="text-center text-sm text-muted py-12">Esta clase no tiene alumnos sincronizados.</p>}
      </div>

      <NotesModal open={!!noteFor} name={noteStudent?.full_name ?? ''} initial={noteFor ? entries[noteFor]?.notes ?? '' : ''}
        onSave={(v) => noteFor ? patch(noteFor, { notes: v }) : Promise.resolve(true)} onClose={() => setNoteFor(null)} />
    </div>
  )
}

function NotesModal({ open, name, initial, onSave, onClose }: { open: boolean; name: string; initial: string; onSave: (v: string) => Promise<boolean>; onClose: () => void }) {
  const [text, setText] = useState('')
  const timer = useRef<number>()
  const dirty = useRef(false)
  const latest = useRef('')
  useEffect(() => { if (open) { setText(initial); latest.current = initial; dirty.current = false } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const flush = () => { clearTimeout(timer.current); if (dirty.current) { dirty.current = false; void onSave(latest.current) } }
  const change = (v: string) => { setText(v); latest.current = v; dirty.current = true; clearTimeout(timer.current); timer.current = window.setTimeout(flush, 600) }
  const close = () => { flush(); onClose() }

  return (
    <Modal open={open} onClose={close} title={`Notas · ${name}`}>
      <textarea className="field !h-40 py-3 resize-none" value={text} onChange={(e) => change(e.target.value)} placeholder="Escribe una nota sobre este alumno para esta actividad…" autoFocus />
      <div className="flex items-center justify-between mt-4">
        <span className="text-xs text-muted">Se guarda automáticamente</span>
        <button className="btn-primary" onClick={close}>Hecho</button>
      </div>
    </Modal>
  )
}
