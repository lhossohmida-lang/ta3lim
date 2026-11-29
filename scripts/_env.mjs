/** Loads .env.local (gitignored) into process.env without overriding existing variables. Never prints values. */
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export function loadEnv() {
	for (const name of ['.env', '.env.local']) {
		const file = join(root, name);
		if (!existsSync(file)) continue;
		for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
			const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*(#.*)?$/.exec(line);
			if (!m) continue;
			const value = m[2].replace(/^["']|["']$/g, '');
			if (value && process.env[m[1]] === undefined) process.env[m[1]] = value;
		}
	}
}

export function requireEnv(name, help) {
	const v = process.env[name];
	if (!v) {
		console.error(
			`✗ ${name} is not set. ${help ?? ''}\n  Put it in .env.local (see docs/project/ENVIRONMENT_AND_SECRETS.md).`
		);
		process.exit(2);
	}
	return v;
}

export function arg(name, fallback) {
	const i = process.argv.indexOf(`--${name}`);
	if (i === -1) return fallback;
	const v = process.argv[i + 1];
	return v === undefined || v.startsWith('--') ? true : v;
}
