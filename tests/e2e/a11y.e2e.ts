import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { login } from './helpers';

/**
 * Automated WCAG 2.1 A/AA audit (axe-core) of the main screens of every role, in Arabic RTL, on the
 * desktop and mobile projects. Fails on serious/critical violations. Axe cannot judge everything
 * (meaningful alt text, focus order, TV D-pad navigation): the manual checks of TESTING_STRATEGY.md §5 stay.
 */
/** Navigates and waits until the screen has rendered its data: no splash/skeleton, DOM quiet for 400 ms. */
async function settle(page: Page, path?: string) {
	if (path) await page.goto(path);
	await expect(page.locator('.splash')).toHaveCount(0, { timeout: 30_000 });
	await expect(page.locator('main .sk').first()).toBeHidden({ timeout: 30_000 });
	await page.evaluate(
		() =>
			new Promise<void>((resolve) => {
				// style/attribute changes (moving watermark, timers) do not count as rendering
				const done = () => {
					observer.disconnect();
					clearTimeout(cap);
					resolve();
				};
				let quiet = setTimeout(done, 400);
				const observer = new MutationObserver(() => {
					clearTimeout(quiet);
					quiet = setTimeout(done, 400);
				});
				const cap = setTimeout(done, 5_000);
				observer.observe(document.body, { childList: true, subtree: true, characterData: true });
			})
	);
	await page.evaluate(() => document.fonts.ready);
}

async function audit(page: Page, path?: string) {
	await settle(page, path);
	const viewportCheck = await page.evaluate(() => {
		const overflow = [...document.querySelectorAll('body *')]
			.map((el) => {
				const rect = el.getBoundingClientRect();
				return {
					tag: el.tagName.toLowerCase(),
					className: typeof el.className === 'string' ? el.className : '',
					left: Math.round(rect.left),
					right: Math.round(rect.right),
					width: Math.round(rect.width),
					text: el.textContent?.trim().slice(0, 50) ?? ''
				};
			})
			.filter((item) => item.left < -1 || item.right > window.innerWidth + 1)
			.slice(0, 8);
		return {
			fits: document.documentElement.scrollWidth <= window.innerWidth,
			documentWidth: document.documentElement.scrollWidth,
			viewportWidth: window.innerWidth,
			overflow
		};
	});
	expect(
		viewportCheck.fits,
		`horizontal overflow on ${new URL(page.url()).pathname}: ${JSON.stringify(viewportCheck)}`
	).toBe(true);
	const { violations } = await new AxeBuilder({ page })
		// the moving watermark is deliberately faint, aria-hidden security text (WCAG 1.4.3 incidental text)
		.exclude('.wm')
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		.analyze();
	const blocking = violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.map(
			(v) =>
				`${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes
					.slice(0, 3)
					.map((n) => `${n.target.join(' ')} — ${n.failureSummary?.split('\n')[1]?.trim() ?? ''}`)
					.join(' | ')}`
		);
	// soft: report every screen of the role in one run, the test still fails
	expect.soft(blocking, `axe on ${new URL(page.url()).pathname}`).toEqual([]);
}

test('public screens are accessible', async ({ page }) => {
	for (const path of ['/welcome', '/login', '/register', '/recover']) await audit(page, path);
});

test('student screens are accessible', async ({ page }) => {
	await login(page, 'student');
	await audit(page); // home
	for (const path of [
		'/subjects/10000000-0000-4000-a000-000000000001',
		'/lessons/40000000-0000-4000-a000-000000000001',
		'/lessons/40000000-0000-4000-a000-000000000003/quiz',
		'/deadlines',
		'/live',
		'/games',
		'/bank',
		'/search',
		'/notifications',
		'/subscription',
		'/settings',
		'/settings/about',
		'/settings/devices',
		'/settings/notifications',
		'/settings/security',
		'/spaces/20000000-0000-4000-a000-000000000001',
		'/lessons/40000000-0000-4000-a000-000000000009/submit',
		'/live/60000000-0000-4000-a000-000000000001',
		'/chat',
		'/chat/b0000000-0000-4000-a000-000000000001',
		'/bank/70000000-0000-4000-a000-000000000001',
		'/games/leaderboard',
		'/downloads'
	])
		await audit(page, path);
});

test('teacher screens are accessible', async ({ page }) => {
	await login(page, 'teacher');
	await audit(page);
	for (const path of [
		'/teacher/grading',
		'/teacher/grading/90000000-0000-4000-a000-000000000001',
		'/teacher/stats',
		'/teacher/live',
		'/teacher/late',
		'/teacher/profile',
		'/teacher/trash',
		'/teacher/ai',
		'/teacher/spaces/20000000-0000-4000-a000-000000000001',
		'/teacher/lessons/40000000-0000-4000-a000-000000000001'
	])
		await audit(page, path);
});

