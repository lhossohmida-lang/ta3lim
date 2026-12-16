import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { LOGO_HEIGHTS, LOGO_SRCSET, logoWidth } from '../../src/lib/design/brand';

/**
 * D-051: scripts/gen-icons.mjs writes every icon and the in-app logo from docs/brand. These checks
 * catch a file that was not regenerated, or code that asks for a size that does not exist.
 */
const file = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));

/** Canvas size and alpha flag of an extended (VP8X) WebP, the layout Chromium writes with alpha. */
function webp(buf: Buffer) {
	expect(buf.toString('latin1', 0, 4) + buf.toString('latin1', 8, 16)).toBe('RIFFWEBPVP8X');
	return {
		alpha: (buf[20] & 0x10) !== 0,
		width: buf.readUIntLE(24, 3) + 1,
		height: buf.readUIntLE(27, 3) + 1
	};
}

function png(buf: Buffer) {
	expect(buf.readUInt32BE(0), 'PNG signature').toBe(0x89504e47);
	return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

describe('brand artwork (D-051)', () => {
	it('ships every logo size BrandLogo offers, transparent, with the aspect it assumes', () => {
		for (const height of LOGO_HEIGHTS) {
			expect(webp(file(`static/brand/logo-${height}.webp`)), `logo-${height}`).toEqual({
				alpha: true,
				width: logoWidth(height),
				height
			});
			expect(LOGO_SRCSET).toContain(`/brand/logo-${height}.webp ${logoWidth(height)}w`);
		}
	});

	it('the first paint in app.html offers the same files as BrandLogo', () => {
		expect(file('src/app.html').toString()).toContain(`srcset="${LOGO_SRCSET}"`);
	});

	it('every icon the manifest and app.html name exists at its declared size', () => {
		const manifest = JSON.parse(file('static/manifest.webmanifest').toString()) as {
			icons: { src: string; sizes: string }[];
		};
		const icons = [
			...manifest.icons,
			{ src: '/favicon.png', sizes: '64x64' },
			{ src: '/icons/apple-touch-icon.png', sizes: '180x180' }
		];
		for (const { src, sizes } of icons) {
			const [width, height] = sizes.split('x').map(Number);
			expect(png(file(`static${src}`)), src).toEqual({ width, height });
		}
		const html = file('src/app.html').toString();
		expect(html).toContain('href="/favicon.png"');
		expect(html).toContain('href="/icons/apple-touch-icon.png"');
	});
});
