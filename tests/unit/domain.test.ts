import { describe, it, expect } from 'vitest';
import {
	compareVersions,
	versionCode,
	validateAndroidManifest,
	decideAndroidUpdate,
	type AndroidManifest
} from '../../src/lib/domain/version';
import { gradeLocally } from '../../src/lib/domain/quiz';
import { licenseValid } from '../../src/lib/offline/crypto';
import { guard, homeFor } from '../../src/lib/domain/routing';
import { nextInDirection } from '../../src/lib/platform/spatial-nav';
import { validNickname, outcome } from '../../src/lib/domain/games';
import { countdownText, daysUntil, monthSeries } from '../../src/lib/domain/time';
import type { Me, QuizQuestion } from '../../src/lib/services/types';

describe('versions & update decisions', () => {
	it('compares semver numerically', () => {
		expect(compareVersions('1.10.0', '1.9.9')).toBe(1);
		expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
		expect(compareVersions('0.9.0', '1.0.0')).toBe(-1);
		expect(() => compareVersions('1.0', '1.0.0')).toThrow();
	});

	it('derives a strictly increasing Android versionCode', () => {
		expect(versionCode('1.2.3')).toBe(10203);
		expect(versionCode('2.0.0')).toBeGreaterThan(versionCode('1.99.99'));
		expect(() => versionCode('1.100.0')).toThrow();
	});

	const manifest: AndroidManifest = {
		version: '1.2.0',
		versionCode: 10200,
		url: 'https://x.supabase.co/storage/v1/object/public/releases/stable/android/ta3lim-1.2.0.apk',
		sha256: 'a'.repeat(64),
		size: 1000,
		signerSha256: 'AB:CD'
	};

	it('validates manifests (https only, matching versionCode, sha256)', () => {
		expect(validateAndroidManifest(manifest)).toBe(true);
		expect(validateAndroidManifest({ ...manifest, url: 'http://evil/app.apk' })).toBe(false);
		expect(validateAndroidManifest({ ...manifest, versionCode: 99999 })).toBe(false);
		expect(validateAndroidManifest({ ...manifest, sha256: 'xyz' })).toBe(false);
		expect(validateAndroidManifest(null)).toBe(false);
	});

	it('decides none / optional / mandatory updates', () => {
		expect(decideAndroidUpdate(10200, manifest).kind).toBe('none');
		expect(decideAndroidUpdate(10100, manifest).kind).toBe('optional');
		expect(decideAndroidUpdate(10100, { ...manifest, minSupportedVersionCode: 10150 }).kind).toBe(
			'mandatory'
		);
		expect(decideAndroidUpdate(10100, { ...manifest, mandatory: true }).kind).toBe('mandatory');
	});
});

describe('offline practice grading mirrors the server rules', () => {
	const questions: QuizQuestion[] = [
		{
			id: 'q1',
			prompt: '2+2',
			image_path: null,
			multi_correct: false,
			points: 2,
			options: [
				{ id: 'a', label: '4', image_path: null },
				{ id: 'b', label: '5', image_path: null }
			]
		},
		{
			id: 'q2',
			prompt: 'even',
			image_path: null,
			multi_correct: true,
			points: 2,
			options: [
				{ id: 'c', label: '2', image_path: null },
				{ id: 'd', label: '3', image_path: null },
				{ id: 'e', label: '4', image_path: null }
			]
		}
	];
	const key = {
		q1: { correct: ['a'], explanation: '', points: 2, multi_correct: false },
		q2: { correct: ['c', 'e'], explanation: 'x', points: 2, multi_correct: true }
	};

	it('gives partial credit on multi-answer questions and never negative', () => {
		expect(gradeLocally(questions, key, { q1: ['a'], q2: ['c'] }).score).toBe(3);
		expect(gradeLocally(questions, key, { q1: ['a'], q2: ['c', 'e'] }).score).toBe(4);
		expect(gradeLocally(questions, key, { q1: ['a', 'b'], q2: ['c', 'd'] }).score).toBe(0);
		expect(gradeLocally(questions, key, { q2: ['d'] }).score).toBe(0);
	});

	it('ignores option ids that do not belong to the question and marks attempts as practice', () => {
		const r = gradeLocally(questions, key, { q1: ['e'] });
		expect(r.results[0].chosen).toEqual([]);
		expect(r.is_practice).toBe(true);
	});
});

describe('offline license validity', () => {
	const now = Date.parse('2026-11-29T10:00:00Z');
	it('is valid before expiry and invalid after', () => {
		expect(licenseValid('2026-12-01T00:00:00Z', now, null)).toBe(true);
		expect(licenseValid('2026-11-28T00:00:00Z', now, null)).toBe(false);
		expect(licenseValid(null, now, null)).toBe(false);
	});
	it('rejects a device clock moved backwards (rollback protection)', () => {
		const lastServer = Date.parse('2026-11-29T12:00:00Z');
		expect(licenseValid('2026-12-01T00:00:00Z', now, lastServer)).toBe(false);
		expect(licenseValid('2026-12-01T00:00:00Z', lastServer + 1000, lastServer)).toBe(true);
	});
});

