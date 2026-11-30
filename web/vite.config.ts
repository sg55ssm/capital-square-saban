import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks: (id) =>
          id.includes('node_modules/three') ? 'three' : id.includes('@react-three') ? 'r3f' : undefined,
      },
    },
  },
})
