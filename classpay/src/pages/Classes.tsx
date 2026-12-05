import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChevronRight, GraduationCap, RefreshCw, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { syncClassroom } from '../lib/sync'
import { TokenError } from '../lib/classroom'
import { useDebounced, useRealtime } from '../lib/realtime'
import type { ClassRow } from '../lib/types'
import { EmptyState, ErrorNote, Spinner } from '../components/ui'

export default function Classes() {
  const { session, gtoken, connectClassroom, dropToken } = useAuth()
  const [classes, setClasses] = useState<ClassRow[] | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [synced, setSynced] = useState(false)
  const [error, setError] = useState('')
  const [expired, setExpired] = useState(false)
  const started = useRef(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('classes').select('id,google_course_id,name,section,students(count)').order('name')
    if (error) setError(error.message); else setClasses(data as ClassRow[])
  }, [])

  const sync = useCallback(async () => {
    if (!gtoken || !session) return
    setSyncing(true); setError('')
    try { await syncClassroom(gtoken, session.user.id); setExpired(false) }
    catch (e) {
      if (e instanceof TokenError) { dropToken(); setExpired(true) }
      else setError(e instanceof Error ? e.message : (e as { message?: string }).message ?? 'No se pudo sincronizar con Classroom')
    }
    await load(); setSyncing(false); setSynced(true)
  }, [gtoken, session, dropToken, load])

  useEffect(() => { void load() }, [load])
  useEffect(() => { if (gtoken && !started.current) { started.current = true; void sync() } }, [gtoken, sync])
  const reload = useDebounced(load)
  useRealtime('classes-page', [{ table: 'classes' }, { table: 'students' }], reload)

  if (classes === null) return <div className="grid place-items-center py-24"><Spinner className="h-6 w-6" /></div>

  if (classes.length === 0 && !gtoken && !syncing) {
    return (
      <EmptyState icon={<GraduationCap className="h-6 w-6" />} title={expired ? 'Reconecta Google Classroom' : 'Conecta Google Classroom'}
        text="Autoriza el acceso de solo lectura a tus clases y alumnos para empezar."
        action={<button className="btn-primary" onClick={connectClassroom}>Conectar Google Classroom</button>} />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Tus clases</h1>
          <p className="text-muted text-sm mt-1">Selecciona una clase para gestionar sus pagos.</p>
        </div>
        <button className="btn-ghost" disabled={syncing || !gtoken} onClick={sync} title={gtoken ? '' : 'Reconecta Classroom para sincronizar'}>
          <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} /><span className="hidden sm:inline">Sincronizar</span>
        </button>
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}
      {!gtoken && classes.length > 0 && (
        <div className="card px-4 py-3 text-sm flex items-center justify-between gap-3">
          <span className="text-muted">Para actualizar clases y alumnos, vuelve a conectar Classroom.</span>
          <button className="btn-ghost shrink-0" onClick={connectClassroom}>Reconectar</button>
        </div>
      )}

      {classes.length === 0 ? (
        syncing || !synced ? <div className="grid place-items-center py-16"><Spinner className="h-6 w-6" /></div> :
        <EmptyState icon={<GraduationCap className="h-6 w-6" />} title="No hay clases activas" text="Solo se muestran las clases en las que eres profesor." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((c, i) => (
            <motion.div key={c.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04, duration: 0.35 }}>
              <Link to={`/clase/${c.id}`} className="card p-5 flex flex-col gap-3 group transition hover:-translate-y-0.5 hover:border-accent/40">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold leading-snug">{c.name}</h2>
                  <ChevronRight className="h-4 w-4 text-muted shrink-0 mt-1 transition group-hover:translate-x-0.5" />
                </div>
                <div className="flex items-center gap-1.5 text-sm text-muted"><Users className="h-4 w-4" />{c.students[0]?.count ?? 0} alumnos</div>
                {c.section && <p className="text-xs text-muted">{c.section}</p>}
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
