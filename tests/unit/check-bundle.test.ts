import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** scripts/check-bundle.mjs against a miniature SvelteKit build (D-032 / D-034 guard). */
const root = fileURLToPath(new URL('../..', import.meta.url));
let build: string;

const put = (path: string, text: string) => {
	const file = join(build, path);
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, text);
};
const filler = (bytes: number) => `/*${randomBytes(bytes).toString('hex')}*/`;
const run = (...args: string[]) =>
	spawnSync(process.execPath, ['scripts/check-bundle.mjs', '--dir', build, ...args], {
		cwd: root,
		encoding: 'utf8'
	});

beforeEach(() => {
	build = mkdtempSync(join(tmpdir(), 'ta3lim-bundle-'));
	const im = '_app/immutable';
	put(`${im}/entry/start.A1.js`, `import"../chunks/shared.js";export const s=1;`);
	put(
		`${im}/entry/app.B2.js`,
		`import"../chunks/shared.js";const dictionary={"/":[2],"/home":[3],"/login":[4]};` +
			`export const nodes=[()=>import("../nodes/0.C3.js")];`
	);
	put(`${im}/nodes/0.C3.js`, `import"../chunks/shared.js";export const layout=1;`);
	put(`${im}/nodes/3.D4.js`, `import"../chunks/home-ui.js";export const home=1;`);
	put(`${im}/nodes/4.E5.js`, `export const login=1;${filler(200)}`);
	// Rolldown writes dynamic specifiers as template literals
	put(
		`${im}/chunks/shared.js`,
		'export const a=1;const d=()=>import(`./driver.js`);' + filler(3000)
	);
	put(`${im}/chunks/driver.js`, `import"./supabase.js";export const x=1;`);
	put(`${im}/chunks/supabase.js`, `class GoTrueClient{}${filler(2000)}`);
	put(`${im}/chunks/home-ui.js`, `export const h=1;${filler(1500)}`);
	put(`${im}/chunks/hls.js`, `export const lazy=1;${filler(9000)}`);
	put('index.html', '<!doctype html><title>Ta3lim</title>');
	put('demo/sample.pdf', 'local seed media (deleted by release.mjs)');
});
afterEach(() => rmSync(build, { recursive: true, force: true }));

describe('check-bundle', () => {
	it('accepts a clean production build and measures shell + driver + heaviest page', () => {
		const r = run('--production');
		expect(r.stderr).toBe('');
		expect(r.status).toBe(0);
		expect(r.stdout).toContain('initial JS (/home)'); // home pulls a 1.5 KB chunk, login does not
		expect(r.stdout).toMatch(/backend driver \(at boot\)\s+[1-9]/);
		expect(r.stdout).toContain('hls.js'); // reported as lazy, not part of the initial graph
		expect(r.stdout).toContain('production bundle is clean');
	});

	it('fails when PGlite files or the demo accounts reach a production build', () => {
		put('_app/immutable/assets/pglite.F6.wasm', 'wasm');
		put('_app/immutable/chunks/seed.js', `const u="student@demo.local";`);
		const r = run('--production');
		expect(r.status).toBe(1);
		expect(r.stderr).toContain('PGlite file shipped: _app/immutable/assets/pglite.F6.wasm');
		expect(r.stderr).toContain(
			'demo account data ("@demo.local") shipped in _app/immutable/chunks/seed.js'
		);
	});

	it('enforces the initial JS budget and requires the Supabase driver in production', () => {
		put('_app/immutable/chunks/supabase.js', `class Other{}${filler(2000)}`);
		const r = run('--production', '--budget', '1');
		expect(r.status).toBe(1);
		expect(r.stderr).toContain('exceeds the 1 KB budget');
		expect(r.stderr).toContain('Supabase driver chunk not found');
	});

	it('only reports (never fails) for local demo builds', () => {
		put('_app/immutable/assets/pglite.F6.wasm', 'wasm');
		const r = run('--budget', '1');
		expect(r.status).toBe(0);
		expect(r.stdout).toContain('✗'); // over budget is shown…
		expect(r.stdout).toContain('bundle checked'); // …but a local build is not a release artifact
	});
});
