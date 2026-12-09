import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalizedId = id.replace(/\\/g, '/');
          if (!normalizedId.includes('/node_modules/')) return;

          if (
            normalizedId.includes('/node_modules/react/') ||
            normalizedId.includes('/node_modules/react-dom/') ||
            normalizedId.includes('/node_modules/react-router-dom/') ||
            normalizedId.includes('/node_modules/react-router/') ||
            normalizedId.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (normalizedId.includes('/node_modules/recharts/') || normalizedId.includes('/node_modules/d3-')) {
            return 'vendor-charts';
          }
          if (normalizedId.includes('/node_modules/framer-motion/')) {
            return 'vendor-motion';
          }
          if (
            normalizedId.includes('/node_modules/leaflet/') ||
            normalizedId.includes('/node_modules/react-leaflet/')
          ) {
            return 'vendor-leaflet';
          }
          if (normalizedId.includes('/node_modules/lottie-')) {
            return 'vendor-lottie';
          }
          if (normalizedId.includes('/node_modules/lucide-react/')) {
            return 'vendor-icons';
          }
        },
      },
    },
  },
})
