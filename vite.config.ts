import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: { watch: { ignored: ["**/android/**"] } },
  test: { include: ['tests/**/*.spec.ts'] },
})
