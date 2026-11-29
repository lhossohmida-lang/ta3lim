#!/usr/bin/env node
/**
 * Unified release (docs/project/AUTO_UPDATES.md §6):
 *   pnpm release -- --version 1.2.0 --platforms web,android,windows --channel stable --notes "…" [--dry] [--target supabase|local]
 * Steps: preflight → bump version → verify → build (production backend) → sign → hash → upload → manifests → register → git tag.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
	cpSync,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync
} from 'node:fs';
import { join, basename } from 'node:path';
import { loadEnv, root, arg } from './_env.mjs';

loadEnv();
const pkgPath = join(root, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const version = String(arg('version', pkg.version));
const platforms = String(arg('platforms', 'web,android'))
	.split(',')
	.map((s) => s.trim())
	.filter(Boolean);
const channel = String(arg('channel', 'stable'));
const dry = !!arg('dry', false);
const target = String(arg('target', process.env.RELEASE_TARGET || 'supabase'));
const notesFile = arg('notes-file', null);
const notes = notesFile ? readFileSync(String(notesFile), 'utf8') : String(arg('notes', ''));
const out = join(root, 'release-out', version);

const sh = (cmd, args, opts = {}) => {
	const r = spawnSync(cmd, args, {
		cwd: root,
		stdio: 'inherit',
		shell: process.platform === 'win32',
		...opts
	});
	if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed (${r.status})`);
	return r;
};
const capture = (cmd, args) =>
	spawnSync(cmd, args, { cwd: root, encoding: 'utf8', shell: process.platform === 'win32' });
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const step = (s) => console.log(`\n▶ ${s}`);

function versionCode(v) {
	const [a, b, c] = v.split('.').map(Number);
	return a * 10000 + b * 100 + c;
}

/* ───────────── preflight ───────────── */
step(
	`release ${version} · ${platforms.join(', ')} · ${channel} · target=${target}${dry ? ' · DRY RUN' : ''}`
);
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('version must be MAJOR.MINOR.PATCH');
if (!['stable', 'beta'].includes(channel)) throw new Error('channel must be stable|beta');
const dirty = capture('git', ['status', '--porcelain']).stdout.trim();
if (dirty && !arg('allow-dirty', false) && !dry)
	throw new Error('working tree is not clean (commit first or pass --allow-dirty)');
if (
	!dry &&
	target === 'supabase' &&
	(!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.PUBLIC_SUPABASE_URL)
) {
	throw new Error(
		'SUPABASE_SERVICE_ROLE_KEY and PUBLIC_SUPABASE_URL are required in .env.local to publish'
	);
}

/* ───────────── bump ───────────── */
step('bump version');
pkg.version = version;
writeFileSync(pkgPath, JSON.stringify(pkg, null, '\t') + '\n');
const cargo = join(root, 'src-tauri', 'Cargo.toml');
if (existsSync(cargo))
	writeFileSync(
		cargo,
		readFileSync(cargo, 'utf8').replace(/^version = ".*"$/m, `version = "${version}"`)
	);

/* ───────────── verify ───────────── */
if (!arg('skip-verify', false)) {
	step('verify (typecheck + lint + tests)');
	sh('pnpm', ['verify']);
}

/* ───────────── build web (always production backend) ───────────── */
step('build web bundle (PUBLIC_BACKEND=supabase)');
sh('pnpm', ['build'], { env: { ...process.env, PUBLIC_BACKEND: 'supabase' } });
rmSync(join(root, 'build', 'demo'), { recursive: true, force: true }); // demo files never ship
rmSync(join(root, 'build', 'pglite'), { recursive: true, force: true }); // local-backend only
scanForSecrets(join(root, 'build'));
mkdirSync(out, { recursive: true });

const artifacts = [];

if (platforms.includes('web')) {
	const zip = join(out, `web-${version}.zip`);
	if (process.platform === 'win32')
		sh('powershell', [
			'-NoProfile',
			'-Command',
			`Compress-Archive -Path '${join(root, 'build')}\\*' -DestinationPath '${zip}' -Force`
		]);
	else sh('zip', ['-qr', zip, '.'], { cwd: join(root, 'build') });
	artifacts.push({ platform: 'web', file: zip, remote: `${channel}/web/${version}.zip` });
}

