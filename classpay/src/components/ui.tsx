import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { format, parseISO, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay, addMonths } from 'date-fns'
import { es } from 'date-fns/locale'
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Loader2 } from 'lucide-react'

const ease = [0.16, 1, 0.3, 1] as const

export function useOutside(ref: RefObject<HTMLElement>, cb: () => void) {
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) cb() }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  })
}

export const Spinner = ({ className = 'h-5 w-5' }: { className?: string }) => <Loader2 className={`${className} animate-spin text-muted`} />

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center p-4 bg-black/30 backdrop-blur-sm" onMouseDown={onClose}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          <motion.div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}
            className={`card w-full ${wide ? 'max-w-xl' : 'max-w-md'} max-h-[92vh] overflow-y-auto p-6 shadow-2xl`}
            initial={{ opacity: 0, scale: 0.96, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: 6 }} transition={{ duration: 0.25, ease }}>
            <h2 className="text-lg font-semibold tracking-tight mb-5">{title}</h2>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-muted mb-1.5">{label}</label>
      {children}
      <AnimatePresence>
        {error && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="text-xs text-bad mt-1.5">{error}</motion.p>}
      </AnimatePresence>
    </div>
  )
}

function Popover({ open, children, className = '' }: { open: boolean; children: ReactNode; className?: string }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.98 }} transition={{ duration: 0.16, ease }}
          className={`absolute z-30 mt-2 card shadow-xl p-3 ${className}`}>{children}</motion.div>
      )}
    </AnimatePresence>
  )
}

export function Select<T extends string>({ value, onChange, options, invalid }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: ReactNode }[]; invalid?: boolean }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, () => setOpen(false))
  const cur = options.find((o) => o.value === value)
  return (
    <div ref={ref} className="relative">
      <button type="button" className={`field flex items-center gap-2 ${invalid ? 'field-error' : ''}`} onClick={() => setOpen(!open)}>
        {cur?.icon}<span className="flex-1">{cur?.label}</span>
        <ChevronDown className={`h-4 w-4 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <Popover open={open} className="left-0 right-0 !p-1.5">
        {options.map((o) => (
          <button key={o.value} type="button" onClick={() => { onChange(o.value); setOpen(false) }}
            className="w-full flex items-center gap-2 px-3 h-10 rounded-lg text-sm hover:bg-ink/5 transition">
            {o.icon}<span className="flex-1 text-left">{o.label}</span>{o.value === value && <Check className="h-4 w-4 text-accent" />}
          </button>
        ))}
      </Popover>
    </div>
  )
}

export function DatePicker({ value, onChange, placeholder = 'Elegir fecha', invalid }: { value: string; onChange: (v: string) => void; placeholder?: string; invalid?: boolean }) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => (value ? parseISO(value) : new Date()))
  const [dir, setDir] = useState(1)
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, () => setOpen(false))
  const sel = value ? parseISO(value) : null
  const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(view), { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(view), { weekStartsOn: 1 }) })
  const go = (n: number) => { setDir(n); setView(addMonths(view, n)) }
  return (
    <div ref={ref} className="relative">
      <button type="button" className={`field flex items-center gap-2 ${invalid ? 'field-error' : ''}`} onClick={() => { if (!open && sel) setView(sel); setOpen(!open) }}>
        <CalendarDays className="h-4 w-4 text-muted" />
        <span className={sel ? '' : 'text-muted'}>{sel ? format(sel, "d 'de' MMMM yyyy", { locale: es }) : placeholder}</span>
      </button>
      <Popover open={open} className="left-0 w-[19rem] max-w-[calc(100vw-3rem)]">
        <div className="flex items-center justify-between mb-2">
          <button type="button" className="icon-btn" aria-label="Mes anterior" onClick={() => go(-1)}><ChevronLeft className="h-4 w-4" /></button>
          <span className="text-sm font-medium capitalize">{format(view, 'MMMM yyyy', { locale: es })}</span>
          <button type="button" className="icon-btn" aria-label="Mes siguiente" onClick={() => go(1)}><ChevronRight className="h-4 w-4" /></button>
        </div>
        <div className="grid grid-cols-7 text-center text-[11px] text-muted mb-1">{['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => <span key={d}>{d}</span>)}</div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={format(view, 'yyyy-MM')} className="grid grid-cols-7 gap-y-1" initial={{ opacity: 0, x: 14 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 * dir }} transition={{ duration: 0.15 }}>
            {days.map((d) => {
              const on = sel && isSameDay(d, sel)
              return (
                <button key={d.toISOString()} type="button" onClick={() => { onChange(format(d, 'yyyy-MM-dd')); setOpen(false) }}
                  className={`h-9 rounded-full text-sm transition ${on ? 'bg-ink text-bg font-semibold' : isSameDay(d, new Date()) ? 'text-accent font-semibold hover:bg-ink/5' : isSameMonth(d, view) ? 'hover:bg-ink/5' : 'text-muted/50 hover:bg-ink/5'}`}>
                  {format(d, 'd')}
                </button>
              )
            })}
          </motion.div>
        </AnimatePresence>
      </Popover>
    </div>
  )
}

export function TimePicker({ value, onChange, invalid }: { value: string; onChange: (v: string) => void; invalid?: boolean }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, () => setOpen(false))
  const [h, m] = value ? value.split(':') : ['', '']
  const set = (nh: string, nm: string) => onChange(`${nh || '09'}:${nm || '00'}`)
  const col = (items: string[], cur: string, pick: (v: string) => void) => (
    <div className="h-48 overflow-y-auto flex-1 flex flex-col gap-0.5 pr-1">
      {items.map((i) => (
        <button key={i} type="button" onClick={() => pick(i)} className={`h-9 shrink-0 rounded-lg text-sm transition ${i === cur ? 'bg-ink text-bg font-semibold' : 'hover:bg-ink/5'}`}>{i}</button>
      ))}
    </div>
  )
  return (
    <div ref={ref} className="relative">
      <button type="button" className={`field flex items-center gap-2 ${invalid ? 'field-error' : ''}`} onClick={() => setOpen(!open)}>
        <Clock className="h-4 w-4 text-muted" /><span className={value ? '' : 'text-muted'}>{value || 'Elegir hora'}</span>
      </button>
      <Popover open={open} className="left-0 w-48">
        <div className="flex gap-2">
          {col(Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')), h, (v) => set(v, m))}
          {col(Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0')), m, (v) => set(h, v))}
        </div>
      </Popover>
    </div>
  )
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card py-16 px-6 flex flex-col items-center text-center">
      <div className="h-12 w-12 rounded-full bg-ink/5 grid place-items-center text-muted mb-4">{icon}</div>
      <h3 className="font-semibold">{title}</h3>
      {text && <p className="text-sm text-muted mt-1 max-w-sm">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  )
}

export const ErrorNote = ({ children }: { children: ReactNode }) => (
  <div className="card border-bad/30 text-sm text-bad px-4 py-3">{children}</div>
)
