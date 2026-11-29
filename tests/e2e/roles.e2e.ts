import { test, expect } from '@playwright/test';
import { login, logout } from './helpers';

test('admin approves a receipt → the student subscription becomes active', async ({ page }) => {
	await login(page, 'admin');
	await expect(page.getByText('دفعات معلقة')).toBeVisible();
	await page.goto('/admin/payments');
	await expect(page.getByText('نور الهدى')).toBeVisible();
	await page.getByRole('button', { name: 'قبول' }).first().click();
	await expect(page.getByText('لا يوجد شيء هنا بعد')).toBeVisible();
	await logout(page);

	await login(page, 'free');
	await expect(page.getByText('حسابك مجاني')).toHaveCount(0);
	await page.goto('/subscription');
	await expect(page.getByText('اشتراكك نشط')).toBeVisible();
	await page.goto('/notifications');
	await expect(page.getByText('تم تفعيل اشتراكك')).toBeVisible();
});

test('teacher adds a chapter and a QCM lesson in their interface', async ({ page }) => {
	await login(page, 'teacher');
	await expect(page.getByRole('heading', { name: 'لوحة الأستاذ' })).toBeVisible();
	await page
		.getByRole('link', { name: /الرياضيات/ })
		.first()
		.click();
	await expect(page).toHaveURL(/\/teacher\/spaces\//);
	await page.getByRole('button', { name: 'فصل جديد' }).click();
	await page.getByLabel('عنوان الفصل').fill('النهايات والاستمرارية');
	await page.getByRole('button', { name: 'حفظ' }).click();
	await expect(page.getByRole('heading', { name: 'النهايات والاستمرارية' })).toBeVisible();

	await page.getByRole('button', { name: 'درس جديد' }).first().click();
	await page.getByLabel('العنوان').fill('اختبار النهايات');
	await page.getByLabel('الحالة').selectOption('qcm');
	await page.getByRole('button', { name: 'إنشاء' }).click();
	await expect(page).toHaveURL(/\/teacher\/lessons\//);
	await expect(page.getByRole('heading', { name: 'الأسئلة' })).toBeVisible();
});

test('students cannot open staff areas (client guard; the server re-checks every call)', async ({
	page
}) => {
	await login(page, 'student');
	await page.goto('/admin');
	await expect(page).toHaveURL(/\/home/);
	await page.goto('/teacher');
	await expect(page).toHaveURL(/\/home/);
});
