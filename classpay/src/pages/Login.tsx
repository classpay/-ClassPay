import { useState } from 'react'
import { motion } from 'framer-motion'
import { LogIn, Moon, Sun } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useTheme } from '../lib/theme'
import { configured } from '../lib/supabase'
import { Spinner } from '../components/ui'

export default function Login() {
  const { signIn } = useAuth()
  const { theme, toggle } = useTheme()
  const [busy, setBusy] = useState(false)
  return (
    <div className="min-h-screen grid place-items-center px-6">
      <button className="icon-btn fixed top-4 right-4" onClick={toggle} aria-label="Cambiar tema">
        {theme === 'dark' ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
      </button>
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} className="flex flex-col items-center text-center max-w-sm">
        <img src={`${import.meta.env.BASE_URL}logo-web.png`} alt="ClassPay" className="h-44 w-auto logo-chip" />
        <p className="text-muted mt-6">Controla los pagos de excursiones y actividades de tus clases, directamente desde Google Classroom.</p>
        <button className="btn-primary mt-8 h-12 px-6 w-full" disabled={busy || !configured} onClick={() => { setBusy(true); signIn().catch(() => setBusy(false)) }}>
          {busy ? <Spinner className="h-4 w-4 !text-bg" /> : <LogIn className="h-4 w-4" />}Continuar con Google
        </button>
        {!configured && <p className="text-xs text-bad mt-3">Faltan las variables VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY.</p>}
      </motion.div>
    </div>
  )
}
