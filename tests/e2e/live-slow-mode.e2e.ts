import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { login, logout } from './helpers';

/**
 * TESTING_STRATEGY §4.6 / LIVE-01..08: slow mode set by the teacher is enforced by the server for
 * students (`live_send` refuses a second message inside the window) and the student is told why.
 */
test('slow mode set by the teacher stops a student from posting twice in a row', async ({
	page
}, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'server rule, independent of the viewport');

	await login(page, 'teacher');
	await page.goto('/teacher/live');
	await page.getByLabel('واجهاتي').selectOption('20000000-0000-4000-a000-000000000001');
	await page.getByLabel('العنوان').fill('بث الوضع البطيء');
	const at = new Date(Date.now() + 60 * 60 * 1000);
	await page
		.getByLabel('يبدأ')
		.fill(new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 16));
	await page.getByRole('button', { name: 'جدولة بث', exact: true }).click();
	await expect(page).toHaveURL(/\/live\/[0-9a-f-]{36}$/);
	const liveUrl = new URL(page.url()).pathname;

	await page.getByRole('button', { name: 'بدء البث' }).click();
	await expect(page.getByRole('button', { name: 'إنهاء البث' })).toBeVisible();
	await page.getByLabel('الوضع البطيء').selectOption('30');
	await expect(page.getByText('الوضع البطيء 30s')).toBeVisible();
	await logout(page);

	await login(page, 'student');
	await page.goto(liveUrl);
	await expect(page.getByText('الوضع البطيء 30s')).toBeVisible();
	const first = `أول رسالة ${randomUUID().slice(0, 6)}`;
	const second = `رسالة ثانية ${randomUUID().slice(0, 6)}`;
	const input = page.getByLabel('اكتب رسالة…');

	await input.fill(first);
	await page.getByRole('button', { name: 'إرسال' }).click();
	await expect(page.locator('.msg').filter({ hasText: first })).toBeVisible();

	await input.fill(second);
	await page.getByRole('button', { name: 'إرسال' }).click();
	await expect(page.getByText('الوضع البطيء مفعّل، انتظر قليلاً')).toBeVisible();
	await expect(page.locator('.msg').filter({ hasText: second })).toHaveCount(0);
	await expect(input).toHaveValue(second); // kept, so the student can send it after the wait
});