/* ───────────── android ───────────── */
let androidManifest = null;
if (platforms.includes('android')) {
	step('build signed Android APK');
	if (
		!existsSync(join(root, 'android', 'keystore.properties')) &&
		!process.env.ANDROID_KEYSTORE_PATH
	)
		throw new Error('no release keystore: run `pnpm keys:android` once');
	sh('npx', ['cap', 'sync', 'android']);
	sh('node', ['scripts/gradle.mjs', 'assembleRelease']);
	const apkDir = join(root, 'android', 'app', 'build', 'outputs', 'apk', 'release');
	const apk = readdirSync(apkDir).find((f) => f.endsWith('.apk') && !f.includes('unsigned'));
	if (!apk) throw new Error('signed APK not found (is the keystore configured?)');
	const dest = join(out, `ta3lim-${version}.apk`);
	cpSync(join(apkDir, apk), dest);
	const signer = apkSignerSha256(dest);
	const remote = `${channel}/android/ta3lim-${version}.apk`;
	androidManifest = {
		version,
		versionCode: versionCode(version),
		minSupportedVersionCode: Number(arg('min-android', 10000)),
		url: publicUrl(remote),
		sha256: sha256(dest),
		size: statSync(dest).size,
		signerSha256: signer,
		notes,
		publishedAt: new Date().toISOString(),
		mandatory: !!arg('mandatory', false)
	};
	artifacts.push({ platform: 'android', file: dest, remote, manifest: androidManifest });
}

/* ───────────── windows ───────────── */
let windowsManifest = null;
if (platforms.includes('windows')) {
	step('build Windows installer (Tauri)');
	const cargoOk = capture('cargo', ['--version']).status === 0;
	if (!cargoOk)
		console.warn(
			'⚠ Rust/cargo not installed on this machine — Windows build skipped (docs/project/DEPLOYMENT.md §6).'
		);
	else {
		if (!process.env.TAURI_SIGNING_PRIVATE_KEY)
			throw new Error('TAURI_SIGNING_PRIVATE_KEY missing: run `pnpm keys:tauri` once');
		const keyPath = process.env.TAURI_SIGNING_PRIVATE_KEY;
		const env = {
			...process.env,
			PUBLIC_BACKEND: 'supabase',
			TAURI_SIGNING_PRIVATE_KEY: existsSync(keyPath) ? readFileSync(keyPath, 'utf8') : keyPath
		};
		sh('npx', ['tauri', 'build'], { env });
		const nsis = join(root, 'src-tauri', 'target', 'release', 'bundle', 'nsis');
		const exe = readdirSync(nsis).find((f) => f.endsWith('-setup.exe'));
		if (!exe) throw new Error('NSIS installer not found');
		const dest = join(out, `Ta3lim_${version}_x64-setup.exe`);
		cpSync(join(nsis, exe), dest);
		const sig = readFileSync(join(nsis, `${exe}.sig`), 'utf8').trim();
		const remote = `${channel}/windows/${basename(dest)}`;
		windowsManifest = {
			version,
			notes,
			pub_date: new Date().toISOString(),
			platforms: { 'windows-x86_64': { signature: sig, url: publicUrl(remote) } }
		};
		artifacts.push({ platform: 'windows', file: dest, remote, signature: sig });
	}
}

/* ───────────── publish ───────────── */
step(`publish (${target})`);
const webManifest = {
	version,
	publishedAt: new Date().toISOString(),
	minVersion: String(arg('min-web', '0.0.0')),
	notes
};
const manifests = [
	...(androidManifest ? [[`${channel}/android.json`, androidManifest]] : []),
	...(windowsManifest ? [[`${channel}/windows.json`, windowsManifest]] : []),
	...(platforms.includes('web') ? [[`${channel}/web.json`, webManifest]] : [])
];
for (const [name, m] of manifests)
	writeFileSync(join(out, name.replace('/', '-')), JSON.stringify(m, null, 2));

if (dry) {
	console.log(`\n✓ dry run complete — artifacts in ${out}`);
	process.exit(0);
}
for (const a of artifacts)
	await upload(
		a.remote,
		readFileSync(a.file),
		a.file.endsWith('.zip') ? 'application/zip' : 'application/octet-stream',
		'public, max-age=31536000, immutable'
	);
for (const [name, m] of manifests)
	await upload(
		name,
		Buffer.from(JSON.stringify(m, null, 2)),
		'application/json',
		'no-cache, max-age=0'
	);
