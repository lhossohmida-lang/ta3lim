import { describe, it, expect } from 'vitest';
import { ar } from '../../src/lib/i18n/ar';
import { fr } from '../../src/lib/i18n/fr';

/** MASTER_PRD §NFR: Arabic by default, French as a complete option (no Arabic leaking into the French UI). */
type Tree = { [key: string]: string | string[] | Tree };

function flatten(tree: Tree, prefix = ''): Map<string, string | string[]> {
	const out = new Map<string, string | string[]>();
	for (const [key, value] of Object.entries(tree)) {
		const path = prefix ? `${prefix}.${key}` : key;
		if (typeof value === 'string' || Array.isArray(value)) out.set(path, value);
		else for (const [k, v] of flatten(value, path)) out.set(k, v);
	}
	return out;
}

const ARABIC = /[؀-ۿ]/;
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const arKeys = flatten(ar as Tree);
const frKeys = flatten(fr as Tree);

describe('i18n dictionaries', () => {
	it('French defines exactly the Arabic keys', () => {
		expect(arKeys.size).toBeGreaterThan(500);
		expect([...arKeys.keys()].filter((k) => !frKeys.has(k))).toEqual([]);
		expect([...frKeys.keys()].filter((k) => !arKeys.has(k))).toEqual([]);
	});

	it('French text contains no Arabic script (nothing left untranslated)', () => {
		const leaking = [...frKeys].filter(([, v]) => [v].flat().some((s) => ARABIC.test(s)));
		expect(leaking.map(([k]) => k)).toEqual([]);
	});

	it('lists have the same length and placeholders match', () => {
		for (const [key, a] of arKeys) {
			const f = frKeys.get(key)!;
			expect(Array.isArray(f), key).toBe(Array.isArray(a));
			if (Array.isArray(a)) expect((f as string[]).length, key).toBe(a.length);
			const strings = (v: string | string[]) => [v].flat();
			expect(strings(f).map(placeholders), key).toEqual(strings(a).map(placeholders));
		}
	});

	it('only intentionally empty strings are empty', () => {
		const empty = [...frKeys].filter(([, v]) => v === '').map(([k]) => k);
		expect(empty).toEqual([...arKeys].filter(([, v]) => v === '').map(([k]) => k));
	});
});

describe('no Arabic UI text outside the dictionary', () => {
	it('wilayas have French names in the same order', async () => {
		const { WILAYAS, WILAYAS_FR } = await import('../../src/lib/domain/wilayas');
		expect(WILAYAS).toHaveLength(58);
		expect(WILAYAS_FR).toHaveLength(58);
		expect(new Set(WILAYAS_FR).size).toBe(58);
		expect(WILAYAS_FR.filter((w) => ARABIC.test(w))).toEqual([]);
		expect([WILAYAS_FR[15], WILAYAS_FR[30], WILAYAS_FR[57]]).toEqual([
			'Alger',
			'Oran',
			'El Meniaa'
		]);
	});

	it('components and services do not hardcode Arabic strings (they would leak into the French UI)', async () => {
		const { readdirSync, readFileSync } = await import('node:fs');
		const { join, relative, sep } = await import('node:path');
		const { fileURLToPath } = await import('node:url');
		const root = fileURLToPath(new URL('../../src/', import.meta.url));
		const walk = (dir: string): string[] =>
			readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
				e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]
			);
		const SKIP_FILES = [
			'lib/i18n/ar.ts', // the dictionary itself
			'lib/domain/wilayas.ts', // stored values; French labels come from WILAYAS_FR
			'lib/services/driver/local/' // demo-only backend, stubbed out of production builds (D-034)
		];
		const ALLOWED_LINES = [
			/class="logo"[^>]*>ت</, // the brand glyph
			/العربية/, // the Arabic language's own name in language switchers
			/\/(?:\\.|[^/\n])*[؀-ۿ](?:\\.|[^/\n])*\/[gimsuy]*[,.)]/, // regex literals reading Arabic data
			/'؟'/, // avatar fallback for a missing name
			/'تعلّم'/ // brand name fallback for push notification titles
		];
		const offenders: string[] = [];
		for (const file of walk(root)) {
			const rel = relative(root, file).split(sep).join('/');
			if (!/\.(svelte|ts)$/.test(rel) || SKIP_FILES.some((s) => rel.startsWith(s))) continue;
			readFileSync(file, 'utf8')
				.split(/\r?\n/)
				.forEach((line, i) => {
					const code = line.trim();
					if (!ARABIC.test(code) || /^(\/\/|\*|\/\*)/.test(code)) return;
					if (ALLOWED_LINES.some((re) => re.test(code))) return;
					offenders.push(`src/${rel}:${i + 1}: ${code.slice(0, 80)}`);
				});
		}
		expect(offenders).toEqual([]);
	});
});

describe('dates in the platform time zone', () => {
	it('groups by the Algiers calendar day, not the device day', async () => {
		const { dayKey } = await import('../../src/lib/i18n/index.svelte');
		// 23:30 UTC is already 00:30 the next day in Algiers (UTC+1, no DST)
		expect(dayKey('2026-12-15T23:30:00Z')).toBe('2026-12-16');
		expect(dayKey('2026-12-15T22:59:00Z')).toBe('2026-12-15');
	});

	it('says «اليوم» only for today', async () => {
		const { fmtWhen } = await import('../../src/lib/i18n/index.svelte');
		const now = new Date('2026-12-15T10:00:00Z');
		expect(fmtWhen('2026-12-15T14:30:00Z', now).startsWith('اليوم - ')).toBe(true);
		expect(fmtWhen('2026-12-16T14:30:00Z', now)).not.toContain('اليوم');
		expect(fmtWhen(null, now)).toBe('—');
	});
});
