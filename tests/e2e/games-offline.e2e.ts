import { test, expect } from '@playwright/test';
import { login } from './helpers';

test('a non-subscriber can play a ranked round against a ghost', async ({ page }) => {
	await login(page, 'free');
	await page.goto('/games');
	await page.getByLabel('الاسم المستعار').fill('Player_E2E');
	await page.getByRole('button', { name: 'حفظ' }).click();
	await expect(page.getByText('Player_E2E')).toBeVisible();
	await page.getByRole('link', { name: /الحساب الذهني/ }).click();
	await expect(page.getByText('نبحث عن منافس…')).toBeVisible();
	// nobody else is queued: after ~10 s the server starts a ghost match
	const option = page.locator('button.opt').first();
	await expect(option).toBeVisible({ timeout: 45_000 });
	await expect(page.getByText(/= \?/)).toBeVisible();
	await option.click();
	await expect(page.locator('button.opt.mine')).toHaveCount(1);
});

test('the app opens offline from the service-worker cache with local data', async ({
	page,
	context,
	browserName
}) => {
	test.skip(browserName !== 'chromium', 'service-worker offline check runs on Chromium');
	await login(page, 'student');
	// wait until the service worker is installed and controls the page (precache complete)
	await expect
		.poll(
			async () =>
				page.evaluate(
					async () => (await navigator.serviceWorker.getRegistration())?.active?.state ?? 'none'
				),
			{ timeout: 90_000 }
		)
		.toBe('activated');
	await page.reload();
	await context.setOffline(true);
	await page.reload();
	await expect(page.getByText('أنت غير متصل')).toBeVisible({ timeout: 30_000 });
	await expect(page.getByRole('heading', { level: 1 })).toContainText('أمين');
	await context.setOffline(false);
});

test('French switches the layout to LTR', async ({ page }) => {
	await page.goto('/welcome');
	await page.getByRole('button', { name: 'Français' }).click();
	expect(
		await page.evaluate(() => [document.documentElement.dir, document.documentElement.lang])
	).toEqual(['ltr', 'fr']);
	await expect(page.getByRole('link', { name: 'Créer un compte' })).toBeVisible();
	await page.getByRole('button', { name: 'العربية' }).click();
	expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl');
});

test('French covers the signed-in screens too (no Arabic UI text)', async ({ page }) => {
	await page.goto('/welcome');
	await page.getByRole('button', { name: 'Français' }).click();
	await page.goto('/login');
	await page.getByLabel('E-mail').fill('student@demo.local');
	await page.getByLabel('Mot de passe').fill('demo12345');
	await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
	await expect(page).toHaveURL(/\/home/, { timeout: 60_000 });
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Bonjour, ');
	await expect(page.getByRole('heading', { name: 'Tes matières' })).toBeVisible();
	await page.goto('/settings');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Réglages');
	await expect(page.getByRole('button', { name: 'Se déconnecter' })).toBeVisible();
	await page.goto('/subscription');
	await expect(page.getByText('Ton abonnement est actif')).toBeVisible();
});
