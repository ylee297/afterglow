import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Lets a test read global.css as text (`?raw`); Vitest returns '' for CSS by default.
  test: { css: true },
})
