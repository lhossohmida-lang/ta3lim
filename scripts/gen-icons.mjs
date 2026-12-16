#!/usr/bin/env node
/**
 * Generates every app icon and the in-app logo from the brand artwork `docs/brand/logo-source.png`
 * (a transparent cut-out, D-051). Run `pnpm icons` after the artwork changes:
 * - icons put the artwork on a deep-indigo radial background and keep it inside the part each
 *   platform may show: a maskable icon keeps an 80% circle, an Android adaptive icon a 66 dp circle
 *   of its 108 dp canvas. Android splash screens use a flat background, which costs almost nothing
 *   in the APK (a radial gradient costs ~0.5 MB per screen size);
 * - `static/brand/logo-{128,256,512}.webp` is the trimmed artwork on transparency, used by
 *   BrandLogo.svelte. Plain Node cannot write WebP, so Playwright's Chromium (already installed for
 *   the e2e tests) encodes it: about a third of the PNG size;
 * - monochrome notification icons keep the simple «ت» glyph: Android and Chrome draw only their
 *   alpha, which turns a detailed illustration into a blob.
 * Usage: node scripts/gen-icons.mjs
 */
import { deflateSync, inflateSync } from 'node:zlib';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(root, 'docs', 'brand', 'logo-source.png');
/** Radial background: lit indigo behind the artwork, deep violet at the edges. */
const BG_CENTRE = [60, 38, 150];
const BG_EDGE = [14, 10, 38];

// ── PNG ──────────────────────────────────────────────────────────────────────────────────────────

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
function paeth(a, b, c) {
	const p = a + b - c;
	const pa = Math.abs(p - a);
	const pb = Math.abs(p - b);
	const pc = Math.abs(p - c);
	return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}
/** Predictor of PNG filter `f` for one byte, from its left (a), upper (b) and upper-left (c) bytes. */
const predict = (f, a, b, c) =>
	f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : paeth(a, b, c);

