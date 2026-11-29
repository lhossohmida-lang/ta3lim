/**
 * Offline queue: quiz answers, paper-exam photos and progress are stored locally and sent when the
 * connection returns. Every item carries a client id so the server deduplicates retries.
 */
import { offlineDb, type OutboxItem, type OutboxKind } from './db';
import { api } from '../services/api';
import { backend } from '../services/backend';
import { toApiError } from '../services/driver/types';
import { connectivity } from '../stores/connectivity.svelte';

type Handler = (payload: Record<string, unknown>) => Promise<unknown>;

/** Errors that will never succeed on retry: drop the item (and keep the reason for the UI). */
const PERMANENT = new Set([
	'FORBIDDEN',
	'NOT_FOUND',
	'SUBSCRIPTION_REQUIRED',
	'ASSESSMENT_CLOSED',
	'DEADLINE_PASSED',
	'ALREADY_SUBMITTED',
	'INVALID_PAGES',
	'INVALID_PAGE_PATH'
]);

const handlers: Record<OutboxKind, Handler> = {
	async quiz_submit(p) {
		const result = await api.quizSubmit(
			p.lessonId as string,
			p.answers as Record<string, string[]>,
			p.clientId as string,
			(p.startedAt as string) ?? null
		);
		await offlineDb.quizResults.put({
			clientId: p.clientId as string,
			lessonId: p.lessonId as string,
			result,
			at: Date.now()
		});
		return result;
	},
	async exam_submit(p) {
		const b = await backend();
		const pages = p.pages as { blob: Blob; width: number; height: number; path: string }[];
		for (const page of pages) {
			await b.files.upload('submissions', page.path, page.blob, {
				contentType: page.blob.type || 'image/jpeg',
				upsert: true
			});
		}
		return api.examSubmit(
			p.lessonId as string,
			pages.map((x) => ({ path: x.path, width: x.width, height: x.height })),
			p.clientId as string
		);
	},
	async progress(p) {
		return api.saveProgress(
			p.lessonId as string,
			p.position as number,
			p.percent as number,
			p.watched as number,
			!!p.complete
		);
	}
};

export async function enqueue(
	kind: OutboxKind,
	key: string,
	payload: Record<string, unknown>
): Promise<void> {
	await offlineDb.transaction('rw', offlineDb.outbox, async () => {
		if (kind === 'progress') await offlineDb.outbox.where('key').equals(key).delete();
		await offlineDb.outbox.add({ kind, key, payload, createdAt: Date.now(), attempts: 0 });
	});
	await refreshCount();
	void flush();
}

export async function pendingItems(): Promise<OutboxItem[]> {
	return offlineDb.outbox.orderBy('id').toArray();
}

async function refreshCount() {
	try {
		connectivity.pending = await offlineDb.outbox.count();
	} catch {
		/* IndexedDB unavailable */
	}
}

let flushing = false;
export async function flush(): Promise<{ sent: number; failed: string[] }> {
	const failed: string[] = [];
	let sent = 0;
	if (flushing || (typeof navigator !== 'undefined' && !navigator.onLine)) return { sent, failed };
	flushing = true;
	connectivity.syncing = true;
	try {
		const items = await offlineDb.outbox.orderBy('id').toArray();
		for (const item of items) {
			try {
				await handlers[item.kind](item.payload);
				await offlineDb.outbox.delete(item.id!);
				sent++;
			} catch (e) {
				const err = toApiError(e);
				if (err.code === 'NETWORK' || err.code === 'AUTH_REQUIRED') break; // try again later, keep order
				if (PERMANENT.has(err.code) || item.attempts >= 5) {
					await offlineDb.outbox.delete(item.id!);
					failed.push(err.code);
				} else {
					await offlineDb.outbox.update(item.id!, {
						attempts: item.attempts + 1,
						lastError: err.code
					});
				}
			}
		}
	} finally {
		flushing = false;
		connectivity.syncing = false;
		await refreshCount();
	}
	if (failed.length) {
		const { toasts } = await import('../stores/toasts.svelte');
		const { errorMessage } = await import('../i18n/index.svelte');
		for (const code of failed) toasts.show(errorMessage(code), 'danger', 6000);
	}
	return { sent, failed };
}

export function startOutbox(): () => void {
	void refreshCount().then(() => flush());
	const stop = connectivity.onReconnect(() => void flush());
	const timer = setInterval(() => void flush(), 30_000);
	return () => {
		stop();
		clearInterval(timer);
	};
}

/** Exposed for tests. */
export const __handlers = handlers;
