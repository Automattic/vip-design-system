import react from '@vitejs/plugin-react-swc';
import { defineConfig } from 'vite';

// A plain app build, as a product would configure it. Deliberately not the
// repository's vite.config.ts, which builds the library itself.
export default defineConfig({
	root: import.meta.dirname,
	plugins: [react()],
	build: { outDir: 'dist', emptyOutDir: true },
});
