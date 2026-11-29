#!/usr/bin/env node
/**
 * Logical backup with pg_dump (must be installed: PostgreSQL client tools) → backups/YYYY-MM-DD.sql.gz (gitignored).
 * Restore test: see docs/project/DEPLOYMENT.md §8.
 */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync } from 'node:fs';
import { createGzip } from 'node:zlib';
import { join } from 'node:path';
import { loadEnv, requireEnv, root } from './_env.mjs';

loadEnv();
const url = requireEnv('SUPABASE_DB_URL');
const dir = join(root, 'backups');
mkdirSync(dir, { recursive: true });
const file = join(dir, `${new Date().toISOString().slice(0, 10)}.sql.gz`);
const dump = spawn(
	'pg_dump',
	['--no-owner', '--no-privileges', '--schema=public', '--schema=private', url],
	{ stdio: ['ignore', 'pipe', 'inherit'] }
);
dump.on('error', () => {
	console.error(
		'✗ pg_dump not found. Install the PostgreSQL client tools, or use Supabase Dashboard > Database > Backups.'
	);
	process.exit(2);
});
dump.stdout.pipe(createGzip()).pipe(createWriteStream(file));
dump.on('close', (code) => {
	if (code === 0) console.log(`✓ backup written to ${file}`);
	else process.exit(code ?? 1);
});
