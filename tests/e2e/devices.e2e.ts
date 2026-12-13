import { test, expect, type Page } from '@playwright/test';
import { login, logout } from './helpers';

/**
 * TESTING_STRATEGY §4.8 / AUTH-05..07: an account works on 3 devices; a 4th device is stopped on the
 * limit screen until the user signs one of the others out. The rule is enforced by the server
 * (`register_device`), the UI only shows it. Every device shares this browser's local database, so
 * each "device" is a sign-in with a different device id.
 */
const useDevice = (page: Page, n: number) =>
	page.evaluate((id) => localStorage.setItem('ta3lim.device_id', id), `web-e2e-device-${n}`);

test('the fourth device waits on the limit screen until another device is signed out', async ({
	page
}, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'server rule, independent of the viewport');
	for (let n = 1; n <= 3; n++) {
		await page.goto('/welcome');
		await useDevice(page, n);
		await login(page, 'student'); // lands on /home: device n registered
		await logout(page);
	}

	await page.goto('/welcome');
	await useDevice(page, 4);
	await page.goto('/login');
	await page.getByLabel('البريد الإلكتروني').fill('student@demo.local');
	await page.getByLabel('كلمة السر').fill('demo12345');
	await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
	await expect(page).toHaveURL(/\/devices\/limit/, { timeout: 60_000 });
	await expect(page.getByRole('heading', { name: 'تم بلوغ حد الأجهزة' })).toBeVisible();
	const signOut = page.getByRole('button', { name: 'إخراج' });
	await expect(signOut).toHaveCount(3);

	// the guard keeps the 4th device out of the app
	await page.goto('/home');
	await expect(page).toHaveURL(/\/devices\/limit/);

	await page.getByRole('button', { name: 'إخراج' }).first().click();
	await expect(page).toHaveURL(/\/home/, { timeout: 30_000 });

	await page.goto('/settings/devices');
	await expect(page.getByText('هذا الجهاز')).toBeVisible();
	await expect(page.getByRole('button', { name: 'إخراج' })).toHaveCount(2); // 3 active: this one + 2
});
