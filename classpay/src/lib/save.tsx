import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

type S = 'idle' | 'saving' | 'saved' | 'error'
type Res<T> = { data?: T | null; error: { message: string } | null }
interface Ctx {
  status: S; message: string
  run: <T>(fn: () => PromiseLike<Res<T>>) => Promise<{ ok: boolean; data: T | null }>
  retryLast: () => void
}
const SaveCtx = createContext<Ctx>(null!)
export const useSave = () => useContext(SaveCtx)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function SaveProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<S>('idle')
  const [message, setMessage] = useState('')
  const pending = useRef(0)
  const failed = useRef<null | (() => PromiseLike<Res<unknown>>)>(null)
  const timer = useRef<number>()

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (pending.current > 0) e.preventDefault() }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [])

  const run = useCallback(async <T,>(fn: () => PromiseLike<Res<T>>) => {
    pending.current++; clearTimeout(timer.current); setStatus('saving')
    let last = ''
    for (let i = 0; i < 4; i++) {
      if (!navigator.onLine) await new Promise<void>((r) => window.addEventListener('online', () => r(), { once: true }))
      try {
        const res = await fn()
        if (!res.error) {
          if (--pending.current === 0) { setStatus('saved'); timer.current = window.setTimeout(() => setStatus('idle'), 1800) }
          return { ok: true, data: res.data ?? null }
        }
        last = res.error.message
      } catch (e) { last = e instanceof Error ? e.message : 'Sin conexión' }
      await sleep(500 * 2 ** i)
    }
    pending.current--; failed.current = fn as () => PromiseLike<Res<unknown>>
    setMessage(last); setStatus('error')
    return { ok: false, data: null }
  }, [])

  const retryLast = () => { const f = failed.current; if (f) { failed.current = null; void run(f) } }
  return <SaveCtx.Provider value={{ status, message, run, retryLast }}>{children}</SaveCtx.Provider>
}
