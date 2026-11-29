#!/usr/bin/env node
/**
 * Generates the app icons (PWA, iOS, Android, Android TV banner, favicon) with a tiny
 * signed-distance rasteriser — no native dependencies. The mark is an original glyph inspired by the
 * Arabic letter "ت" (a bowl with two dots) on the brand emerald.
 * Usage: node scripts/gen-icons.mjs
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BRAND = [15, 123, 102];
const WHITE = [255, 255, 255];

const crcTable = new Uint32Array(256).map((_, n) => {
	let c = n;
	for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
	return c >>> 0;
});
function crc32(buf) {
	let c = 0xffffffff;
	for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
	const len = Buffer.alloc(4);
	len.writeUInt32BE(data.length);
	const td = Buffer.concat([Buffer.from(type), data]);
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(crc32(td));
	return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
	const raw = Buffer.alloc((w * 4 + 1) * h);
	for (let y = 0; y < h; y++) {
		raw[y * (w * 4 + 1)] = 0;
		rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
	}
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(w, 0);
	ihdr.writeUInt32BE(h, 4);
	ihdr[8] = 8;
	ihdr[9] = 6;
	return Buffer.concat([
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
		chunk('IHDR', ihdr),
		chunk('IDAT', deflateSync(raw, { level: 9 })),
		chunk('IEND', Buffer.alloc(0))
	]);
}

const clamp = (v) => Math.max(0, Math.min(1, v));
const sdRoundRect = (px, py, cx, cy, hw, hh, r) => {
	const qx = Math.abs(px - cx) - hw + r;
	const qy = Math.abs(py - cy) - hh + r;
	return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};
const sdCircle = (px, py, cx, cy, r) => Math.hypot(px - cx, py - cy) - r;

/** Lower half of an ellipse as a polyline (uniform stroke width), plus the two dots of «ت». */
const BOWL = (() => {
	const pts = [];
	const cx = 0.5,
		cy = 0.46,
		rx = 0.31,
		ry = 0.19;
	for (let i = 0; i <= 64; i++) {
		const a = Math.PI * (i / 64); // 0..π → lower half
		pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
	}
	// small upward flicks at both ends, like a written ت
	pts.unshift([cx + rx + 0.012, cy - 0.05]);
	pts.push([cx - rx - 0.012, cy - 0.05]);
	return pts;
})();
function sdPolyline(px, py, pts) {
	let best = Infinity;
	for (let i = 0; i < pts.length - 1; i++) {
		const [ax, ay] = pts[i];
		const [bx, by] = pts[i + 1];
		const dx = bx - ax,
			dy = by - ay;
		const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
		best = Math.min(best, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
	}
	return best;
}
/** Glyph coverage in unit space (0..1), centred. */
function glyph(u, v) {
	const bowl = sdPolyline(u, v, BOWL) - 0.062;
	const d1 = sdCircle(u, v, 0.445, 0.315, 0.048);
	const d2 = sdCircle(u, v, 0.555, 0.315, 0.048);
	return Math.min(bowl, d1, d2);
}

function render(
	size,
	{
		radius = 0.22,
		pad = 0,
		glyphScale = 1,
		bg = BRAND,
		fg = WHITE,
		transparentBg = false,
		width,
		height
	} = {}
) {
	const w = width ?? size;
	const h = height ?? size;
	const buf = Buffer.alloc(w * h * 4);
	const aa = 1 / Math.min(w, h);
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			const px = (x + 0.5) / w;
			const py = (y + 0.5) / h;
			const bgD = transparentBg ? 1 : sdRoundRect(px, py, 0.5, 0.5, 0.5 - pad, 0.5 - pad, radius);
			const bgA = transparentBg ? 0 : clamp(0.5 - bgD / aa);
			// glyph in a square region centred on the canvas
			const s = Math.min(w, h) / glyphScale;
			const gu = (x + 0.5 - (w - s) / 2) / s;
			const gv = (y + 0.5 - (h - s) / 2) / s;
			const gA = clamp(0.5 - glyph(gu, gv) / (1 / s));
			const i = (y * w + x) * 4;
			if (transparentBg) {
				buf[i] = fg[0];
				buf[i + 1] = fg[1];
				buf[i + 2] = fg[2];
				buf[i + 3] = Math.round(gA * 255);
			} else {
				const a = bgA;
				buf[i] = Math.round(bg[0] * (1 - gA) + fg[0] * gA);
				buf[i + 1] = Math.round(bg[1] * (1 - gA) + fg[1] * gA);
				buf[i + 2] = Math.round(bg[2] * (1 - gA) + fg[2] * gA);
				buf[i + 3] = Math.round(a * 255);
			}
		}
	}
	return png(w, h, buf);
}

