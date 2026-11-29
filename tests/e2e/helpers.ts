import { expect, type Page } from '@playwright/test';

export type DemoUser = 'student' | 'free' | 'teacher' | 'teacher2' | 'admin';

/** Signs in with a seeded demo account (local backend). Admins also pass the local MFA step (code 123456). */
export async function login(page: Page, user: DemoUser) {
	await page.goto('/login');
	await page.getByLabel('البريد الإلكتروني').fill(`${user}@demo.local`);
	await page.getByLabel('كلمة السر').fill('demo12345');
	await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
	if (user === 'admin') {
		await expect(page).toHaveURL(/\/mfa/, { timeout: 60_000 });
		await page.getByLabel('رمز التحقق').fill('123456');
		await page.getByRole('button', { name: 'تأكيد' }).click();
		await expect(page).toHaveURL(/\/admin/, { timeout: 30_000 });
	} else {
		const home = user === 'teacher' || user === 'teacher2' ? /\/teacher/ : /\/home/;
		await expect(page).toHaveURL(home, { timeout: 60_000 });
	}
}

export async function logout(page: Page) {
	await page.goto('/settings');
	await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
	await expect(page).toHaveURL(/\/welcome/, { timeout: 30_000 });
}

/** 1×1 PNG used as an uploaded receipt / exam page. */
export const PNG_1PX = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
	'base64'
);
