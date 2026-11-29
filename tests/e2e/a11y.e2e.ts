import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { login } from './helpers';

/**
 * Automated WCAG 2.1 A/AA audit (axe-core) of the main screens of every role, in Arabic RTL, on the
 * desktop and mobile projects. Fails on serious/critical violations. Axe cannot judge everything
 * (meaningful alt text, focus order, TV D-pad navigation): the manual checks of TESTING_STRATEGY.md §5 stay.
 */
async function audit(page: Page, path?: string) {
	if (path) await page.goto(path);
	await expect(page.locator('.splash')).toHaveCount(0, { timeout: 30_000 });
	await expect(page.locator('main .sk').first()).toBeHidden({ timeout: 30_000 }); // data loaded
	await page.evaluate(() => document.fonts.ready);
	const { violations } = await new AxeBuilder({ page })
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
		'/settings'
	])
		await audit(page, path);
});

test('teacher screens are accessible', async ({ page }) => {
	await login(page, 'teacher');
	await audit(page);
	for (const path of ['/teacher/grading', '/teacher/stats', '/teacher/live'])
		await audit(page, path);
});

test('admin screens are accessible', async ({ page }) => {
	await login(page, 'admin');
	await audit(page);
	for (const path of ['/admin/payments', '/admin/users', '/admin/subjects'])
		await audit(page, path);
});

test.describe('dark theme', () => {
	test.use({ colorScheme: 'dark' });

	test('student and admin screens are accessible in dark mode', async ({ page }) => {
		await page.goto('/login');
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
		await audit(page);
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
	if (path) await page.goto(path);
	await expect(page.locator('.splash')).toHaveCount(0, { timeout: 30_000 });
	await expect(page.locator('main .sk').first()).toBeHidden({ timeout: 30_000 });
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