const out = (p, data) => {
	mkdirSync(dirname(p), { recursive: true });
	writeFileSync(p, data);
	console.log('wrote', p.replace(root, '.'));
};

const icons = join(root, 'static', 'icons');
out(join(icons, 'icon-192.png'), render(192));
out(join(icons, 'icon-512.png'), render(512));
out(join(icons, 'maskable-512.png'), render(512, { radius: 0, glyphScale: 1.25 }));
out(join(icons, 'apple-touch-icon.png'), render(180, { radius: 0 }));
out(join(icons, 'badge-72.png'), render(72, { transparentBg: true }));
out(join(root, 'static', 'favicon.png'), render(64));
// Android TV leanback banner (320×180)
out(
	join(icons, 'tv-banner.png'),
	render(0, { width: 320, height: 180, radius: 0.08, glyphScale: 1.4 })
);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#0F7B66"/><path d="M82.2 41 L81 46 A31 19 0 0 1 19 46 L17.8 41" fill="none" stroke="#fff" stroke-width="12.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="44.5" cy="31.5" r="4.8" fill="#fff"/><circle cx="55.5" cy="31.5" r="4.8" fill="#fff"/></svg>`;
out(join(root, 'static', 'favicon.svg'), svg);
out(join(icons, 'icon.svg'), svg);

// ── Android (Capacitor) launcher, adaptive foreground, notification, TV banner and splash ──
const res = join(root, 'android', 'app', 'src', 'main', 'res');
import { existsSync } from 'node:fs';
if (existsSync(res)) {
	const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
	for (const [d, k] of Object.entries(dens)) {
		out(join(res, `mipmap-${d}`, 'ic_launcher.png'), render(Math.round(48 * k)));
		out(
			join(res, `mipmap-${d}`, 'ic_launcher_round.png'),
			render(Math.round(48 * k), { radius: 0.5 })
		);
		// adaptive icon foreground: glyph inside the 66dp safe zone of a 108dp canvas
		out(
			join(res, `mipmap-${d}`, 'ic_launcher_foreground.png'),
			render(Math.round(108 * k), { transparentBg: true, glyphScale: 1.75 })
		);
		out(
			join(res, `drawable-${d}`, 'ic_stat_notify.png'),
			render(Math.round(24 * k), { transparentBg: true })
		);
		const portrait = {
			mdpi: [320, 480],
			hdpi: [480, 800],
			xhdpi: [720, 1280],
			xxhdpi: [960, 1600],
			xxxhdpi: [1280, 1920]
		}[d];
		out(
			join(res, `drawable-port-${d}`, 'splash.png'),
			render(0, { width: portrait[0], height: portrait[1], radius: 0, glyphScale: 3.2 })
		);
		out(
			join(res, `drawable-land-${d}`, 'splash.png'),
			render(0, { width: portrait[1], height: portrait[0], radius: 0, glyphScale: 3.2 })
		);
	}
	out(
		join(res, 'drawable', 'splash.png'),
		render(0, { width: 480, height: 320, radius: 0, glyphScale: 3.2 })
	);
	out(
		join(res, 'drawable', 'banner.png'),
		render(0, { width: 320, height: 180, radius: 0, glyphScale: 1.4 })
	);
}

// ── Windows (Tauri) icons, including a PNG-embedded .ico ──
const tauriIcons = join(root, 'src-tauri', 'icons');
if (existsSync(join(root, 'src-tauri'))) {
	out(join(tauriIcons, '32x32.png'), render(32));
	out(join(tauriIcons, '128x128.png'), render(128));
	out(join(tauriIcons, '128x128@2x.png'), render(256));
	out(join(tauriIcons, 'icon.png'), render(512));
	const sizes = [16, 24, 32, 48, 64, 256];
	const imgs = sizes.map((s) => render(s));
	const header = Buffer.alloc(6 + 16 * sizes.length);
	header.writeUInt16LE(0, 0);
	header.writeUInt16LE(1, 2);
	header.writeUInt16LE(sizes.length, 4);
	let offset = header.length;
	sizes.forEach((s, i) => {
		const e = 6 + i * 16;
		header[e] = s >= 256 ? 0 : s;
		header[e + 1] = s >= 256 ? 0 : s;
		header[e + 2] = 0;
		header[e + 3] = 0;
		header.writeUInt16LE(1, e + 4);
		header.writeUInt16LE(32, e + 6);
		header.writeUInt32LE(imgs[i].length, e + 8);
		header.writeUInt32LE(offset, e + 12);
		offset += imgs[i].length;
	});
	out(join(tauriIcons, 'icon.ico'), Buffer.concat([header, ...imgs]));
}
