import { test, expect } from '@playwright/test';

test('the public landing is present in the first HTML response', async ({ request }) => {
	const response = await request.get('/welcome');
	const html = await response.text();

	expect(response.ok()).toBe(true);
	expect(html).toContain('تعلّم بهدوء، وتقدّم بثقة');
	expect(html).toContain('إنشاء حساب');
});

test('the SPA root shows a useful first paint and replaces it after hydration', async ({
	request,
	page
}) => {
	const response = await request.get('/');
	const html = await response.text();

	expect(response.ok()).toBe(true);
	expect(html).toContain('id="root-first-paint"');
	expect(html).toContain('تعلّم بهدوء، وتقدّم بثقة');

	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'تعلّم بهدوء، وتقدّم بثقة' })).toBeVisible();
	await expect(page.locator('#root-first-paint')).toHaveCount(0);
});

test('a saved French preference hydrates the prerendered landing in French', async ({ page }) => {
	const browserErrors: string[] = [];
	page.on('pageerror', (error) => browserErrors.push(error.message));
	await page.addInitScript(() => localStorage.setItem('ta3lim.locale', 'fr'));
	await page.goto('/welcome');

	await expect(
		page.getByRole('heading', { name: 'Apprends sereinement, progresse avec confiance' })
	).toBeVisible();
	await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
	await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
	expect(browserErrors).toEqual([]);
});
