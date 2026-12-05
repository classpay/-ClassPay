import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// VITE_BASE = ruta del repo en GitHub Pages (p. ej. "/-ClassPay/"). En local queda "/".
export default defineConfig({ base: process.env.VITE_BASE || '/', plugins: [react()] })