for (const a of artifacts) {
	await registerRelease({
		platform: a.platform,
		version,
		code: versionCode(version),
		url: a.platform === 'web' ? null : publicUrl(a.remote),
		sha: a.platform === 'android' ? androidManifest.sha256 : sha256(a.file),
		size: statSync(a.file).size,
		signature: a.signature ?? (a.platform === 'android' ? androidManifest.signerSha256 : null)
	});
}
if (platforms.includes('web') && process.env.RELEASE_WEB_DEPLOY_CMD) {
	step('deploy web');
	sh(process.env.RELEASE_WEB_DEPLOY_CMD, [], { shell: true });
}

step('git commit + tag');
sh('git', ['add', 'package.json', ...(existsSync(cargo) ? ['src-tauri/Cargo.toml'] : [])]);
spawnSync('git', ['commit', '-m', `chore(release): v${version}`], { cwd: root, stdio: 'inherit' });
sh('git', ['tag', '-a', `v${version}`, '-m', `Ta3lim v${version}`]);
console.log(`\n✓ released v${version} (${platforms.join(', ')}) on ${channel}`);

/* ───────────── helpers ───────────── */
function publicUrl(remote) {
	const base =
		process.env.PUBLIC_RELEASES_BASE_URL ||
		`${process.env.PUBLIC_SUPABASE_URL}/storage/v1/object/public/releases`;
	return `${base}/${remote}`;
}

async function upload(remote, body, contentType, cacheControl) {
	if (target === 'local') {
		const dest = join(root, 'release-out', 'releases', remote);
		mkdirSync(join(dest, '..'), { recursive: true });
		writeFileSync(dest, body);
		console.log(`  → ${remote} (local)`);
		return;
	}
	const res = await fetch(
		`${process.env.PUBLIC_SUPABASE_URL}/storage/v1/object/releases/${remote}`,
		{
			method: 'POST',
			headers: {
				authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
				apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
				'content-type': contentType,
				'cache-control': cacheControl,
				'x-upsert': 'true'
			},
			body
		}
	);
	if (!res.ok) throw new Error(`upload ${remote} failed: ${res.status} ${await res.text()}`);
	console.log(`  → ${remote}`);
}

async function registerRelease(r) {
	if (target === 'local') return;
	const res = await fetch(`${process.env.PUBLIC_SUPABASE_URL}/rest/v1/rpc/release_register`, {
		method: 'POST',
		headers: {
			authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
			apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
			'content-type': 'application/json'
		},
		body: JSON.stringify({
			p_platform: r.platform,
			p_channel: channel,
			p_version: r.version,
			p_version_code: r.code,
			p_url: r.url,
			p_sha256: r.sha,
			p_size: r.size,
			p_signature: r.signature,
			p_notes: notes
		})
	});
	if (!res.ok) throw new Error(`release_register failed: ${res.status} ${await res.text()}`);
}

function apkSignerSha256(apk) {
	const sdk =
		process.env.ANDROID_HOME ||
		process.env.ANDROID_SDK_ROOT ||
		join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk');
	const bt = join(sdk, 'build-tools');
	const latest = readdirSync(bt)
		.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
		.pop();
	const tool = join(bt, latest, process.platform === 'win32' ? 'apksigner.bat' : 'apksigner');
	const r = spawnSync(tool, ['verify', '--print-certs', apk], {
		encoding: 'utf8',
		shell: process.platform === 'win32'
	});
	const m = /certificate SHA-256 digest:\s*([0-9a-f]+)/i.exec(r.stdout ?? '');
	if (!m) throw new Error('could not read APK signer (apksigner verify failed)');
	return m[1].toUpperCase();
}

function scanForSecrets(dir) {
	const patterns = [
		/sb_secret_[A-Za-z0-9_-]{10,}/,
		/-----BEGIN (RSA |EC )?PRIVATE KEY-----/,
		/"role"\s*:\s*"service_role"/,
		/OPENROUTER_API_KEY=/,
		/sk-or-v1-[a-z0-9]{20,}/i
	];
	const walk = (d) => {
		for (const f of readdirSync(d)) {
			const p = join(d, f);
			if (statSync(p).isDirectory()) walk(p);
			else if (/\.(js|html|json|css|txt|map)$/.test(f)) {
				const s = readFileSync(p, 'utf8');
				for (const re of patterns)
					if (re.test(s)) throw new Error(`possible secret in build output: ${p} (${re})`);
			}
		}
	};
	walk(dir);
	console.log('  ✓ no secrets found in build output');
}
