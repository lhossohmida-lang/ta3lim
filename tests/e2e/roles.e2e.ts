import { test, expect } from '@playwright/test';
import { login, logout } from './helpers';

test('admin approves a receipt → the student subscription becomes active', async ({ page }) => {
	await login(page, 'admin');
	await expect(page.getByRole('heading', { name: 'دفعات معلقة' })).toBeVisible();
	await page.goto('/admin/payments');
	await expect(page.locator('.sidebar a.active')).toHaveCount(1);
	await expect(page.locator('.sidebar a.active')).toHaveAttribute('href', '/admin/payments');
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
	await expect(page.getByText('تلاميذ نشطون خلال 30 يوماً')).toBeVisible();
	await expect(page.getByRole('heading', { name: 'المشاهدة خلال آخر 7 أيام' })).toBeVisible();
	await expect
		.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
		.toBe(true);
	await page
		.getByRole('region', { name: 'واجهاتي' })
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
	await expect(page.locator('html')).toHaveAttribute('data-role', 'student');
	await expect(
		page.locator('.sidebar a[href^="/teacher"], .tabbar a[href^="/teacher"]')
	).toHaveCount(0);
	await expect(page.locator('.sidebar a[href^="/admin"], .tabbar a[href^="/admin"]')).toHaveCount(
		0
	);
	await page.goto('/admin');
	await expect(page).toHaveURL(/\/home/);
	await page.goto('/teacher');
	await expect(page).toHaveURL(/\/home/);
});

test('teacher navigation and route access contain only teacher and shared teaching tools', async ({
	page
}, testInfo) => {
	await login(page, 'teacher');
	await expect(page.locator('html')).toHaveAttribute('data-role', 'teacher');
	for (const href of [
		'/home',
		'/games',
		'/bank',
		'/deadlines',
		'/downloads',
		'/subscription',
		'/search'
	]) {
		await expect(page.locator(`.sidebar a[href="${href}"], .tabbar a[href="${href}"]`)).toHaveCount(
			0
		);
	}
	for (const path of [
		'/home',
		'/games',
		'/bank',
		'/deadlines',
		'/downloads',
		'/subscription',
		'/search'
	]) {
		await page.goto(path);
		await expect(page).toHaveURL(/\/teacher$/);
	}
	await page.goto('/admin');
	await expect(page).toHaveURL(/\/teacher$/);
	if (testInfo.project.name === 'mobile') {
		await page.getByRole('button', { name: 'المزيد' }).click();
		await expect(page.getByRole('dialog')).toContainText('إحصائياتي');
	}
	await page.goto('/teacher/spaces/20000000-0000-4000-a000-000000000001');
	await expect(page.locator('.sidebar a.active')).toHaveCount(1);
	await expect(page.locator('.sidebar a.active')).toHaveAttribute('href', '/teacher');
	await expect(page.getByText('رياضيات البكالوريا')).toBeVisible();
});

test('admin navigation is independent and teacher editing lives under admin routes', async ({
	page
}, testInfo) => {
	await login(page, 'admin');
	await expect(page.locator('html')).toHaveAttribute('data-role', 'admin');
	await expect(page.locator('.sidebar a.active')).toHaveCount(1);
	await expect(page.locator('.sidebar a.active')).toHaveAttribute('href', '/admin');
	await expect(page.getByRole('heading', { name: 'أحدث المستخدمين' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'دفعات معلقة' })).toBeVisible();
	// design.md §3.9.3 order: KPI cards, platform chart, pending payments, then the older blocks
	const headings = await page.getByRole('heading', { level: 2 }).allTextContents();
	const order = ['إحصائيات المنصة', 'دفعات معلقة', 'أحدث المستخدمين'].map((h) =>
		headings.findIndex((x) => x.includes(h))
	);
	expect(order.every((i) => i >= 0)).toBe(true);
	expect([...order].sort((a, b) => a - b)).toEqual(order);
	await expect(page.getByRole('link', { name: /الاشتراكات النشطة/ })).toBeVisible();
	// the chart's text alternative: one row per month up to the current one, missing months are 0
	const months = page.locator('figure table').filter({ hasText: 'الدخل حسب الشهر' }).locator('tr');
	await expect(months.first()).toBeAttached();
	await expect
		.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
		.toBe(true);
	for (const href of [
		'/teacher',
		'/home',
		'/games',
		'/bank',
		'/deadlines',
		'/subscription',
		'/search'
	]) {
		await expect(page.locator(`.sidebar a[href="${href}"], .tabbar a[href="${href}"]`)).toHaveCount(
			0
		);
	}
	for (const path of [
		'/teacher',
		'/teacher/stats',
		'/home',
		'/games',
		'/bank',
		'/deadlines',
		'/subscription'
	]) {
		await page.goto(path);
		await expect(page).toHaveURL(/\/admin$/);
	}
	if (testInfo.project.name === 'mobile') {
		await page.getByRole('button', { name: 'المزيد' }).click();
		await expect(page.getByRole('dialog')).toContainText('المواد');
	}
	await page.goto('/admin/spaces/20000000-0000-4000-a000-000000000001');
	await expect(page.locator('.sidebar a.active')).toHaveCount(1);
	await expect(page.locator('.sidebar a.active')).toHaveAttribute('href', '/admin');
	await expect(page.getByText('رياضيات البكالوريا')).toBeVisible();
});
