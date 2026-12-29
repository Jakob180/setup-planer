import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// GitHub Pages liefert die Seite unter /setup-planer/ aus, nicht unter /.
export default defineConfig({
  base: '/setup-planer/',
  plugins: [react()],
  test: { include: ['tests/**/*.test.ts'] },
})
