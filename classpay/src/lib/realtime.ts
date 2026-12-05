import { useEffect, useRef } from 'react'
import { supabase } from './supabase'

// Suscripción Realtime (RLS filtra los eventos: solo llegan los del usuario).
export function useRealtime(name: string, subs: { table: string; filter?: string }[], onEvent: (payload: any) => void) {
  const cb = useRef(onEvent)
  cb.current = onEvent
  useEffect(() => {
    let ch: any = supabase.channel(name)
    for (const s of subs) ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: s.table, ...(s.filter ? { filter: s.filter } : {}) }, (p: any) => cb.current(p))
    ch.subscribe()
    return () => { supabase.removeChannel(ch) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name])
}

export function useDebounced(fn: () => void, ms = 400) {
  const t = useRef<number>()
  return () => { clearTimeout(t.current); t.current = window.setTimeout(fn, ms) }
}
