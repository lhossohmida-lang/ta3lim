#!/usr/bin/env node
/**
 * Minimal production-like static server for build/ (used by e2e): exact files, correct MIME types,
 * no implicit Content-Encoding, SPA fallback to index.html (like Cloudflare Pages / Netlify).
 * Usage: node scripts/serve-static.mjs [dir=build] [port=4173]
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const dir = resolve(process.argv[2] ?? 'build');
const port = Number(process.argv[3] ?? 4173);
const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.mjs': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json',
	'.webmanifest': 'application/manifest+json',
	'.wasm': 'application/wasm',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.ico': 'image/x-icon',
	'.woff2': 'font/woff2',
	'.woff': 'font/woff',
	'.pdf': 'application/pdf',
	'.gz': 'application/gzip',
	'.bin': 'application/octet-stream',
	'.data': 'application/octet-stream',
	'.txt': 'text/plain; charset=utf-8'
};

createServer((req, res) => {
	const url = new URL(req.url ?? '/', 'http://localhost');
	let path = normalize(join(dir, decodeURIComponent(url.pathname)));
	if (!path.startsWith(dir)) {
		res.writeHead(403).end();
		return;
	}
	if (!existsSync(path) || statSync(path).isDirectory()) {
		const asHtml = `${path}.html`;
		const asIndex = join(path, 'index.html');
		path = existsSync(asHtml) ? asHtml : existsSync(asIndex) ? asIndex : join(dir, 'index.html'); // static page or SPA fallback
	}
	const immutable = url.pathname.startsWith('/_app/immutable/');
	res.writeHead(200, {
		'content-type': TYPES[extname(path)] ?? 'application/octet-stream',
		'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
		'content-length': statSync(path).size
	});
	if (req.method === 'HEAD') res.end();
	else createReadStream(path).pipe(res);
}).listen(port, () => console.log(`serving ${dir} on http://localhost:${port}`));