/** 8-bit RGBA PNG. Each row takes the filter with the smallest residuals, as libpng does. */
function png(w, h, rgba) {
	const stride = w * 4;
	const raw = Buffer.alloc((stride + 1) * h);
	const rows = [0, 1, 2, 3, 4].map(() => Buffer.alloc(stride));
	for (let y = 0; y < h; y++) {
		const at = y * stride;
		let best = 0;
		let bestSum = Infinity;
		for (let f = 0; f < 5; f++) {
			let sum = 0;
			for (let x = 0; x < stride; x++) {
				const a = x >= 4 ? rgba[at + x - 4] : 0;
				const b = y > 0 ? rgba[at - stride + x] : 0;
				const c = x >= 4 && y > 0 ? rgba[at - stride + x - 4] : 0;
				const v = (rgba[at + x] - predict(f, a, b, c)) & 0xff;
				rows[f][x] = v;
				sum += v < 128 ? v : 256 - v;
			}
			if (sum < bestSum) {
				bestSum = sum;
				best = f;
			}
		}
		raw[y * (stride + 1)] = best;
		rows[best].copy(raw, y * (stride + 1) + 1);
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

/** Decodes an 8-bit, non-interlaced RGB or RGBA PNG into a premultiplied float image. */
function decodePng(buf) {
	if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG file');
	let pos = 8;
	let w = 0;
	let h = 0;
	let depth = 0;
	let type = 0;
	let interlace = 0;
	const idat = [];
	while (pos < buf.length) {
		const len = buf.readUInt32BE(pos);
		const kind = buf.toString('latin1', pos + 4, pos + 8);
		const data = buf.subarray(pos + 8, pos + 8 + len);
		if (kind === 'IHDR') {
			w = data.readUInt32BE(0);
			h = data.readUInt32BE(4);
			depth = data[8];
			type = data[9];
			interlace = data[12];
		} else if (kind === 'IDAT') idat.push(data);
		else if (kind === 'IEND') break;
		pos += 12 + len;
	}
	if (depth !== 8 || interlace !== 0 || (type !== 6 && type !== 2))
		throw new Error(
			`unsupported PNG (bit depth ${depth}, colour type ${type}): save it as 8-bit RGBA`
		);
	const ch = type === 6 ? 4 : 3;
	const stride = w * ch;
	const raw = inflateSync(Buffer.concat(idat));
	const px = Buffer.alloc(stride * h);
	for (let y = 0; y < h; y++) {
		const f = raw[y * (stride + 1)];
		const src = y * (stride + 1) + 1;
		const at = y * stride;
		for (let x = 0; x < stride; x++) {
			const a = x >= ch ? px[at + x - ch] : 0;
			const b = y > 0 ? px[at - stride + x] : 0;
			const c = x >= ch && y > 0 ? px[at - stride + x - ch] : 0;
			px[at + x] = (raw[src + x] + predict(f, a, b, c)) & 0xff;
		}
	}
	const im = image(w, h);
	for (let i = 0; i < w * h; i++) {
		// alpha of 1–2/255 is invisible noise left around the cut-out: drop it
		const a = ch === 4 && px[i * 4 + 3] <= 2 ? 0 : ch === 4 ? px[i * 4 + 3] / 255 : 1;
		for (let c = 0; c < 3; c++) im.d[i * 4 + c] = (px[i * ch + c] / 255) * a;
		im.d[i * 4 + 3] = a;
	}
	return im;
}

// ── Float images (premultiplied RGBA, 0..1) ─────────────────────────────────────────────────────

const clamp = (v) => Math.max(0, Math.min(1, v));
const image = (w, h) => ({ w, h, d: new Float32Array(w * h * 4) });

function crop(im, { x, y, w, h }) {
	const out = image(w, h);
	for (let r = 0; r < h; r++)
		out.d.set(im.d.subarray(((y + r) * im.w + x) * 4, ((y + r) * im.w + x + w) * 4), r * w * 4);
	return out;
}

/** Bounding box of the pixels whose alpha is above `min`. */
function bounds(im, min) {
	let x0 = im.w;
	let y0 = im.h;
	let x1 = -1;
	let y1 = -1;
	for (let y = 0; y < im.h; y++)
		for (let x = 0; x < im.w; x++)
			if (im.d[(y * im.w + x) * 4 + 3] > min) {
				x0 = Math.min(x0, x);
				x1 = Math.max(x1, x);
				y0 = Math.min(y0, y);
				y1 = Math.max(y1, y);
			}
	if (x1 < 0) throw new Error('the artwork is fully transparent');
	return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Area-average taps along one axis: every source pixel counts by how much of it a target covers. */
function taps(from, to) {
	const k = from / to;
	return Array.from({ length: to }, (_, i) => {
		const a = i * k;
		const b = a + k;
		const list = [];
		for (let s = Math.floor(a); s < Math.min(from, Math.ceil(b)); s++) {
			const cover = Math.min(b, s + 1) - Math.max(a, s);
			if (cover > 1e-6) list.push(s, cover / k);
		}
		return list;
	});
}

/** Resizes by area averaging (premultiplied, so edges keep no dark fringe), one axis at a time. */
function resize(im, w, h) {
	const tx = taps(im.w, w);
	const mid = image(w, im.h);
	for (let y = 0; y < im.h; y++)
		for (let x = 0; x < w; x++) {
			const t = tx[x];
			const o = (y * w + x) * 4;
			for (let j = 0; j < t.length; j += 2) {
				const s = (y * im.w + t[j]) * 4;
				for (let c = 0; c < 4; c++) mid.d[o + c] += im.d[s + c] * t[j + 1];
			}
		}
	const ty = taps(im.h, h);
	const out = image(w, h);
	for (let y = 0; y < h; y++) {
		const t = ty[y];
		for (let j = 0; j < t.length; j += 2) {
			const row = t[j] * w * 4;
			const f = t[j + 1];
			for (let i = 0; i < w * 4; i++) out.d[y * w * 4 + i] += mid.d[row + i] * f;
		}
	}
	return out;
}

/** Porter–Duff "over" of `src` onto `dst` at (ox, oy); parts outside `dst` are dropped. */
function over(dst, src, ox, oy) {
	for (let y = Math.max(0, -oy); y < Math.min(src.h, dst.h - oy); y++)
		for (let x = Math.max(0, -ox); x < Math.min(src.w, dst.w - ox); x++) {
			const s = (y * src.w + x) * 4;
			const d = ((y + oy) * dst.w + x + ox) * 4;
			const k = 1 - src.d[s + 3];
			for (let c = 0; c < 4; c++) dst.d[d + c] = src.d[s + c] + dst.d[d + c] * k;
		}
}

function background(w, h, flat = false) {
	const im = image(w, h);
	if (flat) {
		for (let i = 0; i < w * h; i++) im.d.set([...BG_EDGE.map((v) => v / 255), 1], i * 4);
		return im;
	}
	const cx = w / 2;
	const cy = 0.42 * h;
	const r = Math.hypot(w, h) / 2;
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const t0 = Math.min(1, Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r);
			const t = t0 * t0 * (3 - 2 * t0);
			const o = (y * w + x) * 4;
			for (let c = 0; c < 3; c++)
				im.d[o + c] = (BG_CENTRE[c] + (BG_EDGE[c] - BG_CENTRE[c]) * t) / 255;
			im.d[o + 3] = 1;
		}
	return im;
}

const sdRoundRect = (px, py, cx, cy, hw, hh, r) => {
	const qx = Math.abs(px - cx) - hw + r;
	const qy = Math.abs(py - cy) - hh + r;
	return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};

/** Clips to a rounded rectangle whose corner radius is `radius` × the shorter side (0.5 = circle). */
function clip(im, radius) {
	const r = radius * Math.min(im.w, im.h);
	for (let y = 0; y < im.h; y++)
		for (let x = 0; x < im.w; x++) {
			const cover = clamp(
				0.5 - sdRoundRect(x + 0.5, y + 0.5, im.w / 2, im.h / 2, im.w / 2, im.h / 2, r)
			);
			for (let c = 0; c < 4; c++) im.d[(y * im.w + x) * 4 + c] *= cover;
		}
}

/** Straight-alpha 8-bit RGBA for the PNG encoder. */
function bytes(im) {
	const out = Buffer.alloc(im.w * im.h * 4);
	for (let i = 0; i < im.w * im.h; i++) {
		const a = clamp(im.d[i * 4 + 3]);
		const alpha = Math.round(a * 255);
		if (alpha === 0) continue;
		for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(clamp(im.d[i * 4 + c] / a) * 255);
		out[i * 4 + 3] = alpha;
	}
	return out;
}

// ── The artwork ─────────────────────────────────────────────────────────────────────────────────

const source = decodePng(readFileSync(SOURCE));
/** The artwork itself; every icon sizes and centres it by this box. */
const ART = crop(source, bounds(source, 20 / 255));
const ASPECT = ART.w / ART.h;

/**
 * An icon: the background, then the artwork `art` × the shorter side wide (or, with `byHeight`,
 * `art` × the height tall), centred, then the shape. `transparent` leaves out the background and
 * `flat` paints it in one colour.
 */
function icon(w, h, { art, radius = 0, transparent = false, flat = false, byHeight = false }) {
	const im = transparent ? image(w, h) : background(w, h, flat);
	if (art > 0) {
		const width = byHeight ? art * h * ASPECT : art * Math.min(w, h);
		const aw = Math.max(1, Math.round(width));
		const ah = Math.max(1, Math.round(width / ASPECT));
		over(im, resize(ART, aw, ah), Math.round((w - aw) / 2), Math.round((h - ah) / 2));
	}
	if (radius > 0) clip(im, radius);
	return png(w, h, bytes(im));
}

/** The trimmed artwork on transparency, `height` px tall, as PNG. */
function logo(height) {
	const w = Math.round(height * ASPECT);
	return png(w, height, bytes(resize(ART, w, height)));
}

/** Lossy WebP with alpha, encoded by Playwright's Chromium (a dev dependency installed for e2e). */
async function webp(pngs, quality = 0.88) {
	const { chromium } = await import('@playwright/test');
	// the same browser as the e2e tests (playwright.config.ts): installed Google Chrome by default
	const channel = process.env.PW_CHANNEL ?? 'chrome';
	const browser = await chromium.launch({ channel }).catch((e) => {
		throw new Error(`a browser is needed to write WebP (PW_CHANNEL=${channel}): ${e.message}`);
	});
	try {
		const page = await browser.newPage();
		const encoded = [];
		for (const data of pngs) {
			const url = await page.evaluate(
				async ({ src, q }) => {
					const img = new Image();
					img.src = src;
					await img.decode();
					const canvas = document.createElement('canvas');
					canvas.width = img.naturalWidth;
					canvas.height = img.naturalHeight;
					canvas.getContext('2d').drawImage(img, 0, 0);
					return canvas.toDataURL('image/webp', q);
				},
				{ src: `data:image/png;base64,${data.toString('base64')}`, q: quality }
			);
			if (!url.startsWith('data:image/webp;base64,'))
				throw new Error('Chromium did not encode WebP');
			encoded.push(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
		}
		return encoded;
	} finally {
		await browser.close();
	}
}

// ── The «ت» glyph, for monochrome notification icons ────────────────────────────────────────────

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
const sdCircle = (px, py, cx, cy, r) => Math.hypot(px - cx, py - cy) - r;
/** Glyph signed distance in unit space (0..1), centred. */
function glyph(u, v) {
	const bowl = sdPolyline(u, v, BOWL) - 0.062;
	const d1 = sdCircle(u, v, 0.445, 0.315, 0.048);
	const d2 = sdCircle(u, v, 0.555, 0.315, 0.048);
	return Math.min(bowl, d1, d2);
}
/** White glyph on transparency: notification icons show only their alpha. */
function glyphIcon(size) {
	const buf = Buffer.alloc(size * size * 4);
	for (let y = 0; y < size; y++)
		for (let x = 0; x < size; x++) {
			const i = (y * size + x) * 4;
			buf.fill(255, i, i + 3);
			buf[i + 3] = Math.round(clamp(0.5 - glyph((x + 0.5) / size, (y + 0.5) / size) * size) * 255);
		}
	return png(size, size, buf);
}

// ── Outputs ─────────────────────────────────────────────────────────────────────────────────────

const out = (p, data) => {
	mkdirSync(dirname(p), { recursive: true });
	writeFileSync(p, data);
	console.log('wrote', p.replace(root, '.'), `${(data.length / 1024).toFixed(1)} KB`);
};

/** Rounded square for launchers and the PWA "any" icons; the artwork stays clear of the corners. */
const SQUARE = { art: 0.86, radius: 0.22 };

const icons = join(root, 'static', 'icons');
out(join(icons, 'icon-192.png'), icon(192, 192, SQUARE));
out(join(icons, 'icon-512.png'), icon(512, 512, SQUARE));
// maskable: Android may cut it down to the inner 80% circle
out(join(icons, 'maskable-512.png'), icon(512, 512, { art: 0.72 }));
// iOS rounds the corners itself and shows transparency as black
out(join(icons, 'apple-touch-icon.png'), icon(180, 180, { art: 0.84 }));
out(join(icons, 'badge-72.png'), glyphIcon(72));
out(join(root, 'static', 'favicon.png'), icon(64, 64, { art: 0.9, radius: 0.22 }));
out(join(icons, 'tv-banner.png'), icon(320, 180, { art: 0.82, radius: 0.08, byHeight: true }));

// in-app logo: up to 64 px tall on screens of up to 2× density, and the large sign-in artwork
// in-app logo (BrandLogo.svelte): three heights cover 40–240 px on screens of 1× to 3× density
const brand = join(root, 'static', 'brand');
const LOGO_HEIGHTS = [128, 256, 512];
const logos = await webp(LOGO_HEIGHTS.map((h) => logo(h)));
LOGO_HEIGHTS.forEach((h, i) => out(join(brand, `logo-${h}.webp`), logos[i]));
console.log(`logo aspect (width / height): ${ART.w} / ${ART.h} — BrandLogo.svelte uses it`);

// ── Android (Capacitor): launcher, adaptive layers, notification, TV banner, splash ──
const res = join(root, 'android', 'app', 'src', 'main', 'res');
if (existsSync(res)) {
	const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
	for (const [d, k] of Object.entries(dens)) {
		const launcher = Math.round(48 * k);
		const layer = Math.round(108 * k);
		out(join(res, `mipmap-${d}`, 'ic_launcher.png'), icon(launcher, launcher, SQUARE));
		out(
			join(res, `mipmap-${d}`, 'ic_launcher_round.png'),
			icon(launcher, launcher, { art: 0.78, radius: 0.5 })
		);
		// adaptive icon: the launcher masks the 108 dp layers to its own shape; only the central
		// 66 dp circle is always visible, so the artwork fits inside it
		out(join(res, `mipmap-${d}`, 'ic_launcher_background.png'), icon(layer, layer, { art: 0 }));
		out(
			join(res, `mipmap-${d}`, 'ic_launcher_foreground.png'),
			icon(layer, layer, { art: 0.56, transparent: true })
		);
		out(join(res, `drawable-${d}`, 'ic_stat_notify.png'), glyphIcon(Math.round(24 * k)));
		const [pw, ph] = {
			mdpi: [320, 480],
			hdpi: [480, 800],
			xhdpi: [720, 1280],
			xxhdpi: [960, 1600],
			xxxhdpi: [1280, 1920]
		}[d];
		out(join(res, `drawable-port-${d}`, 'splash.png'), icon(pw, ph, { art: 0.5, flat: true }));
		out(join(res, `drawable-land-${d}`, 'splash.png'), icon(ph, pw, { art: 0.5, flat: true }));
	}
	out(join(res, 'drawable', 'splash.png'), icon(480, 320, { art: 0.5, flat: true }));
	out(join(res, 'drawable', 'banner.png'), icon(320, 180, { art: 0.82, byHeight: true }));
}

// ── Windows (Tauri) icons, including a PNG-embedded .ico ──
const tauriIcons = join(root, 'src-tauri', 'icons');
if (existsSync(join(root, 'src-tauri'))) {
	out(join(tauriIcons, '32x32.png'), icon(32, 32, SQUARE));
	out(join(tauriIcons, '128x128.png'), icon(128, 128, SQUARE));
	out(join(tauriIcons, '128x128@2x.png'), icon(256, 256, SQUARE));
	out(join(tauriIcons, 'icon.png'), icon(512, 512, SQUARE));
	const sizes = [16, 24, 32, 48, 64, 256];
	const imgs = sizes.map((s) => icon(s, s, SQUARE));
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
