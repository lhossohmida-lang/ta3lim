import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// SPA: one static bundle wrapped by Capacitor (Android/TV), Tauri (Windows) and served as PWA.
			adapter: adapter({ fallback: '200.html', pages: 'build', assets: 'build' }),
			serviceWorker: { register: false }
		})
	],
	optimizeDeps: {
		// PGlite ships WASM + data files; pre-bundling breaks their relative URLs.
		exclude: ['@electric-sql/pglite']
	},
	worker: { format: 'es' },
	build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
	server: { port: 5173, strictPort: false },
	test: {
		expect: { requireAssertions: true },
		environment: 'node',
		include: ['tests/unit/**/*.test.ts', 'tests/db/**/*.test.ts', 'src/**/*.test.ts'],
		testTimeout: 60_000,
		hookTimeout: 120_000,
		pool: 'forks'
	}
});
