import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { readFileSync } from 'node:fs';
import { loadEnv, type Plugin } from 'vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
	version: string;
};

/**
 * Production builds (PUBLIC_BACKEND=supabase) must not ship local-demo code: the PGlite backend (its
 * chunk + ~16 MB of WASM/data that the service worker would precache, and the dev seed with the demo
 * accounts) and the `src/lib/dev/*` helpers. `backend()` already drops the dead branch, but the bundler
 * would still emit those files, so imports of them from the rest of the app resolve to empty stubs.
 * DECISIONS.md D-032 / D-034; `pnpm check:bundle --production` guards the result.
 */
function stubLocalOnly(backend: string): Plugin {
	const LOCAL_ONLY = [
		{ dir: '/src/lib/services/driver/local/', code: 'export const localBackend = undefined;' },
		{ dir: '/src/lib/dev/', code: 'export default function DevOnly() {}' }
	];
	const PREFIX = '\0ta3lim-local-only:';
	const norm = (p: string) => p.replaceAll(String.fromCharCode(92), '/'); // Windows separators
	return {
		name: 'ta3lim-stub-local-only',
		enforce: 'pre',
		async resolveId(source, importer, options) {
			if (backend !== 'supabase' || !importer || !/dev\/|driver\/local/.test(source)) return null;
			const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
			if (!resolved || resolved.external) return null;
			const id = norm(resolved.id);
			const from = norm(importer);
			const i = LOCAL_ONLY.findIndex(({ dir }) => id.includes(dir) && !from.includes(dir));
			return i === -1 ? null : PREFIX + i;
		},
		load(id) {
			return id.startsWith(PREFIX)
				? (LOCAL_ONLY[Number(id.slice(PREFIX.length))]?.code ?? null)
				: null;
		}
	};
}

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), 'PUBLIC_');
	const backend = (process.env.PUBLIC_BACKEND ?? env.PUBLIC_BACKEND ?? 'local').trim();
	return {
		plugins: [
			stubLocalOnly(backend),
			sveltekit({
				compilerOptions: {
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				// SPA: one static bundle wrapped by Capacitor (Android/TV), Tauri (Windows) and served as PWA.
				adapter: adapter({ fallback: 'index.html', pages: 'build', assets: 'build' }),
				serviceWorker: { register: false }
			})
		],
		define: { __APP_VERSION__: JSON.stringify(pkg.version) },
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
	};
});
