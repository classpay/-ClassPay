import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Bus, CalendarDays, ChevronLeft, Footprints, Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import { format, isBefore, parseISO, startOfDay } from 'date-fns'
import { es } from 'date-fns/locale'
import { supabase } from '../lib/supabase'
import { useSave } from '../lib/save'
import { useDebounced, useRealtime } from '../lib/realtime'
import type { PaymentList } from '../lib/types'
import { EmptyState, ErrorNote, Modal, Spinner } from '../components/ui'
import ListModal from '../components/ListModal'

type L = PaymentList & { payment_entries: { status: string }[] }
export const eur = (n: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n)
export const fdate = (d: string) => format(parseISO(d), "d MMM yyyy", { locale: es })

function activityStatus(l: L) {
  const today = startOfDay(new Date())
  const pending = l.payment_entries.filter((e) => e.status !== 'paid').length
  if (isBefore(parseISO(l.activity_date), today)) return { label: 'Realizada', cls: 'text-muted bg-ink/5' }
  if (l.payment_entries.length > 0 && pending === 0) return { label: 'Todo pagado', cls: 'text-good bg-good/10' }
  if (isBefore(parseISO(l.due_date), today)) return { label: 'Plazo vencido', cls: 'text-bad bg-bad/10' }
  return { label: 'Abierta', cls: 'text-accent bg-accent/10' }
}

export default function ClassDetail() {
  const { classId = '' } = useParams()
  const { run } = useSave()
  const [name, setName] = useState('')
  const [lists, setLists] = useState<L[] | null>(null)
  const [error, setError] = useState('')
  const [modal, setModal] = useState<{ open: boolean; list: PaymentList | null }>({ open: false, list: null })
  const [del, setDel] = useState<L | null>(null)
  const [delBusy, setDelBusy] = useState(false)

  const load = useCallback(async () => {
    const [c, l] = await Promise.all([
      supabase.from('classes').select('name').eq('id', classId).maybeSingle(),
      supabase.from('payment_lists').select('*, payment_entries(status)').eq('class_id', classId).order('activity_date', { ascending: false }),
    ])
    if (l.error) return setError(l.error.message)
    setName(c.data?.name ?? ''); setLists(l.data as L[])
  }, [classId])

  useEffect(() => { void load() }, [load])
  const reload = useDebounced(load)
  useRealtime(`lists-${classId}`, [{ table: 'payment_lists', filter: `class_id=eq.${classId}` }, { table: 'payment_entries' }], reload)

  const confirmDelete = async () => {
    if (!del) return
    setDelBusy(true)
    await run(() => supabase.from('payment_entries').delete().eq('list_id', del.id))
    const r = await run(() => supabase.from('payment_lists').delete().eq('id', del.id))
    setDelBusy(false)
    if (r.ok) { setLists((p) => p?.filter((x) => x.id !== del.id) ?? p); setDel(null) }
  }

  const newBtn = <button className="btn-primary" onClick={() => setModal({ open: true, list: null })}><Plus className="h-4 w-4" />Crear lista</button>

  return (
    <div className="space-y-6">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink transition"><ChevronLeft className="h-4 w-4" />Clases</Link>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{name}</p>
          <h1 className="text-3xl font-semibold tracking-tight">Listas de pagos</h1>
        </div>
        {lists && lists.length > 0 && newBtn}
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}
      {lists === null && !error ? <div className="grid place-items-center py-16"><Spinner className="h-6 w-6" /></div> :
        lists && lists.length === 0 ? <EmptyState icon={<Wallet className="h-6 w-6" />} title="Aún no hay listas" text="Crea una lista para una excursión o actividad y controla quién ha pagado." action={newBtn} /> : (
        <div className="grid gap-4 sm:grid-cols-2">
          {lists?.map((l, i) => {
            const st = activityStatus(l)
            const paid = l.payment_entries.filter((e) => e.status === 'paid').length
            return (
              <motion.div key={l.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="card p-5 group transition hover:border-accent/40">
                <div className="flex items-start gap-2">
                  <Link to={`/clase/${classId}/lista/${l.id}`} className="flex-1 min-w-0">
                    <h2 className="font-semibold leading-snug truncate">{l.title}</h2>
                  </Link>
                  <span className={`text-[11px] font-medium rounded-full px-2.5 py-1 shrink-0 ${st.cls}`}>{st.label}</span>
                </div>
                <Link to={`/clase/${classId}/lista/${l.id}`} className="block mt-3 space-y-1.5 text-sm text-muted">
                  <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4" />{fdate(l.activity_date)} · {l.activity_time.slice(0, 5)}
                    {l.transport === 'bus' ? <Bus className="h-4 w-4 ml-1" /> : <Footprints className="h-4 w-4 ml-1" />}</div>
                  <div><span className="text-ink font-medium">{eur(l.price)}</span> por alumno · límite {fdate(l.due_date)}</div>
                  <div>{paid} de {l.payment_entries.length} pagados</div>
                </Link>
                <div className="flex justify-end gap-1 mt-3 -mb-1">
                  <button className="icon-btn" aria-label="Editar" onClick={() => setModal({ open: true, list: l })}><Pencil className="h-4 w-4" /></button>
                  <button className="icon-btn hover:!text-bad" aria-label="Eliminar" onClick={() => setDel(l)}><Trash2 className="h-4 w-4" /></button>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}

      <ListModal open={modal.open} initial={modal.list} classId={classId} onClose={() => setModal((m) => ({ ...m, open: false }))} onDone={load} />
      <Modal open={!!del} onClose={() => setDel(null)} title="Eliminar lista">
        <p className="text-sm text-muted">Se eliminará «{del?.title}» junto con todos los pagos y notas de sus alumnos. Esta acción no se puede deshacer.</p>
        <div className="flex justify-end gap-2 mt-6">
          <button className="btn-ghost" onClick={() => setDel(null)} disabled={delBusy}>Cancelar</button>
          <button className="btn-danger" onClick={confirmDelete} disabled={delBusy}>{delBusy && <Spinner className="h-4 w-4 !text-white" />}Eliminar</button>
        </div>
      </Modal>
    </div>
  )
}
