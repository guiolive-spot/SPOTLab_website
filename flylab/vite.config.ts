import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// base relativa: funciona em GitHub Pages (subpasta), servidor da UNICAMP ou qualquer hospedagem estática
export default defineConfig({
  base: './',
  plugins: [react()],
});
