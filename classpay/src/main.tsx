import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
import App from './App'
import { AuthProvider } from './lib/auth'
import { ThemeProvider } from './lib/theme'
import { SaveProvider } from './lib/save'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider><SaveProvider><AuthProvider><App /></AuthProvider></SaveProvider></ThemeProvider>
  </React.StrictMode>,
)
