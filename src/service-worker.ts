/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
/**
 * PWA service worker (docs/project/AUTO_UPDATES.md §5):
 * - versioned app cache (`app-<version>`), old versions removed on activate,
 * - never touches IndexedDB (downloads, outbox) or the runtime cache of user data,
 * - waits for the page to send SKIP_WAITING so updates are applied when the user agrees,
 * - shows push notifications (FCM web payloads).
 */
import { self } from '$app/service-worker';
import { version } from '$app/env';
import { immutable, assets } from '$app/manifest';
import { resolve as resolveRoute } from '$app/paths';

/** `resolve` is typed for app routes; static/immutable files are plain paths under the same base. */
const resolve = (path: string): string => (resolveRoute as unknown as (p: string) => string)(path);

const APP_CACHE = `app-${version}`;
const RUNTIME_CACHE = 'runtime-v1';
const FALLBACK = resolve('index.html');

const PRECACHE = [
	// every browser that runs a service worker supports woff2: the legacy .woff twins are dead weight
	...immutable.map((a) => resolve(a.path)).filter((p) => !p.endsWith('.woff')),
	// not the demo media, nor the install icons: the browser fetches those itself, and every new
	// version downloads the whole list again
	...assets
		.map((a) => resolve(a.path))
		.filter((p) => !p.includes('/demo/') && !p.includes('/icons/')),
	FALLBACK
];

async function cacheIfOk(cache: Cache, url: string): Promise<void> {
	const res = await fetch(url, { cache: 'reload' });
	if (res.status === 200) await cache.put(url, res);
}

self.addEventListener('install', (event) => {
	event.waitUntil(
		(async () => {
			const cache = await caches.open(APP_CACHE);
			// one missing file must not abort the whole install; only genuine 200 responses are stored
			await Promise.allSettled(PRECACHE.map((url) => cacheIfOk(cache, url)));
			if (!(await cache.match(FALLBACK))) await cacheIfOk(cache, '/').catch(() => undefined);
		})()
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			for (const key of await caches.keys()) {
				if (key.startsWith('app-') && key !== APP_CACHE) await caches.delete(key);
			}
			await self.clients.claim();
		})()
	);
});

self.addEventListener('message', (event) => {
	if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') void self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	if (url.origin !== self.location.origin) return; // Supabase, CDN, streams: always network

	if (req.mode === 'navigate') {
		event.respondWith(
			(async () => {
				try {
					return await fetch(req);
				} catch {
					const cache = await caches.open(APP_CACHE);
					return (await cache.match(FALLBACK)) ?? (await cache.match('/')) ?? Response.error();
				}
			})()
		);
		return;
	}

	event.respondWith(
		(async () => {
			const app = await caches.open(APP_CACHE);
			if (PRECACHE.includes(url.pathname)) {
				const hit = await app.match(url.pathname);
				if (hit && hit.status === 200) return hit;
			}
			const runtime = await caches.open(RUNTIME_CACHE);
			try {
				const res = await fetch(req);
				if (res.status === 200 && !res.headers.get('cache-control')?.includes('no-store'))
					void runtime.put(req, res.clone());
				return res;
			} catch (e) {
				const hit = (await runtime.match(req)) ?? (await app.match(req));
				if (hit) return hit;
				throw e;
			}
		})()
	);
});

self.addEventListener('push', (event) => {
	let payload: { notification?: { title?: string; body?: string }; data?: Record<string, string> };
	try {
		payload = event.data?.json() ?? {};
	} catch {
		payload = { notification: { title: event.data?.text() ?? 'تعلّم' } };
	}
	const title = payload.notification?.title ?? payload.data?.title ?? 'تعلّم';
	event.waitUntil(
		self.registration.showNotification(title, {
			body: payload.notification?.body ?? payload.data?.body ?? '',
			icon: resolve('icons/icon-192.png'),
			badge: resolve('icons/badge-72.png'),
			dir: 'rtl',
			lang: 'ar',
			data: { route: payload.data?.route ?? '/notifications' }
		})
	);
});

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const route = (event.notification.data as { route?: string } | undefined)?.route ?? '/';
	event.waitUntil(
		(async () => {
			const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
			const existing = all[0] as WindowClient | undefined;
			if (existing) {
				await existing.focus();
				await existing.navigate(route);
			} else {
				await self.clients.openWindow(route);
			}
		})()
	);
});
