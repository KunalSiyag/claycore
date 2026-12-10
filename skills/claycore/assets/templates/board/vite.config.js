import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// One self-contained index.html, so the build opens straight from file:// (Chrome blocks
// module scripts on file:// origins).
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { outDir: 'dist', chunkSizeWarningLimit: 4000, target: 'es2022' },
});
