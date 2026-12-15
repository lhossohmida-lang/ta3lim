import { test, expect } from '@playwright/test';
import { login } from './helpers';

test.describe('student (subscribed)', () => {
	test('home shows progress, the next live, live circles, exam countdown, deadlines and a red overdue subject', async ({
		page
	}) => {
		await login(page, 'student');
		await expect(page.getByRole('heading', { level: 1 })).toContainText('أمين');
		await expect(page.getByRole('heading', { name: 'الواجبات القادمة' })).toBeVisible();
		// design.md §3.9.1 order: progress, next live lesson, subjects, upcoming homework
		const headings = await page.getByRole('heading', { level: 2 }).allTextContents();
		const order = ['متابعة التعلّم', 'درس مباشر قادم', 'موادك الدراسية', 'الواجبات القادمة'].map(
			(h) => headings.findIndex((x) => x.includes(h))
		);
		expect(order.every((i) => i >= 0)).toBe(true);
		expect([...order].sort((a, b) => a - b)).toEqual(order);
		await expect(page.getByRole('meter', { name: 'التقدم' })).toBeVisible();
		await expect(page.getByRole('list', { name: 'البث المباشر' })).toBeVisible();
		await expect(page.getByText('يوم على امتحان BAC')).toBeVisible();
		await expect(page.getByRole('heading', { name: 'الواجبات القادمة' })).toBeVisible();
		await expect(page.getByText('لديك عمل متأخر').first()).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl');
	});

	test('takes a QCM: answers are graded on the server with explanations', async ({ page }) => {
		await login(page, 'student');
		page.on('dialog', (d) => void d.accept());
		await page.goto('/lessons/40000000-0000-4000-a000-000000000003');
		await page.getByRole('link', { name: /ابدأ الاختبار|إعادة التدرب/ }).click();
		await expect(page).toHaveURL(/\/quiz$/);
		const questions = page.locator('fieldset');
		await expect(questions).toHaveCount(4);
		// q1: exp(0) = 1 (correct)
		await questions.nth(0).getByText('1', { exact: true }).click();
		// q2 (multi): pick both correct statements
		await questions.nth(1).getByText('exp(x) > 0 لكل x').click();
		await questions.nth(1).getByText('exp متزايدة تماماً').click();
		await page.getByRole('button', { name: /تسليم الإجابات/ }).click();
		await expect(page.getByText('النتيجة')).toBeVisible();
		await expect(page.getByText('10 / 20')).toBeVisible();
		await expect(page.getByText('الدالة الأسية تأخذ القيمة 1 عند الصفر.')).toBeVisible();
	});

	test('opens a video lesson with the moving watermark and a teacher interface', async ({
		page
	}) => {
		await login(page, 'student');
		await page.goto('/subjects/10000000-0000-4000-a000-000000000001');
		await expect(page.getByText('أ. كريم بن علي')).toBeVisible();
		await page.goto('/lessons/40000000-0000-4000-a000-000000000001');
		await expect(page.locator('video')).toBeVisible();
		await expect(page.locator('.wm')).toBeVisible();
	});
});

test('free student sees locked content and the payment instructions', async ({ page }) => {
	await login(page, 'free');
	await expect(page.getByText('حسابك مجاني')).toBeVisible();
	await page.goto('/lessons/40000000-0000-4000-a000-000000000001');
	await expect(page.getByText('اشترك لفتح هذا المحتوى')).toBeVisible();
	await expect(page.locator('video')).toHaveCount(0);
	await page.goto('/subscription');
	await expect(page.getByText('00799999 0000000000 00')).toBeVisible();
	await expect(page.getByText('قيد المراجعة').first()).toBeVisible(); // seeded pending receipt
});

test('local demo build: a demo account button fills the login form', async ({ page }) => {
	await page.goto('/login');
	await page.getByRole('button', { name: 'teacher', exact: true }).click();
	await expect(page.getByLabel('البريد الإلكتروني')).toHaveValue('teacher@demo.local');
	await expect(page.getByLabel('كلمة السر')).toHaveValue('demo12345');
});
