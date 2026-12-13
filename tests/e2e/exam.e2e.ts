import { test, expect, type Page } from '@playwright/test';
import { login, logout, PNG_1PX } from './helpers';

/**
 * TESTING_STRATEGY §4.4 / EXM-01..05: a student photographs a paper exam and submits it, the teacher
 * draws on the page, gives a mark and a note, and the student sees the corrected page.
 */
const EXAM = '40000000-0000-4000-a000-000000000006'; // «فرض منزلي: الأعداد المركبة», due in 5 days

const marks = (page: Page) =>
	page.locator('svg[aria-label="annotations"]').first().locator('path, text, g, polyline').count();

test('paper exam: submit photos → teacher annotates and grades → student sees the correction', async ({
	page
}, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'one viewport is enough for this flow');

	await login(page, 'student');
	await page.goto(`/lessons/${EXAM}/submit`);
	await page
		.locator('input[type="file"][multiple]')
		.setInputFiles({ name: 'page-1.png', mimeType: 'image/png', buffer: PNG_1PX });
	await expect(page.getByRole('img', { name: 'صفحات الحل 1' })).toBeVisible();
	await page.getByRole('button', { name: 'إرسال الحل (1)' }).click();
	await expect(page).toHaveURL(new RegExp(`/lessons/${EXAM}$`), { timeout: 30_000 });
	await expect(page.getByText('تم الإرسال').first()).toBeVisible();
	await logout(page);

	await login(page, 'teacher');
	await page.goto('/teacher/grading');
	await page
		.getByRole('link', { name: /أمين بوزيد/ })
		.first()
		.click();
	await expect(page).toHaveURL(/\/teacher\/grading\/[0-9a-f-]{36}$/);
	const board = page.locator('svg[aria-label="annotations"]').first();
	await expect(board).toBeVisible();
	const before = await marks(page);
	const box = (await board.boundingBox())!;
	await page.getByRole('button', { name: 'قلم', exact: true }).click();
	await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5, { steps: 8 });
	await page.mouse.up();
	await page.getByRole('button', { name: 'صح', exact: true }).click();
	await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.7);
	await expect.poll(() => marks(page), { message: 'stroke + check drawn' }).toBeGreaterThan(before);
	await page.getByLabel(/العلامة/).fill('15');
	await page.getByLabel('ملاحظة').fill('عمل جيد، انتبه للشكل الأسي.');
	await page.getByRole('button', { name: 'حفظ التصحيح' }).click();
	await expect(page).toHaveURL(/\/teacher\/grading$/, { timeout: 30_000 });
	await logout(page);

	await login(page, 'student');
	await page.goto(`/lessons/${EXAM}`);
	await expect(page.getByText('تم التصحيح').first()).toBeVisible();
	await expect(page.getByText('علامتك: 15 / 20')).toBeVisible();
	await page.getByRole('link', { name: 'فتح' }).click();
	await expect(page).toHaveURL(new RegExp(`/lessons/${EXAM}/submission\\?s=`));
	await expect(page.getByText('15 / 20')).toBeVisible();
	await expect(page.getByText('عمل جيد، انتبه للشكل الأسي.')).toBeVisible();
	await expect
		.poll(() => marks(page), { message: 'teacher marks shown to the student' })
		.toBeGreaterThan(0);
});
