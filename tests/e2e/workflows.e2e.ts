import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { login } from './helpers';

test('a new student registers, completes onboarding and reaches their home', async ({ page }) => {
	const fullName = 'مريم تجربة التسجيل';
	await page.goto('/register');
	await page.getByLabel('الاسم الكامل').fill(fullName);
	await page.getByLabel('البريد الإلكتروني').fill(`codex-${randomUUID()}@example.test`);
	await page.getByLabel('كلمة السر').fill('testing-password-2026');
	await page.getByRole('button', { name: 'إنشاء حساب', exact: true }).click();

	await expect(page).toHaveURL(/\/onboarding$/);
	const maths = page.getByRole('button', { name: 'الرياضيات', exact: true });
	await maths.click();
	await expect(maths).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: 'ابدأ', exact: true }).click();

	await expect(page).toHaveURL(/\/home$/);
	await expect(page.getByRole('heading', { level: 1 })).toContainText('مريم');
	await page.reload();
	await expect(page).toHaveURL(/\/home$/);
	await expect(page.getByRole('heading', { level: 1 })).toContainText('مريم');
});

test('a teacher sees overdue students and can exempt one with a reason', async ({ page }) => {
	await login(page, 'teacher');
	await page.goto('/teacher/late');

	const lateLesson = page
		.locator('.row.line')
		.filter({ hasText: 'أمين بوزيد' })
		.filter({ hasText: 'اختبار سريع: المتتاليات' });
	await expect(lateLesson).toContainText('أمين بوزيد');
	await expect(lateLesson).toContainText('الرياضيات');
	page.once('dialog', (dialog) => void dialog.accept('اختبار تحقق واجهة'));
	await lateLesson.getByRole('button', { name: 'إعفاء' }).click();
	await expect(lateLesson).toHaveCount(0);
});

test('a teacher schedules a mock live, starts it, moderates chat and ends it', async ({ page }) => {
	await login(page, 'teacher');
	await page.goto('/teacher/live');
	await page.getByLabel('واجهاتي').selectOption('20000000-0000-4000-a000-000000000001');
	await page.getByLabel('العنوان').fill('بث اختبار Codex');
	await page.getByLabel('الوصف').fill('جلسة تحقق لواجهة البث التجريبي.');
	const scheduledAt = new Date(Date.now() + 60 * 60 * 1000);
	const localDateTime = new Date(scheduledAt.getTime() - scheduledAt.getTimezoneOffset() * 60_000)
		.toISOString()
		.slice(0, 16);
	await page.getByLabel('يبدأ').fill(localDateTime);
	await page.getByRole('button', { name: 'جدولة بث', exact: true }).click();

	await expect(page).toHaveURL(/\/live\/[0-9a-f-]+$/);
	await expect(page.getByText('مزود تجريبي: يُعرض فيديو تجريبي بدل البث الحقيقي.')).toBeVisible();
	await page.getByRole('button', { name: 'بدء البث' }).click();
	await expect(page.getByRole('button', { name: 'إنهاء البث' })).toBeVisible();

	const chatMessage = `رسالة تحقق ${randomUUID().slice(0, 8)}`;
	await page.getByLabel('اكتب رسالة…').fill(chatMessage);
	await page.getByRole('button', { name: 'إرسال' }).click();
	const message = page.locator('.msg').filter({ hasText: chatMessage });
	await expect(message).toBeVisible();
	await message.getByRole('button', { name: 'تثبيت' }).click();
	await expect(page.locator('.pinned')).toContainText(chatMessage);

	await page.getByRole('button', { name: 'إنهاء البث' }).click();
	await expect(page.getByRole('button', { name: 'إنهاء البث' })).toHaveCount(0);
	await expect(page.getByText('انتهى البث')).toBeVisible();
});
