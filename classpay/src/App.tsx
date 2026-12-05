import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { Layout } from './components/Layout'
import { Spinner } from './components/ui'
import Login from './pages/Login'
import Classes from './pages/Classes'
import ClassDetail from './pages/ClassDetail'
import ListDetail from './pages/ListDetail'

export default function App() {
  const { session, loading } = useAuth()
  if (loading) return <div className="min-h-screen grid place-items-center"><Spinner className="h-6 w-6" /></div>
  if (!session) return <Login />
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Classes />} />
          <Route path="clase/:classId" element={<ClassDetail />} />
          <Route path="clase/:classId/lista/:listId" element={<ListDetail />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
