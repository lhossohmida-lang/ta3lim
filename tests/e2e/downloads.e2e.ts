import { test, expect, type Page } from '@playwright/test';
import { login } from './helpers';

/**
 * PROT-03..05 end to end: a lesson downloaded in the app is stored encrypted (AES-GCM with a
 * non-extractable device key), opens with no network from that copy, locks when its license expires
 * and is renewed online. Viewport-independent, so it runs on the desktop project only.
 */
// «تمارين محلولة: المتتاليات»: two images. (Headless Chromium diverts every URL ending in .pdf into a
// download, so a PDF lesson cannot be fetched under test; the download/encrypt/open path is the same.)
const LESSON = '40000000-0000-4000-a000-000000000004';
const PLAIN = '/demo/exercise-1.svg'; // the first asset's source file

type Stored = {
	plainSize: number;
	samePrefix: boolean;
	assets: number;
	expires: string;
	size: number;
	extractable: boolean | undefined;
	algorithm: string | undefined;
} | null;

/** Reads the raw IndexedDB records the app wrote (no app code involved). */
const stored = (page: Page): Promise<Stored> =>
	page.evaluate(
		async ({ lessonId, plainUrl }) => {
			const db = await new Promise<IDBDatabase>((resolve, reject) => {
				const r = indexedDB.open('ta3lim-offline');
				r.onsuccess = () => resolve(r.result);
				r.onerror = () => reject(r.error);
			});
			const get = <T>(store: string, key: string) =>
				new Promise<T | undefined>((resolve, reject) => {
					const r = db.transaction(store).objectStore(store).get(key);
					r.onsuccess = () => resolve(r.result as T | undefined);
					r.onerror = () => reject(r.error);
				});
			type Rec = { licenseExpiresAt: string; assets: { blobKey: string }[] };
			const rec = await get<Rec>('downloads', lessonId);
			if (!rec) return null;
			const blob = await get<{ data: ArrayBuffer }>('blobs', rec.assets[0].blobKey);
			const key = await get<{ key: CryptoKey }>('keys', 'master');
			db.close();
			const bytes = new Uint8Array(blob?.data ?? new ArrayBuffer(0));
			const plain = new Uint8Array(await (await fetch(plainUrl)).arrayBuffer());
			return {
				plainSize: plain.byteLength,
				samePrefix: plain.slice(0, 16).every((b, i) => b === bytes[i]),
				assets: rec.assets.length,
				expires: rec.licenseExpiresAt,
				size: bytes.byteLength,
				head: [...bytes.slice(0, 4)],
				extractable: key?.key.extractable,
				algorithm: key?.key.algorithm.name
			};
		},
		{ lessonId: LESSON, plainUrl: PLAIN }
	);

/** Moves the stored license expiry (simulates the 14 days passing). */
const expireLicense = (page: Page) =>
	page.evaluate(async (lessonId) => {
		const db = await new Promise<IDBDatabase>((resolve, reject) => {
			const r = indexedDB.open('ta3lim-offline');
			r.onsuccess = () => resolve(r.result);
			r.onerror = () => reject(r.error);
		});
		await new Promise<void>((resolve, reject) => {
			const store = db.transaction('downloads', 'readwrite').objectStore('downloads');
			const r = store.get(lessonId);
			r.onsuccess = () => {
				const rec = r.result;
				rec.licenseExpiresAt = new Date(Date.now() - 60_000).toISOString();
				const w = store.put(rec);
				w.onsuccess = () => resolve();
				w.onerror = () => reject(w.error);
			};
			r.onerror = () => reject(r.error);
		});
		db.close();
	}, LESSON);

/** Images shown from decrypted object URLs (never from the network). */
const decryptedImages = (page: Page) =>
	page.evaluate(
		() =>
			[...document.querySelectorAll<HTMLImageElement>('main img[src^="blob:"]')].filter(
				(img) => img.complete && img.naturalWidth > 0
			).length
	);

test('downloads are encrypted, open offline, lock on expiry and renew online', async ({
	page,
	context
}, testInfo) => {
	test.skip(
		testInfo.project.name !== 'desktop',
		'storage behaviour does not depend on the viewport'
	);
	await login(page, 'student');
	await expect
		.poll(
			() =>
				page.evaluate(
					async () => (await navigator.serviceWorker.getRegistration())?.active?.state ?? 'none'
				),
			{ timeout: 90_000, message: 'service worker active (app shell available offline)' }
		)
		.toBe('activated');

	await page.goto(`/lessons/${LESSON}`);
	await page.getByRole('button', { name: 'تحميل للمشاهدة دون إنترنت' }).click();
	await expect(page.getByText('محمّل').first()).toBeVisible({ timeout: 30_000 });

	// encrypted at rest with a key that cannot be exported
	const s = await stored(page);
	expect(s, 'download record saved').not.toBeNull();
	expect(s!.assets).toBe(2);
	expect(s!.plainSize).toBeGreaterThan(100);
	expect(s!.size, 'AES-GCM ciphertext = plaintext + 16-byte tag').toBe(s!.plainSize + 16);
	expect(s!.samePrefix, 'stored bytes differ from the plaintext file').toBe(false);
	expect(s!.extractable).toBe(false);
	expect(s!.algorithm).toBe('AES-GCM');
	const days = (new Date(s!.expires).getTime() - Date.now()) / 86_400_000;
	expect(days, 'server-issued license (default 14 days)').toBeGreaterThan(13);

	await page.goto('/downloads');
	await expect(page.getByRole('link', { name: /تمارين محلولة: المتتاليات/ })).toBeVisible();
	await expect(page.getByText('صالح حتى')).toBeVisible();

	// no network: the lesson opens from the decrypted local copy
	await context.setOffline(true);
	await page.goto(`/lessons/${LESSON}`);
	await expect.poll(() => decryptedImages(page), { timeout: 30_000 }).toBeGreaterThan(0);

	// license expired: listed as expired and the copy no longer opens offline
	await expireLicense(page);
	await page.goto('/downloads');
	await expect(page.getByText('انتهت الصلاحية — اتصل بالإنترنت للتجديد')).toBeVisible();
	await page.goto(`/lessons/${LESSON}`);
	await expect(page.getByRole('alert')).toContainText('انتهت صلاحية التحميل');
	expect(await decryptedImages(page)).toBe(0);

	// back online with an active subscription: the expired copy is skipped and the lesson streams
	await context.setOffline(false);
	await expect
		.poll(() => page.evaluate(() => navigator.onLine), { message: 'browser is back online' })
		.toBe(true);
	await page.goto(`/lessons/${LESSON}`);
	await expect
		.poll(
			() =>
				page.evaluate(
					() =>
						[...document.querySelectorAll<HTMLImageElement>('main img')].filter(
							(img) => !img.src.startsWith('blob:') && img.complete && img.naturalWidth > 0
						).length
				),
			{ timeout: 30_000, message: 'images streamed from the server' }
		)
		.toBeGreaterThan(0);

	// and the server renews the license for the still-subscribed student
	await page.goto('/downloads');
	await page.getByRole('button', { name: 'تجديد الرخص' }).click();
	await expect(page.getByText('صالح حتى')).toBeVisible({ timeout: 30_000 });
	await expect(page.getByText('انتهت الصلاحية — اتصل بالإنترنت للتجديد')).toHaveCount(0);
	const renewed = await stored(page);
	expect(new Date(renewed!.expires).getTime()).toBeGreaterThan(Date.now() + 13 * 86_400_000);
});
