import { test, expect, type Page } from '@playwright/test';
import { login } from './helpers';

/**
 * Android TV (PLAT-04) in the browser: `?tv=1` turns on the 10-foot UI and D-pad navigation
 * (src/lib/platform/spatial-nav.ts). The arrows must move a visible focus between real controls,
 * Enter opens the focused item and Back (Escape on a keyboard) returns.
 */
test.use({ viewport: { width: 1280, height: 720 } });

type Focus = {
	tag: string;
	href: string | null;
	text: string;
	x: number;
	w: number;
	h: number;
	inView: boolean;
	ring: boolean;
};

const focused = (page: Page): Promise<Focus | null> =>
	page.evaluate(() => {
		const el = document.activeElement as HTMLElement | null;
		if (!el || el === document.body) return null;
		// a visually hidden input (switch) is drawn by its label
		const shown = el.tagName === 'INPUT' && el.closest('label') ? el.closest('label')! : el;
		const r = shown.getBoundingClientRect();
		const s = getComputedStyle(el);
		const ringOn = (n: Element) => {
			const c = getComputedStyle(n);
			return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2;
		};
		const track = el.nextElementSibling; // Toggle draws its ring on the track
		return {
			tag: el.tagName.toLowerCase(),
			href: el.getAttribute('href'),
			text: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30),
			x: r.left + r.width / 2,
			w: r.width,
			h: r.height,
			inView: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
			ring:
				(s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) ||
				(!!track && ringOn(track)) ||
				s.boxShadow !== 'none'
		};
	});

async function press(page: Page, key: string): Promise<Focus> {
	await page.keyboard.press(key);
	await page.waitForTimeout(250); // smooth scrollIntoView
	const f = await focused(page);
	expect(f, `focus kept after ${key}`).not.toBeNull();
	const name = `${f!.tag} "${f!.text}"`;
	expect(Math.min(f!.w, f!.h), `${name} is a real target`).toBeGreaterThanOrEqual(4);
	expect(f!.inView, `${name} is scrolled into view`).toBe(true);
	expect(f!.ring, `${name} shows the focus ring`).toBe(true);
	return f!;
}

test('TV: D-pad moves a visible focus, Enter opens, Back returns', async ({ page }, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'one TV-sized run is enough');
	await login(page, 'student');
	await page.goto('/home?tv=1');
	await expect(page.locator('html')).toHaveAttribute('data-tv', '');
	const rootFont = await page.evaluate(() =>
		parseFloat(getComputedStyle(document.documentElement).fontSize)
	);
	expect(rootFont, '10-foot UI scales text').toBeGreaterThanOrEqual(20);
	await expect
		.poll(() => focused(page), { message: 'the remote works immediately' })
		.not.toBeNull();

	// from the side navigation (right in RTL) into the content: focus moves left on screen
	const start = (await focused(page))!;
	const intoContent = await press(page, 'ArrowLeft');
	expect(intoContent.x, `ArrowLeft from "${start.text}"`).toBeLessThan(start.x);

	// walk down the content until a subject card; every stop is checked by press()
	const stops: string[] = [];
	let card: Focus | null = null;
	for (let i = 0; i < 30 && !card; i++) {
		const f = await press(page, 'ArrowDown');
		stops.push(f.text);
		if (f.href?.startsWith('/subjects/')) card = f;
	}
	expect(card, `subject card reached: ${stops.join(' → ')}`).not.toBeNull();
	// counted from the entry point: one ArrowDown can be enough when a pill sits right above the
	// subjects (e.g. «انضم الآن» while the seeded live lesson is on air)
	expect(
		new Set([intoContent.text, ...stops]).size,
		'ArrowDown leaves the entry control for other controls'
	).toBeGreaterThan(1);

	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(new RegExp(`${card!.href}$`));
	await expect.poll(() => focused(page)).not.toBeNull(); // focus restored on the new screen

	await page.keyboard.press('Escape'); // remote Back
	await expect(page).toHaveURL(/\/home/);
});

test('TV: settings switches are reachable with the D-pad', async ({ page }, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'one TV-sized run is enough');
	await login(page, 'student');
	await page.goto('/settings/notifications?tv=1');
	await expect(page.locator('html')).toHaveAttribute('data-tv', '');
	await expect.poll(() => focused(page)).not.toBeNull();
	await press(page, 'ArrowLeft');
	let switchFocus: Focus | null = null;
	for (let i = 0; i < 20 && !switchFocus; i++) {
		const f = await press(page, 'ArrowDown');
		if (f.tag === 'input') switchFocus = f;
	}
	expect(switchFocus, 'a notification switch receives D-pad focus').not.toBeNull();
	const before = await page.evaluate(() => (document.activeElement as HTMLInputElement).checked);
	await page.keyboard.press('Space'); // OK button on the remote
	await expect
		.poll(() => page.evaluate(() => (document.activeElement as HTMLInputElement).checked))
		.toBe(!before);
});