test('admin screens are accessible', async ({ page }) => {
	await login(page, 'admin');
	await audit(page);
	for (const path of [
		'/admin/payments',
		'/admin/users',
		'/admin/users/00000000-0000-4000-a000-000000000004',
		'/admin/subjects',
		'/admin/teachers',
		'/admin/subscriptions',
		'/admin/late',
		'/admin/chats',
		'/admin/games',
		'/admin/bank',
		'/admin/broadcast',
		'/admin/releases',
		'/admin/settings',
		'/admin/audit',
		'/admin/ai'
	])
		await audit(page, path);
});

test.describe('dark theme', () => {
	test.use({ colorScheme: 'dark' });

	test('student and admin screens are accessible in dark mode', async ({ page }) => {
		await page.goto('/login');
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
		await audit(page);
		// axe cannot judge text on translucent glass: the sign-in panel must follow the theme
		const contrast = await page.locator('.panel h1').evaluate((h1) => {
			const luminance = (css: string) => {
				const [r, g, b] = (css.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
					const c = Number(v) / 255;
					return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
				});
				return 0.2126 * r + 0.7152 * g + 0.0722 * b;
			};
			const fg = luminance(getComputedStyle(h1).color);
			const bg = luminance(getComputedStyle(h1.closest('.panel') ?? h1).backgroundColor);
			return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
		});
		expect(contrast, 'sign-in title against its panel').toBeGreaterThan(4.5);
		await login(page, 'student');
		await audit(page);
		for (const path of [
			'/lessons/40000000-0000-4000-a000-000000000003/quiz',
			'/games',
			'/notifications',
			'/subscription'
		])
			await audit(page, path);
		await page.goto('/settings');
		await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
		await expect(page).toHaveURL(/\/welcome/, { timeout: 30_000 });
		await login(page, 'admin');
		await audit(page);
		await audit(page, '/admin/payments');
	});
});

/**
 * MASTER_PRD §NFR: touch targets ≥ 44×44 px on phones. For every visible control, the points 21 px
 * above, below, before and after its centre must still hit it (its own box or its `.touch` hit area).
 * Exempt like WCAG 2.5.8: links inside running text, radios/checkboxes whose <label> is the target,
 * and disabled controls.
 */
async function smallTargets(page: Page, path?: string): Promise<string[]> {
	await settle(page, path);
	return page.evaluate(async (half) => {
		const out: string[] = [];
		const controls = [
			...document.querySelectorAll<HTMLElement>('a[href], button, select, textarea, input')
		];
		for (const el of controls) {
			const input = el as HTMLInputElement;
			if (input.type === 'hidden' || el.closest('.visually-hidden, [aria-hidden="true"]')) continue;
			if (el.tagName === 'A' && !el.className && el.closest('p, li')) continue;
			if ((input.type === 'radio' || input.type === 'checkbox') && el.closest('label')) continue;
			if (!el.getClientRects().length) continue;
			if (el.matches(':disabled, [aria-disabled="true"]')) continue; // not a target until enabled
			el.scrollIntoView({ block: 'center', inline: 'center' });
			await new Promise(requestAnimationFrame);
			const r = el.getBoundingClientRect();
			const cx = r.left + r.width / 2;
			const cy = r.top + r.height / 2;
			const inView = (x: number, y: number) =>
				x >= 0 && y >= 0 && x < innerWidth && y < innerHeight;
			const describe = (n: Element | null) =>
				n
					? `${n.tagName.toLowerCase()}${n.className ? '.' + String(n.className).split(' ')[0] : ''}`
					: 'nothing';
			const blocked = [
				[cx, cy - half],
				[cx, cy + half],
				[cx - half, cy],
				[cx + half, cy]
			]
				.filter(([x, y]) => inView(x, y)) // the screen edge bounds the target
				.map(([x, y]) => document.elementFromPoint(x, y))
				.find((at) => !at || !(at === el || el.contains(at)));
			if (blocked !== undefined) {
				const label = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 24);
				out.push(
					`${el.tagName.toLowerCase()} "${label}" ${Math.round(r.width)}×${Math.round(r.height)} (hit: ${describe(blocked)})`
				);
			}
		}
		return [...new Set(out)];
	}, 21);
}

test('touch targets are at least 44 px on phones', async ({ page }, testInfo) => {
	test.skip(testInfo.project.name !== 'mobile', 'phone-only requirement');
	expect.soft(await smallTargets(page, '/welcome'), '/welcome').toEqual([]);
	expect.soft(await smallTargets(page, '/login'), '/login').toEqual([]);
	await login(page, 'student');
	for (const path of [
		'/home',
		'/subjects/10000000-0000-4000-a000-000000000001',
		'/lessons/40000000-0000-4000-a000-000000000003/quiz',
		'/games',
		'/notifications',
		'/settings'
	])
		expect.soft(await smallTargets(page, path), path).toEqual([]);
});

/**
 * DESIGN_SYSTEM §1.6: keyboard focus is always visible (the Android TV D-pad moves the same focus).
 * Tabs through a screen: every focused control must be on screen and look different from its
 * unfocused state (outline, box-shadow, border or background on itself or its field wrapper).
 */
