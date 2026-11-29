import { offlineDb } from './db';
import { toApiError } from '../services/driver/types';

/**
 * Network-first with an offline fallback: successful responses are kept in IndexedDB so screens
 * still open (read-only) without a connection.
 */
export async function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
	try {
		const value = await fn();
		void offlineDb.cache.put({ key, value, at: Date.now() }).catch(() => undefined);
		return value;
	} catch (e) {
		const err = toApiError(e);
		if (err.code === 'NETWORK') {
			const hit = await offlineDb.cache.get(key).catch(() => undefined);
			if (hit) return hit.value as T;
		}
		throw err;
	}
}

export async function clearCache(): Promise<void> {
	await offlineDb.cache.clear();
}
