import { useEffect, useState } from 'react'
import { Bus, Footprints } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useSave } from '../lib/save'
import type { PaymentList, Transport } from '../lib/types'
import { DatePicker, Field, Modal, Select, Spinner, TimePicker } from './ui'

interface Form { title: string; due_date: string; price: string; transport: Transport; activity_date: string; activity_time: string }
const empty: Form = { title: '', due_date: '', price: '', transport: 'bus', activity_date: '', activity_time: '' }

export default function ListModal({ open, onClose, classId, initial, onDone }: { open: boolean; onClose: () => void; classId: string; initial?: PaymentList | null; onDone: () => void }) {
  const { run } = useSave()
  const [f, setF] = useState<Form>(empty)
  const [err, setErr] = useState<Partial<Record<keyof Form, string>>>({})
  const [busy, setBusy] = useState(false)
  const [fail, setFail] = useState('')

  useEffect(() => {
    if (!open) return
    setErr({}); setFail(''); setBusy(false)
    setF(initial ? { title: initial.title, due_date: initial.due_date, price: String(initial.price), transport: initial.transport, activity_date: initial.activity_date, activity_time: initial.activity_time.slice(0, 5) } : empty)
  }, [open, initial])

  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF((p) => ({ ...p, [k]: v })); setErr((p) => ({ ...p, [k]: undefined })) }

  const submit = async () => {
    const e: typeof err = {}
    const price = Number(f.price.replace(',', '.'))
    if (!f.title.trim()) e.title = 'Escribe el título de la actividad'
    if (!f.due_date) e.due_date = 'Elige la fecha límite de pago'
    if (!f.price.trim() || !isFinite(price) || price < 0) e.price = 'Introduce un precio válido'
    if (!f.activity_date) e.activity_date = 'Elige la fecha de la actividad'
    if (!f.activity_time) e.activity_time = 'Elige la hora'
    setErr(e)
    if (Object.keys(e).length) return
    setBusy(true); setFail('')
    const row = { title: f.title.trim(), due_date: f.due_date, price, transport: f.transport, activity_date: f.activity_date, activity_time: f.activity_time }

    if (initial) {
      const r = await run(() => supabase.from('payment_lists').update(row).eq('id', initial.id))
      if (!r.ok) { setBusy(false); return setFail('No se pudo guardar. Inténtalo de nuevo.') }
    } else {
      const r = await run(() => supabase.from('payment_lists').insert({ ...row, class_id: classId }).select('id').single())
      const listId = (r.data as { id: string } | null)?.id
      if (!r.ok || !listId) { setBusy(false); return setFail('No se pudo crear la lista. Inténtalo de nuevo.') }
      // Un registro de pago por cada alumno de la clase.
      const { data: students } = await supabase.from('students').select('id').eq('class_id', classId)
      if (students?.length) {
        const r2 = await run(() => supabase.from('payment_entries').upsert(students.map((s) => ({ list_id: listId, student_id: s.id })), { onConflict: 'list_id,student_id', ignoreDuplicates: true }))
        if (!r2.ok) { setBusy(false); onDone(); return setFail('La lista se creó, pero falló el registro de alumnos. Ábrela para completarlo.') }
      }
    }
    setBusy(false); onDone(); onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Editar lista' : 'Nueva lista de pagos'} wide>
      <div className="space-y-4">
        <Field label="Título de la actividad" error={err.title}>
          <input className={`field ${err.title ? 'field-error' : ''}`} value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="Excursión al museo" autoFocus />
        </Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Precio por alumno (€)" error={err.price}>
            <input className={`field ${err.price ? 'field-error' : ''}`} inputMode="decimal" value={f.price} onChange={(e) => set('price', e.target.value)} placeholder="12,50" />
          </Field>
          <Field label="Fecha límite de pago" error={err.due_date}><DatePicker value={f.due_date} onChange={(v) => set('due_date', v)} invalid={!!err.due_date} /></Field>
          <Field label="Fecha de la actividad" error={err.activity_date}><DatePicker value={f.activity_date} onChange={(v) => set('activity_date', v)} invalid={!!err.activity_date} /></Field>
          <Field label="Hora de la actividad" error={err.activity_time}><TimePicker value={f.activity_time} onChange={(v) => set('activity_time', v)} invalid={!!err.activity_time} /></Field>
        </div>
        <Field label="Transporte">
          <Select<Transport> value={f.transport} onChange={(v) => set('transport', v)} options={[
            { value: 'bus', label: 'Autobús', icon: <Bus className="h-4 w-4 text-muted" /> },
            { value: 'walking', label: 'Andando', icon: <Footprints className="h-4 w-4 text-muted" /> },
          ]} />
        </Field>
        {fail && <p className="text-sm text-bad">{fail}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button className="btn-ghost" onClick={onClose} disabled={busy}>Cancelar</button>
          <button className="btn-primary" onClick={submit} disabled={busy}>{busy && <Spinner className="h-4 w-4 !text-bg" />}{initial ? 'Guardar cambios' : 'Crear lista'}</button>
        </div>
      </div>
    </Modal>
  )
}
