import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import { AuthProvider } from './lib/auth'
import { useAuth } from './lib/auth-context'
import { supabase } from './lib/supabase'
import AddSession from './pages/AddSession'
import Dashboard from './pages/Dashboard'
import Insights from './pages/Insights'
import Login from './pages/Login'
import Sessions from './pages/Sessions'
import Settings from './pages/Settings'
import SetupRequired from './pages/SetupRequired'

function AppRoutes() {
  const { session, loading } = useAuth()
  if (loading) return null
  if (!session) return <Login />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="sessions" element={<Sessions />} />
        <Route path="add" element={<AddSession />} />
        <Route path="insights" element={<Insights />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  if (!supabase) return <SetupRequired />
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}
