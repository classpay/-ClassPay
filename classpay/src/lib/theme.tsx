import { createContext, useContext, useState, type ReactNode } from 'react'

type Theme = 'light' | 'dark'
const Ctx = createContext<{ theme: Theme; toggle: () => void }>(null!)
export const useTheme = () => useContext(Ctx)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'))
  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    const el = document.documentElement
    el.classList.add('theme-anim')
    el.classList.toggle('dark', next === 'dark')
    setTimeout(() => el.classList.remove('theme-anim'), 450)
    try { localStorage.setItem('classpay.theme', next) } catch { /* solo preferencia visual */ }
    setTheme(next)
  }
  return <Ctx.Provider value={{ theme, toggle }}>{children}</Ctx.Provider>
}
