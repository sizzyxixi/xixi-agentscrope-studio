import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
await build({
  configFile: false,
  root,
  publicDir: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  plugins: [react()],
  build: {
    outDir: 'public/operations-demo/ui',
    emptyOutDir: true,
    lib: { entry: 'components/operations/hero-selects.tsx', formats: ['iife'], name: 'OperationsHeroSelects', cssFileName: 'plugin-controls', fileName: () => 'hero-selects.js' },
  },
});
await copyFile(new URL('../node_modules/@heroui/styles/dist/heroui.min.css', import.meta.url), new URL('../public/operations-demo/ui/heroui.css', import.meta.url));
