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

/**
 * design.md §3.2.5 / D-048: the Reference 2 role palettes keep the same AA guarantee. Each role's light
 * tokens are checked on every surface of that role, plus the pairs the dashboards actually draw.
 */
function rawBlock(selector: string): string {
	const start = css.indexOf(selector);
	expect(start, `${selector} block`).toBeGreaterThanOrEqual(0);
	return css.slice(css.indexOf('{', start) + 1, css.indexOf('\n}', start));
}

const ROLE_PAIRS: Record<string, [string, string][]> = {
	student: [
		['c-wordmark', 'c-bg'],
		['c-text-2', 'c-bg'],
		['c-link', 'c-bg'],
		['c-text-time', 'c-surface'],
		['c-ring-text', 'c-surface'],
		['c-text-3', 'c-tile-math'],
		['c-text-3', 'c-tile-physics'],
		['c-nav-text', 'c-nav-bg'],
		['c-nav-active', 'c-nav-bg'],
		['c-on-brand', 'c-brand']
	],
	teacher: [
		['c-wordmark', 'c-bg'],
		['c-figure', 'c-surface'],
		['c-day', 'c-surface-schedule'],
		['c-day-active', 'c-chip-active'],
		['c-text-3', 'c-surface-alt'],
		['c-text-3', 'c-surface-row'],
		['c-text', 'c-tile-video'],
		['c-link', 'c-surface-alt'],
		['c-link', 'c-surface-2'],
		['c-nav-text', 'c-nav-bg'],
		['c-nav-active', 'c-nav-bg'],
		['c-nav-active', 'c-nav-pill'],
		['c-on-brand', 'c-brand']
	],
	admin: [
		['c-wordmark', 'c-bg'],
		['c-kpi-label', 'c-surface'],
		['c-figure', 'c-surface'],
		['c-growth', 'c-surface'],
		['c-axis', 'c-surface'],
		['c-legend', 'c-surface-2'],
		['c-row-title', 'c-surface-row'],
		['c-text-3', 'c-surface-row'],
		['c-amount', 'c-surface-row'],
		['c-link', 'c-surface-2'],
		['c-text-2', 'c-field'],
		['c-nav-text', 'c-nav-bg'],
		['c-nav-active', 'c-nav-bg'],
		['c-nav-active', 'c-nav-pill'],
		['c-on-brand', 'c-brand']
	]
};

describe('role palettes contrast (WCAG AA, design.md §3.2.5)', () => {
	it('shared badge pairs are ≥ 4.5:1', () => {
		expect(contrast(light['c-live-text'], light['c-live-soft'])).toBeGreaterThanOrEqual(4.5);
		expect(contrast(light['c-new-text'], light['c-new-soft'])).toBeGreaterThanOrEqual(4.5);
		expect(contrast('#ffffff', light['c-notify'])).toBeGreaterThanOrEqual(4.5);
	});

	for (const [role, pairs] of Object.entries(ROLE_PAIRS)) {
		const selector = `:root[data-role='${role}'] {`;
		const tokens = { ...light, ...block(selector) };

		it(`${role}: every text colour is ≥ 4.5:1 on its backgrounds`, () => {
			const failing = [...PAIRS, ...pairs]
				.filter(([fg, bg]) => {
					expect(tokens[fg], `${role} --${fg}`).toMatch(/^#/);
					expect(tokens[bg], `${role} --${bg}`).toMatch(/^#/);
					return contrast(tokens[fg], tokens[bg]) < 4.5;
				})
				.map(([fg, bg]) => `--${fg} on --${bg}: ${contrast(tokens[fg], tokens[bg]).toFixed(2)}`);
			expect(failing).toEqual([]);
		});

		it(`${role}: white button text is ≥ 4.5:1 on every brand gradient stop`, () => {
			const body = rawBlock(selector);
			const gradients = [...body.matchAll(/--g-brand(?:-bright)?:([^;]+);/g)].map((m) => m[1]);
			expect(gradients.length, `${role} --g-brand`).toBeGreaterThan(0);
			const stops = gradients.flatMap((g) => g.match(/#[0-9a-f]{6}/gi) ?? []);
			expect(stops.length).toBeGreaterThan(1);
			const failing = stops.filter((s) => contrast('#ffffff', s) < 4.5);
			expect(failing).toEqual([]);
		});
	}
});
