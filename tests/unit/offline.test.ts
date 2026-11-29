import 'fake-indexeddb/auto';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// The outbox talks to the API layer; replace it with controllable fakes.
const calls: { fn: string; args: unknown[] }[] = [];
let failWith: string | null = null;
vi.mock('../../src/lib/services/api', () => ({
	api: {
		quizSubmit: vi.fn(async (...args: unknown[]) => {
			calls.push({ fn: 'quizSubmit', args });
			if (failWith) throw Object.assign(new Error(failWith), { code: failWith });
			return {
				attempt_id: 'x',
				score: 1,
				max_score: 1,
				is_late: false,
				is_practice: false,
				results: []
			};
		}),
		saveProgress: vi.fn(async (...args: unknown[]) => {
			calls.push({ fn: 'saveProgress', args });
			if (failWith) throw Object.assign(new Error(failWith), { code: failWith });
		}),
		examSubmit: vi.fn(async () => ({ ok: true }))
	}
}));
vi.mock('../../src/lib/services/backend', () => ({
	backend: async () => ({ files: { upload: async () => ({ path: '' }) } })
}));

const { enqueue, flush, pendingItems } = await import('../../src/lib/offline/outbox');
const { offlineDb } = await import('../../src/lib/offline/db');
const { encrypt, decrypt, generateDeviceKey, sha256Hex } =
	await import('../../src/lib/offline/crypto');

beforeEach(async () => {
	calls.length = 0;
	failWith = null;
	await offlineDb.outbox.clear();
	Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });
});

describe('offline outbox', () => {
	it('keeps only the latest progress per lesson', async () => {
		Object.defineProperty(globalThis.navigator, 'onLine', { value: false, configurable: true });
		await enqueue('progress', 'progress:L1', {
			lessonId: 'L1',
			position: 10,
			percent: 5,
			watched: 10
		});
		await enqueue('progress', 'progress:L1', {
			lessonId: 'L1',
			position: 50,
			percent: 25,
			watched: 40
		});
		const items = await pendingItems();
		expect(items).toHaveLength(1);
		expect(items[0].payload.position).toBe(50);
	});

	it('sends queued items in order when back online and empties the queue', async () => {
		Object.defineProperty(globalThis.navigator, 'onLine', { value: false, configurable: true });
		await enqueue('quiz_submit', 'quiz:c1', {
			lessonId: 'L1',
			answers: {},
			clientId: 'c1',
			startedAt: null
		});
		await enqueue('progress', 'progress:L2', {
			lessonId: 'L2',
			position: 1,
			percent: 1,
			watched: 1
		});
		Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });
		const r = await flush();
		expect(r.sent).toBe(2);
		expect(calls.map((c) => c.fn)).toEqual(['quizSubmit', 'saveProgress']);
		expect(await pendingItems()).toHaveLength(0);
		expect(await offlineDb.quizResults.get('c1')).toBeTruthy();
	});

	it('keeps items on network errors and drops permanently rejected ones', async () => {
		Object.defineProperty(globalThis.navigator, 'onLine', { value: false, configurable: true });
		await enqueue('quiz_submit', 'quiz:c2', {
			lessonId: 'L1',
			answers: {},
			clientId: 'c2',
			startedAt: null
		});
		Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });
		failWith = 'NETWORK';
		await flush();
		expect(await pendingItems()).toHaveLength(1);
		failWith = 'ASSESSMENT_CLOSED';
		const r = await flush();
		expect(r.failed).toEqual(['ASSESSMENT_CLOSED']);
		expect(await pendingItems()).toHaveLength(0);
	});
});

describe('download encryption', () => {
	it('round-trips with the device key and fails with another key', async () => {
		const key = await generateDeviceKey();
		const data = new TextEncoder().encode('درس مشفر').buffer;
		const enc = await encrypt(key, data);
		expect(new Uint8Array(enc.data)).not.toEqual(new Uint8Array(data));
		expect(new TextDecoder().decode(await decrypt(key, enc.iv, enc.data))).toBe('درس مشفر');
		const other = await generateDeviceKey();
		await expect(decrypt(other, enc.iv, enc.data)).rejects.toBeTruthy();
	});

	it('hashes receipts with SHA-256', async () => {
		expect(await sha256Hex(new TextEncoder().encode('abc').buffer)).toBe(
			'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
		);
	});
});
