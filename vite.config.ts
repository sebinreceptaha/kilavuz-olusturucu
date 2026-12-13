import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './', // GitHub Pages alt yolunda da calissin
  plugins: [react(), tailwindcss()],
})
