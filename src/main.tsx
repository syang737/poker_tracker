import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { installGlobalErrorLogging, log } from './lib/log'

installGlobalErrorLogging()
log('info', 'app.start', { supabaseConfigured: !!import.meta.env.VITE_SUPABASE_URL })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
