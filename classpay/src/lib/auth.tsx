import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { CLASSROOM_SCOPES } from './classroom'

const TOKEN_KEY = 'classpay.gtoken' // solo el token de Google de la sesión actual; los datos viven en Supabase
interface Ctx {
  session: Session | null; loading: boolean; gtoken: string | null
  signIn: () => Promise<void>; connectClassroom: () => Promise<void>; signOut: () => Promise<void>; dropToken: () => void
}
const AuthCtx = createContext<Ctx>(null!)
export const useAuth = () => useContext(AuthCtx)

const redirectTo = () => window.location.origin + import.meta.env.BASE_URL

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [gtoken, setGtoken] = useState<string | null>(() => sessionStorage.getItem(TOKEN_KEY))

  useEffect(() => {
    const take = (s: Session | null) => {
      setSession(s)
      if (s?.provider_token) { sessionStorage.setItem(TOKEN_KEY, s.provider_token); setGtoken(s.provider_token) }
    }
    supabase.auth.getSession().then(({ data }) => { take(data.session); setLoading(false) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { take(s); setLoading(false) })
    return () => data.subscription.unsubscribe()
  }, [])

  const dropToken = () => { sessionStorage.removeItem(TOKEN_KEY); setGtoken(null) }
  const oauth = (extra: object) => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectTo(), ...extra } }).then(() => {})

  const value: Ctx = {
    session, loading, gtoken, dropToken,
    signIn: () => oauth({}),
    connectClassroom: () => oauth({ scopes: CLASSROOM_SCOPES, queryParams: { access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true' } }),
    signOut: async () => { dropToken(); await supabase.auth.signOut() },
  }
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}
