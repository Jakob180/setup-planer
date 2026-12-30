import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// GitHub Pages liefert die Seite unter /setup-planer/ aus, nicht unter /.
export default defineConfig({
  base: '/setup-planer/',
  plugins: [react()],
  // Einige Tests rechnen Hunderte Setups durch. Auf einem ausgelasteten Rechner reichen die üblichen 5 Sekunden nicht.
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
})
