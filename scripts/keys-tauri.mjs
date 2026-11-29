#!/usr/bin/env node
/**
 * Generates the Windows update-signing key pair (minisign, via the Tauri CLI) ONCE:
 *   private key → %USERPROFILE%/.ta3lim/keys/tauri-updater.key (+ password in .env.local)
 *   public key  → src-tauri/tauri.conf.json plugins.updater.pubkey (public, safe to commit)
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { root } from './_env.mjs';

const dir = join(homedir(), '.ta3lim', 'keys');
const key = join(dir, 'tauri-updater.key');
mkdirSync(dir, { recursive: true });
if (!existsSync(key)) {
	const password = randomBytes(24).toString('base64url');
	const r = spawnSync('npx', ['tauri', 'signer', 'generate', '--ci', '-w', key, '-p', password], {
		cwd: root,
		stdio: 'inherit',
		shell: process.platform === 'win32'
	});
	if (r.status !== 0) process.exit(r.status ?? 1);
	appendFileSync(
		join(root, '.env.local'),
		`\nTAURI_SIGNING_PRIVATE_KEY=${key.replace(/\\/g, '/')}\nTAURI_SIGNING_PRIVATE_KEY_PASSWORD=${password}\n`
	);
	console.log('✓ private key + password stored locally (.env.local, gitignored). Back them up.');
}
const pub = readFileSync(`${key}.pub`, 'utf8').trim();
const confPath = join(root, 'src-tauri', 'tauri.conf.json');
const conf = JSON.parse(readFileSync(confPath, 'utf8'));
conf.plugins.updater.pubkey = pub;
writeFileSync(confPath, JSON.stringify(conf, null, '\t') + '\n');
console.log('✓ public key written to src-tauri/tauri.conf.json');
