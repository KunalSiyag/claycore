import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// One self-contained index.html. Chrome blocks module scripts on file:// origins, so a
// multi-file production build cannot be opened by double-clicking index.html.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { outDir: 'dist', chunkSizeWarningLimit: 4000 },
});
