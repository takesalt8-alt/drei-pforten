import { readdirSync, statSync } from 'node:fs';
import { defineConfig } from 'vite';

const dir = new URL('./public/models/', import.meta.url);
const sizes = Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.bin')).map((f) => [f.slice(0, -4), statSync(new URL(f, dir)).size]));

export default defineConfig({
  base: './',
  define: { __MODEL_SIZES__: JSON.stringify(sizes) },
  // Schriften landen direkt in der CSS-Datei, damit das Spiel auch in eingebetteten Seiten vollständig ist
  build: { target: 'es2022', chunkSizeWarningLimit: 1500, assetsInlineLimit: 40000, rolldownOptions: { output: { entryFileNames: 'assets/spiel.js', assetFileNames: 'assets/spiel[extname]' } } },
  server: { host: true },
});