describe('client navigation guard', () => {
	const me = (over: Partial<Me> = {}): Me =>
		({
			id: 'u',
			role: 'student',
			onboarded: true,
			is_admin_effective: false,
			subscribed: false,
			...over
		}) as Me;

	it('sends signed-out users to welcome but allows public pages', () => {
		expect(guard('/home', 'signed_out', null)).toBe('/welcome');
		expect(guard('/login', 'signed_out', null)).toBeNull();
		expect(guard('/reset-password', 'signed_out', null)).toBeNull();
	});
	it('routes by role and protects staff areas (UX only — the server re-checks)', () => {
		expect(homeFor(me({ role: 'admin' }))).toBe('/admin');
		expect(guard('/admin', 'ready', me())).toBe('/home');
		expect(guard('/teacher', 'ready', me())).toBe('/home');
		expect(guard('/teacher', 'ready', me({ role: 'teacher' }))).toBeNull();
		expect(guard('/login', 'ready', me())).toBe('/home');
	});
	it('forces onboarding, device-limit and admin MFA screens', () => {
		expect(guard('/home', 'ready', me({ onboarded: false }))).toBe('/onboarding');
		expect(guard('/home', 'device_limit', me())).toBe('/devices/limit');
		expect(
			guard('/admin/payments', 'ready', me({ role: 'admin', is_admin_effective: false }))
		).toBe('/mfa');
		expect(
			guard('/admin/payments', 'ready', me({ role: 'admin', is_admin_effective: true }))
		).toBeNull();
	});
});

describe('TV spatial navigation', () => {
	const el = (name: string) => ({ name }) as unknown as HTMLElement;
	// plain rect objects (node has no DOMRect); nextInDirection only reads left/top/width/height
	const r = (x: number, y: number, w = 100, h = 40) =>
		({ left: x, top: y, width: w, height: h }) as DOMRect;
	const items = [
		{ el: el('right'), rect: r(300, 100) },
		{ el: el('below'), rect: r(100, 200) },
		{ el: el('farBelowAligned'), rect: r(100, 400) },
		{ el: el('above'), rect: r(100, 0) }
	];
	it('picks the closest element in the pressed direction', () => {
		const from = r(100, 100);
		expect((nextInDirection(from, items, 'down') as unknown as { name: string }).name).toBe(
			'below'
		);
		expect((nextInDirection(from, items, 'up') as unknown as { name: string }).name).toBe('above');
		expect((nextInDirection(from, items, 'right') as unknown as { name: string }).name).toBe(
			'right'
		);
		expect(nextInDirection(from, items, 'left')).toBeNull();
	});
});

describe('games & time helpers', () => {
	it('validates pseudonyms (no phone-like digit runs)', () => {
		expect(validNickname('نجم_الرياضيات')).toBe(true);
		expect(validNickname('ab')).toBe(false);
		expect(validNickname('me0555123456')).toBe(false);
		expect(validNickname('has space')).toBe(false);
	});
	it('computes outcomes and countdowns', () => {
		expect(outcome(300, 200)).toBe('win');
		expect(outcome(100, 100)).toBe('draw');
		expect(countdownText(3_725_000)).toBe('01:02:05');
		expect(daysUntil('2026-12-09T00:00:00Z', Date.parse('2026-11-29T00:00:00Z'))).toBe(10);
	});
});

describe('monthly income series', () => {
	const rows = [
		{ month: '2026-10', amount: 4500 },
		{ month: '2026-12', amount: '100' }
	];

	it('fills months without income with zeros', () => {
		expect(monthSeries(rows, '2026-12')).toEqual([
			{ month: '2026-10', value: 4500 },
			{ month: '2026-11', value: 0 },
			{ month: '2026-12', value: 100 }
		]);
	});

	it('runs up to the current month and across a new year', () => {
		const s = monthSeries([{ month: '2025-11', amount: 1 }], '2026-02');
		expect(s.map((x) => x.month)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
		expect(s.map((x) => x.value)).toEqual([1, 0, 0, 0]);
	});

	it('never drops a server month that is later than the device month', () => {
		expect(monthSeries([{ month: '2027-01', amount: 5 }], '2026-12')).toEqual([
			{ month: '2027-01', value: 5 }
		]);
	});

	it('keeps the latest months when capped, and nothing without data', () => {
		const s = monthSeries([{ month: '2020-01', amount: 1 }], '2026-12', 12);
		expect(s).toHaveLength(12);
		expect(s[0].month).toBe('2026-01');
		expect(s[11].month).toBe('2026-12');
		expect(monthSeries([], '2026-12')).toEqual([]);
		expect(monthSeries([{ month: 'bad', amount: 1 }], '2026-12')).toEqual([]);
	});
});
