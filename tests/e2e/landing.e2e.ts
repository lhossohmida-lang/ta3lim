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

test('the landing hero is painted with the first paint (no entrance animation delays LCP)', async ({
	page
}) => {
	await page.addInitScript(() => {
		const w = window as unknown as { __lcp: number[]; __fcp?: number };
		w.__lcp = [];
		new PerformanceObserver((list) => {
			for (const e of list.getEntries()) w.__lcp.push(e.startTime);
		}).observe({ type: 'largest-contentful-paint', buffered: true });
		new PerformanceObserver((list) => {
			for (const e of list.getEntries())
				if (e.name === 'first-contentful-paint') w.__fcp = e.startTime;
		}).observe({ type: 'paint', buffered: true });
	});
	// a phone on 4G: with an idle fast desktop CPU an entrance animation's first frame paints at once
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Network.enable');
	await cdp.send('Network.emulateNetworkConditions', {
		offline: false,
		latency: 150,
		downloadThroughput: (1.6 * 1024 * 1024) / 8,
		uploadThroughput: (750 * 1024) / 8
	});
	await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
	await page.goto('/welcome', { waitUntil: 'load' });
	await page.waitForTimeout(3000);
	const { fcp, lcp } = await page.evaluate(() => {
		const w = window as unknown as { __lcp: number[]; __fcp?: number };
		return { fcp: w.__fcp ?? NaN, lcp: w.__lcp.at(-1) ?? NaN };
	});
	expect(Number.isFinite(fcp) && Number.isFinite(lcp), `fcp ${fcp}, lcp ${lcp}`).toBe(true);
	expect(lcp - fcp, 'largest paint happens with the first paint').toBeLessThan(100);
});