async function invisibleFocus(page: Page, path?: string, maxTabs = 40): Promise<string[]> {
	await settle(page, path);
	await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' });
	// snapshot how every control looks unfocused, so tabbing never has to move focus by script
	await page.evaluate(() => {
		(document.activeElement as HTMLElement | null)?.blur();
		const look = (n: Element) => {
			const s = getComputedStyle(n);
			return [
				s.outlineStyle,
				s.outlineWidth,
				s.outlineColor,
				s.boxShadow,
				s.borderColor,
				s.backgroundColor
			].join('|');
		};
		const looks = new WeakMap<Element, string[]>();
		for (const el of document.querySelectorAll(
			'a[href], button, input, select, textarea, [tabindex]'
		)) {
			const nodes = [el, el.parentElement, el.parentElement?.parentElement].filter(
				(n): n is HTMLElement => !!n
			);
			looks.set(el, nodes.map(look));
		}
		Object.assign(window, { __a11yLook: look, __a11yUnfocused: looks });
	});
	const out: string[] = [];
	const seen = new Set<string>();
	for (let i = 0; i < maxTabs; i++) {
		await page.keyboard.press('Tab');
		const r = await page.evaluate(() => {
			const el = document.activeElement as HTMLElement | null;
			if (!el || el === document.body) return null;
			const w = window as unknown as {
				__a11yLook: (n: Element) => string;
				__a11yUnfocused: WeakMap<Element, string[]>;
			};
			const nodes = [el, el.parentElement, el.parentElement?.parentElement].filter(
				(n): n is HTMLElement => !!n
			);
			const focused = nodes.map(w.__a11yLook);
			const before = w.__a11yUnfocused.get(el);
			const box = el.getBoundingClientRect();
			const onScreen =
				box.width > 0 &&
				box.height > 0 &&
				box.bottom > 0 &&
				box.top < innerHeight &&
				box.right > 0 &&
				box.left < innerWidth;
			// Use the control's position: a truncated outerHTML prefix can collide across controls.
			const key = String(
				[
					...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')
				].indexOf(el)
			);
			const label = `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 24)}"`;
			// rendered after the snapshot (no baseline): not judged
			const changed = before ? focused.some((v, i) => v !== before[i]) : true;
			return { key, label, onScreen, changed };
		});
		if (!r) continue;
		if (seen.has(r.key)) break; // focus wrapped around
		seen.add(r.key);
		if (!r.onScreen) out.push(`${r.label} (focused off-screen)`);
		else if (!r.changed) out.push(`${r.label} (no visible focus)`);
	}
	expect(seen.size, `focusable controls on ${path ?? page.url()}`).toBeGreaterThan(2);
	return out;
}

test('keyboard focus is always visible', async ({ page }, testInfo) => {
	test.skip(
		testInfo.project.name !== 'desktop',
		'keyboard navigation is checked on the desktop layout'
	);
	expect.soft(await invisibleFocus(page, '/login'), '/login').toEqual([]);
	await login(page, 'student');
	for (const path of [
		'/home',
		'/lessons/40000000-0000-4000-a000-000000000003/quiz',
		'/search',
		'/settings'
	])
		expect.soft(await invisibleFocus(page, path), path).toEqual([]);
	await page.goto('/settings');
	await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
	await expect(page).toHaveURL(/\/welcome/, { timeout: 30_000 });
	await login(page, 'admin');
	for (const path of ['/admin', '/admin/users'])
		expect.soft(await invisibleFocus(page, path), path).toEqual([]);
});

/**
 * DESIGN_SYSTEM §8: with `prefers-reduced-motion: reduce` decorative motion (pulse, shimmer, entrances)
 * stops; spinners keep turning because they mean "working". Control run without the preference first.
 */
async function endlessAnimations(page: Page): Promise<string[]> {
	return page.evaluate(() =>
		document
			.getAnimations()
			.filter((a) => a.effect?.getComputedTiming().iterations === Infinity)
			.map((a) => {
				const el = (a.effect as KeyframeEffect).target as Element | null;
				return el ? `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}` : '?';
			})
	);
}

test('reduced motion stops decorative animations but keeps spinners', async ({
	browser
}, testInfo) => {
	test.skip(
		testInfo.project.name !== 'desktop',
		'a CSS media preference, independent of the viewport'
	);
	for (const reducedMotion of ['no-preference', 'reduce'] as const) {
		const context = await browser.newContext({
			reducedMotion,
			viewport: { width: 1366, height: 800 }
		});
		const page = await context.newPage();
		await login(page, 'student');
		await settle(page, '/home');
		await expect(page.locator('span.tag').first()).toBeVisible(); // the live circle's «مباشر» tag pulses
		const endless = await endlessAnimations(page);
		const decorative = endless.filter((e) => !/spinner|spin/.test(e));
		if (reducedMotion === 'no-preference')
			expect(decorative.length, 'control: the live pulse runs normally').toBeGreaterThan(0);
		else expect(decorative, 'no endless decorative motion').toEqual([]);
		await context.close();
	}
});
