import { test, expect, type Page } from '@playwright/test';
import { login } from './helpers';

/**
 * TESTING_STRATEGY §4.7 / OFF-01..06: answers given with no network are kept in the outbox, the student
 * is told so (with a local score when the teacher allows offline practice), and they are sent and graded
 * by the server once the connection is back. Viewport-independent: desktop project only.
 */
const PRACTICE = '40000000-0000-4000-a000-000000000003'; // practice_offline: answer key downloadable
const NO_KEY = '40000000-0000-4000-a000-000000000005'; // no offline key, deadline already passed

/** Raw IndexedDB reads of what the app stored (no app code involved). */
const idb = <T>(page: Page, store: string, op: 'count' | 'all' | { get: string }) =>
	page.evaluate(
		async ({ store, op }) => {
			const db = await new Promise<IDBDatabase>((resolve, reject) => {
				const r = indexedDB.open('ta3lim-offline');
				r.onsuccess = () => resolve(r.result);
				r.onerror = () => reject(r.error);
			});
			const os = db.transaction(store).objectStore(store);
			const req =
				op === 'count'
					? os.count()
					: op === 'all'
						? os.getAll()
						: os.get((op as { get: string }).get);
			const out = await new Promise((resolve, reject) => {
				req.onsuccess = () => resolve(req.result);
				req.onerror = () => reject(req.error);
			});
			db.close();
			return out;
		},
		{ store, op }
	) as Promise<T>;

async function serviceWorkerReady(page: Page) {
	await expect
		.poll(
			() =>
				page.evaluate(
					async () => (await navigator.serviceWorker.getRegistration())?.active?.state ?? 'none'
				),
			{ timeout: 90_000, message: 'service worker active' }
		)
		.toBe('activated');
}

test('a quiz answered offline is queued, scored locally and graded by the server on reconnect', async ({
	page,
	context
}, testInfo) => {
	test.skip(
		testInfo.project.name !== 'desktop',
		'storage behaviour does not depend on the viewport'
	);
	page.on('dialog', (d) => void d.accept());
	await login(page, 'student');
	await serviceWorkerReady(page);

	await page.goto(`/lessons/${PRACTICE}/quiz`);
	const questions = page.locator('fieldset');
	await expect(questions).toHaveCount(4);
	await expect
		.poll(() => idb<unknown>(page, 'cache', { get: `quizkey:${PRACTICE}` }), {
			message: 'practice key cached for offline grading'
		})
		.toBeTruthy();

	await context.setOffline(true);
	await questions.nth(0).getByText('1', { exact: true }).click();
	await questions.nth(1).getByText('exp(x) > 0 لكل x').click();
	await questions.nth(1).getByText('exp متزايدة تماماً').click();
	await page.getByRole('button', { name: /تسليم الإجابات/ }).click();

	const status = page.getByRole('status').filter({ hasText: 'حُفظت إجاباتك' });
	await expect(status).toContainText('10 / 20'); // graded on the device with the downloaded key
	await expect(questions.first().locator('input').first()).toBeDisabled(); // answers locked
	expect(await idb<number>(page, 'outbox', 'count')).toBe(1);

	await context.setOffline(false);
	await expect
		.poll(() => idb<number>(page, 'outbox', 'count'), {
			timeout: 30_000,
			message: 'outbox drained'
		})
		.toBe(0);
	const synced = await idb<{ lessonId: string; result: { score: number; max_score: number } }[]>(
		page,
		'quizResults',
		'all'
	);
	expect(synced.map((r) => [r.lessonId, r.result.score, r.result.max_score])).toEqual([
		[PRACTICE, 10, 20]
	]); // the server's grade, received after the sync

	await expect(page.getByText('حُفظت إجاباتك')).toHaveCount(0); // replaced by the server's grade
	await expect(page.getByRole('status').filter({ hasText: 'النتيجة' })).toContainText('10 / 20');

	await page.goto(`/lessons/${PRACTICE}`);
	await expect(page.getByText('منجز').first()).toBeVisible(); // the deadline counts as done
});

test('without an offline key the answers are queued without a score, then graded (late) on reconnect', async ({
	page,
	context
}, testInfo) => {
	test.skip(
		testInfo.project.name !== 'desktop',
		'storage behaviour does not depend on the viewport'
	);
	page.on('dialog', (d) => void d.accept());
	await login(page, 'student');
	await serviceWorkerReady(page);

	await page.goto(`/lessons/${NO_KEY}/quiz`);
	const questions = page.locator('fieldset');
	await expect(questions.first()).toBeVisible();

	await context.setOffline(true);
	await questions.first().locator('label').first().click();
	await page.getByRole('button', { name: /تسليم الإجابات/ }).click();
	const status = page.getByRole('status').filter({ hasText: 'حُفظت إجاباتك' });
	await expect(status).toBeVisible(); // told the answers are kept, even with no local score
	await expect(status).not.toContainText('/ 20');
	await expect(questions.first().locator('input').first()).toBeDisabled();
	expect(await idb<number>(page, 'outbox', 'count')).toBe(1);

	// back online: sent, graded by the server (late, since the deadline has passed) and shown
	await context.setOffline(false);
	await expect
		.poll(() => idb<number>(page, 'outbox', 'count'), {
			timeout: 30_000,
			message: 'outbox drained'
		})
		.toBe(0);
	await expect(page.getByText('حُفظت إجاباتك')).toHaveCount(0);
	const graded = page.getByRole('status').filter({ hasText: 'النتيجة' });
	await expect(graded).toContainText('/ 20');
	await expect(graded).toContainText('سُلّم بعد الأجل');
});
