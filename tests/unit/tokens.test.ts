import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * DESIGN_SYSTEM.md §1.6 / D-035: every text colour token reaches WCAG AA (4.5:1) on every surface of
 * its theme, so components that use the tokens cannot fail colour contrast.
 */
const css = readFileSync(new URL('../../src/lib/design/tokens.css', import.meta.url), 'utf8');

function block(selector: string): Record<string, string> {
	const start = css.indexOf(selector);
	expect(start, `${selector} block`).toBeGreaterThanOrEqual(0);
	const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
	return Object.fromEntries(
		[...body.matchAll(/--(c-[\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]])
	);
}

function luminance(hex: string): number {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

const light = block(':root {');
const themes = { light, dark: { ...light, ...block(":root[data-theme='dark']") } };
const SURFACES = ['c-bg', 'c-surface', 'c-surface-2', 'c-surface-3'];
const TEXT = [
	'c-text',
	'c-text-2',
	'c-text-3',
	'c-brand',
	'c-danger',
	'c-warning',
	'c-success',
	'c-accent-text'
];
const PAIRS: [string, string][] = [
	...TEXT.flatMap((fg) => SURFACES.map((bg): [string, string] => [fg, bg])),
	['c-text-2', 'c-brand-soft'],
	['c-text-3', 'c-brand-soft'],
	['c-brand', 'c-brand-soft'],
	['c-danger', 'c-danger-soft'],
	['c-warning', 'c-warning-soft'],
	['c-success', 'c-success-soft'],
	['c-accent-text', 'c-accent-soft'],
	['c-on-brand', 'c-brand'],
	['c-on-brand', 'c-danger']
];

describe('design tokens contrast (WCAG AA)', () => {
	it('computes the WCAG ratio correctly', () => {
		expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
		expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
	});

	for (const [theme, tokens] of Object.entries(themes)) {
		it(`${theme}: every text colour is ≥ 4.5:1 on its backgrounds`, () => {
			const failing = PAIRS.filter(([fg, bg]) => {
				expect(tokens[fg], `${theme} --${fg}`).toMatch(/^#/);
				expect(tokens[bg], `${theme} --${bg}`).toMatch(/^#/);
				return contrast(tokens[fg], tokens[bg]) < 4.5;
			}).map(([fg, bg]) => `--${fg} on --${bg}: ${contrast(tokens[fg], tokens[bg]).toFixed(2)}`);
			expect(failing).toEqual([]);
		});

		it(`${theme}: white badge text on --c-live is ≥ 4.5:1`, () => {
			expect(contrast('#ffffff', tokens['c-live'])).toBeGreaterThanOrEqual(4.5);
		});
	}
});
