import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import { AuthProvider } from './lib/auth'
import { DataProvider } from './lib/data'
import { useAuth } from './lib/auth-context'
import { supabase } from './lib/supabase'
import AddSession from './pages/AddSession'
import Dashboard from './pages/Dashboard'
import EditSession from './pages/EditSession'
import Insights from './pages/Insights'
import Live from './pages/Live'
import Login from './pages/Login'
import Sessions from './pages/Sessions'
import Settings from './pages/Settings'
import SetupRequired from './pages/SetupRequired'
import Welcome from './pages/Welcome'
import ImportCsv from './pages/settings/ImportCsv'
import { StakesPage, VenuesPage } from './pages/settings/sections'

function AppRoutes() {
  const { session, loading } = useAuth()
  if (loading) return null
  if (!session) return <Login />

  return (
    <DataProvider>
    <Routes>
      <Route path="welcome" element={<Welcome />} />
      <Route path="welcome/import" element={<ImportCsv onboarding />} />
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="sessions" element={<Sessions />} />
        <Route path="sessions/:id" element={<EditSession />} />
        <Route path="add" element={<AddSession />} />
        <Route path="live" element={<Live />} />
        <Route path="insights" element={<Insights />} />
        <Route path="settings" element={<Settings />} />
        <Route path="settings/venues" element={<VenuesPage />} />
        <Route path="settings/stakes" element={<StakesPage />} />
        <Route path="settings/import" element={<ImportCsv />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
    </DataProvider>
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
