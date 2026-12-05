import { Link, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, Check, LogOut, Moon, Sun } from 'lucide-react'
import { useTheme } from '../lib/theme'
import { useAuth } from '../lib/auth'
import { useSave } from '../lib/save'
import { Spinner } from './ui'

function SaveIndicator() {
  const { status, message, retryLast } = useSave()
  return (
    <div className="text-xs text-muted min-w-[88px] flex justify-end" aria-live="polite">
      <AnimatePresence mode="wait">
        {status !== 'idle' && (
          <motion.span key={status} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-1.5">
            {status === 'saving' && <><Spinner className="h-3.5 w-3.5" />Guardando…</>}
            {status === 'saved' && <><Check className="h-3.5 w-3.5 text-good" />Guardado</>}
            {status === 'error' && (
              <button onClick={retryLast} title={message} className="inline-flex items-center gap-1.5 text-bad hover:underline">
                <AlertCircle className="h-3.5 w-3.5" />Error · Reintentar
              </button>
            )}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}

export function Layout() {
  const { theme, toggle } = useTheme()
  const { signOut } = useAuth()
  const { pathname } = useLocation()
  const base = import.meta.env.BASE_URL
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 backdrop-blur-xl bg-bg/80 border-b border-line">
        <div className="mx-auto max-w-5xl h-16 px-4 sm:px-6 flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2.5 mr-auto">
            <img src={`${base}logo-web.png`} alt="" className="h-10 w-auto logo-chip" />
            <span className="font-semibold tracking-tight text-lg">ClassPay</span>
          </Link>
          <SaveIndicator />
          <button className="icon-btn" onClick={toggle} aria-label="Cambiar tema">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={theme} initial={{ rotate: -60, opacity: 0, scale: 0.6 }} animate={{ rotate: 0, opacity: 1, scale: 1 }} exit={{ rotate: 60, opacity: 0, scale: 0.6 }} transition={{ duration: 0.2 }}>
                {theme === 'dark' ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
              </motion.span>
            </AnimatePresence>
          </button>
          <button className="icon-btn" onClick={signOut} aria-label="Cerrar sesión"><LogOut className="h-[18px] w-[18px]" /></button>
        </div>
      </header>
      <motion.main key={pathname} className="mx-auto max-w-5xl px-4 sm:px-6 py-8" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}>
        <Outlet />
      </motion.main>
    </div>
  )
}
