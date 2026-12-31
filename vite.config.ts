import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom)[\\/]/,
            },
            {
              name: 'vendor-recharts',
              test: /[\\/]node_modules[\\/](recharts|d3-|victory-vendor)[\\/]/,
            },
            {
              name: 'vendor-xlsx',
              test: /[\\/]node_modules[\\/]xlsx[\\/]/,
            },
            {
              name: 'vendor-utils',
              test: /[\\/]node_modules[\\/](zod|date-fns|zustand|clsx|tailwind-merge|lucide-react)[\\/]/,
            },
          ],
        },
      },
    },
  },
});
