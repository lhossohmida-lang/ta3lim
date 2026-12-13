import { defineConfig } from '@playwright/test';

/**
 * E2E against the production build served by `scripts/serve-static.mjs` (D-033), using the LOCAL backend
 * (PGlite in the browser running the real migrations + dev seed) — no keys required.
 * Uses the installed Google Chrome (channel) to avoid downloading browsers.
 */
export default defineConfig({
	testDir: 'tests/e2e',
	testMatch: '**/*.e2e.ts',
	// zz-sanity.e2e.ts is a byte-for-byte copy of a11y.e2e.ts; keep the file but run each suite once.
	testIgnore: '**/zz-sanity.e2e.ts',
	timeout: 120_000,
	expect: { timeout: 20_000 },
	fullyParallel: false,
	workers: 1,
	retries: 0,
	reporter: [['list']],
	use: {
		baseURL: 'http://localhost:4173',
		channel: process.env.PW_CHANNEL ?? 'chrome',
		locale: 'ar-DZ',
		timezoneId: 'Africa/Algiers',
		trace: 'retain-on-failure',
		serviceWorkers: 'allow'
	},
	projects: [
		{ name: 'desktop', use: { viewport: { width: 1366, height: 800 } } },
		{ name: 'mobile', use: { viewport: { width: 390, height: 844 }, hasTouch: true } }
	],
	webServer: {
		command: 'pnpm build && node scripts/serve-static.mjs build 4173',
		port: 4173,
		reuseExistingServer: true,
		timeout: 240_000,
		env: { PUBLIC_BACKEND: 'local' }
	}
});
