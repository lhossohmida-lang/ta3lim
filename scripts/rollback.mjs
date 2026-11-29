#!/usr/bin/env node
/**
 * Stops a broken release from spreading (docs/project/AUTO_UPDATES.md §7):
 *   pnpm rollback -- --platform android|windows|web --channel stable --to 1.1.0
 * 1. marks every release newer than --to as inactive (is_active=false)
 * 2. rewrites the channel manifest so it points to --to again (devices not yet updated stay safe)
 * 3. Android/Windows cannot downgrade installed apps: rebuild the good code with a HIGHER version
 *    (git checkout v1.1.0 && pnpm release -- --version 1.2.1) — printed at the end.
 */
import { loadEnv, requireEnv, arg } from './_env.mjs';

loadEnv();
const url = requireEnv('PUBLIC_SUPABASE_URL');
const key = requireEnv('SUPABASE_SERVICE_ROLE_KEY');
const platform = String(arg('platform', ''));
const channel = String(arg('channel', 'stable'));
const to = String(arg('to', ''));
if (!['android', 'windows', 'web'].includes(platform) || !/^\d+\.\d+\.\d+$/.test(to)) {
	console.error(
		'usage: pnpm rollback -- --platform android|windows|web --channel stable --to X.Y.Z'
	);
	process.exit(2);
}
const headers = { authorization: `Bearer ${key}`, apikey: key, 'content-type': 'application/json' };

const rows = await (
	await fetch(
		`${url}/rest/v1/releases?platform=eq.${platform}&channel=eq.${channel}&order=version_code.desc`,
		{ headers }
	)
).json();
const good = rows.find((r) => r.version === to);
if (!good) {
	console.error(`✗ release ${to} not found for ${platform}/${channel}`);
	process.exit(1);
}
const broken = rows.filter((r) => r.version_code > good.version_code);
for (const r of broken) {
	await fetch(`${url}/rest/v1/releases?id=eq.${r.id}`, {
		method: 'PATCH',
		headers,
		body: JSON.stringify({ is_active: false })
	});
	console.log(`  ✓ deactivated ${r.version}`);
}
await fetch(`${url}/rest/v1/releases?id=eq.${good.id}`, {
	method: 'PATCH',
	headers,
	body: JSON.stringify({ is_active: true })
});

let manifest;
if (platform === 'android') {
	manifest = {
		version: good.version,
		versionCode: good.version_code,
		minSupportedVersionCode: 10000,
		url: good.url,
		sha256: good.sha256,
		size: good.size_bytes,
		signerSha256: good.signature,
		notes: good.notes,
		publishedAt: good.published_at,
		mandatory: false
	};
} else if (platform === 'windows') {
	manifest = {
		version: good.version,
		notes: good.notes,
		pub_date: good.published_at,
		platforms: { 'windows-x86_64': { signature: good.signature, url: good.url } }
	};
} else {
	manifest = {
		version: good.version,
		publishedAt: good.published_at,
		minVersion: '0.0.0',
		notes: good.notes
	};
}
const res = await fetch(`${url}/storage/v1/object/releases/${channel}/${platform}.json`, {
	method: 'POST',
	headers: { ...headers, 'x-upsert': 'true', 'cache-control': 'no-cache, max-age=0' },
	body: JSON.stringify(manifest, null, 2)
});
if (!res.ok) throw new Error(`manifest upload failed: ${res.status}`);
console.log(`✓ ${channel}/${platform}.json now points to ${good.version}`);
if (platform === 'web') {
	console.log(
		`→ redeploy the saved bundle: releases/${channel}/web/${good.version}.zip (download, unzip to build/, run RELEASE_WEB_DEPLOY_CMD)`
	);
} else if (broken.length) {
	console.log(
		`→ devices that already installed ${broken.map((b) => b.version).join(', ')} need a newer fixed build:`
	);
	console.log(
		`   git checkout v${good.version} && pnpm release -- --version <next-patch> --platforms ${platform} --allow-dirty`
	);
}
