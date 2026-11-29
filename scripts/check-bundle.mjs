#!/usr/bin/env node
/**
 * Bundle guard — run after `pnpm build` (MASTER_PRD §NFR performance, DECISIONS D-032 / D-034):
 *   node scripts/check-bundle.mjs [--dir build] [--production] [--budget 250]
 *
 * --production  fails if local-demo code shipped: PGlite WASM/data, or the dev seed / demo accounts.
 *               Also enforces the initial-JS budget and requires the Supabase driver chunk.
 * Always        reports the initial JS = entry + root layout (static imports) + the backend driver
 *               (dynamic, loaded at boot) + the heaviest of the /login and /home pages, in KB gzip,
 *               and the biggest lazily loaded chunks.
 * Exit code 1 on any problem.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { arg, root } from './_env.mjs';

const dir = resolve(root, String(arg('dir', 'build')));
const production = arg('production', false) === true;
const budgetKb = Number(arg('budget', 250));
const immutable = join(dir, '_app', 'immutable');
const problems = [];
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const rel = (f) => relative(dir, f).split(sep).join('/');

if (!existsSync(immutable)) {
	console.error(`✗ ${immutable} not found: run \`pnpm build\` first`);
	process.exit(1);
}

const walk = (d) =>
	readdirSync(d, { withFileTypes: true }).flatMap((e) =>
		e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]
	);
const files = walk(dir);

/* ── 1. local-demo code must never reach production ── */
const DEMO_MARKERS = ['@demo.local', 'demo12345']; // accounts of supabase/seed/dev_seed.sql
if (production) {
	for (const f of files) {
		const name = rel(f);
		if (name.startsWith('demo/')) continue; // sample media of the local seed; release.mjs deletes it
		if (/pglite|initdb/i.test(name)) problems.push(`PGlite file shipped: ${name}`);
		if (/\.(m?js|html|json|webmanifest|css)$/.test(name)) {
			const text = readFileSync(f, 'utf8');
			const hit = DEMO_MARKERS.find((m) => text.includes(m));
			if (hit) problems.push(`demo account data ("${hit}") shipped in ${name}`);
		}
	}
}

/* ── 2. initial JS budget ── */
const gzCache = new Map();
const gz = (f) => {
	if (!gzCache.has(f)) gzCache.set(f, gzipSync(readFileSync(f)).length);
	return gzCache.get(f);
};
const imports = (file, dynamic) => {
	const src = readFileSync(file, 'utf8');
	// Rolldown writes static specifiers with quotes and dynamic ones with backticks: accept all three
	const re = dynamic
		? /import\(\s*["'`]([^"'`]+\.js)["'`]\s*\)/g
		: /(?:\bfrom\s*|\bimport\s*)["'`]([^"'`]+\.js)["'`]/g;
	return [...src.matchAll(re)].map((m) => resolve(dirname(file), m[1])).filter(existsSync);
};
const closure = (entries) => {
	const seen = new Set();
	const stack = [...entries];
	while (stack.length) {
		const f = stack.pop();
		if (seen.has(f)) continue;
		seen.add(f);
		stack.push(...imports(f, false));
	}
	return seen;
};
const size = (set) => [...set].reduce((n, f) => n + gz(f), 0);
const pick = (sub, prefix) => {
	const d = join(immutable, sub);
	const f = existsSync(d) && readdirSync(d).find((n) => n.startsWith(prefix) && n.endsWith('.js'));
	return f ? join(d, f) : null;
};

const start = pick('entry', 'start.');
const app = pick('entry', 'app.');
const layout = pick('nodes', '0.');
if (!start || !app || !layout) {
	console.error('✗ SvelteKit entry/app/root layout not found in the build');
	process.exit(1);
}
const shell = closure([start, app, layout]);

// backend driver: dynamic import from the shell that brings in the Supabase client (or PGlite locally)
const dynamicTargets = [...new Set([...shell].flatMap((f) => imports(f, true)))];
const driver =
	dynamicTargets
		.map((f) => closure([f]))
		.find((set) => [...set].some((f) => /GoTrueClient|PGlite/.test(readFileSync(f, 'utf8')))) ??
	new Set();
if (production && driver.size === 0)
	problems.push('Supabase driver chunk not found (PUBLIC_BACKEND=supabase?)');

const appSrc = readFileSync(app, 'utf8');
const routeNode = (route) => {
	const m = appSrc.match(new RegExp(`"${route}":\\[~?(\\d+)`));
	return m ? pick('nodes', `${m[1]}.`) : null;
};
const pages = ['/login', '/home']
	.map((route) => ({ route, file: routeNode(route) }))
	.filter((p) => p.file)
	.map((p) => ({ ...p, set: closure([p.file]) }));

const initialFor = (page) => new Set([...shell, ...driver, ...(page?.set ?? [])]);
const heaviest = pages.reduce(
	(best, p) => (size(initialFor(p)) > size(initialFor(best)) ? p : best),
	pages[0]
);
const initial = initialFor(heaviest);
const extra = (set) => size(new Set([...set].filter((f) => !shell.has(f))));

console.log(`bundle ${rel(dir) || dir} (${production ? 'production' : 'any backend'})`);
console.log(`  shell (entry + root layout)   ${kb(size(shell)).padStart(10)} gz`);
console.log(`  backend driver (at boot)      ${kb(extra(driver)).padStart(10)} gz`);
for (const p of pages)
	console.log(`  page ${p.route.padEnd(24)} ${kb(extra(p.set)).padStart(10)} gz`);
const initialKb = size(initial) / 1024;
const withinBudget = initialKb <= budgetKb;
console.log(
	`  initial JS (${heaviest?.route ?? 'shell'})`.padEnd(32) +
		`${kb(size(initial)).padStart(10)} gz  ${withinBudget ? '≤' : '>'} ${budgetKb} KB ${withinBudget ? '✓' : '✗'}`
);
if (production && !withinBudget)
	problems.push(`initial JS ${initialKb.toFixed(1)} KB gzip exceeds the ${budgetKb} KB budget`);

const lazy = walk(immutable)
	.filter((f) => f.endsWith('.js') && !initial.has(f))
	.sort((a, b) => gz(b) - gz(a))
	.slice(0, 3);
console.log(
	`  biggest lazy chunks           ${lazy.map((f) => `${rel(f).split('/').pop()} ${kb(gz(f))}`).join(' · ')}`
);
const total = files.reduce((n, f) => n + statSync(f).size, 0);
console.log(`  total build                   ${(total / 1024 / 1024).toFixed(1).padStart(7)} MB`);

if (problems.length) {
	for (const p of problems) console.error(`✗ ${p}`);
	process.exit(1);
}
console.log(production ? '✓ production bundle is clean' : '✓ bundle checked');
