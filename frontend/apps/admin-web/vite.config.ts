import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { adminElementPlus } from '../../build/admin-element-plus'
import { demoAccountDefinitions } from '../../build/demo-account-verifiers'

const envDir = fileURLToPath(new URL('../../', import.meta.url))

export default defineConfig(({ mode }) => ({
  plugins: [vue(), adminElementPlus()],
  envDir,
  define: demoAccountDefinitions(
    loadEnv(mode, envDir).VITE_APP_MODE === 'demo',
  ),
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
}))
