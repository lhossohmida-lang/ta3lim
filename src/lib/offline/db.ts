import Dexie, { type Table } from 'dexie';

export type OutboxKind = 'quiz_submit' | 'exam_submit' | 'progress';

export interface OutboxItem {
	id?: number;
	kind: OutboxKind;
	/** Deduplication key: a newer item with the same key replaces the older one (e.g. progress). */
	key: string;
	payload: Record<string, unknown>;
	createdAt: number;
	attempts: number;
	lastError?: string;
}

export interface DownloadAsset {
	id: string;
	kind: string;
	name: string;
	mime: string;
	size: number;
	blobKey: string;
}

export interface DownloadRecord {
	lessonId: string;
	title: string;
	type: string;
	subjectName: string;
	assets: DownloadAsset[];
	licenseExpiresAt: string;
	savedAt: number;
	bytes: number;
}

export interface EncryptedBlob {
	key: string;
	iv: Uint8Array;
	data: ArrayBuffer;
	mime: string;
}

export interface CacheEntry {
	key: string;
	value: unknown;
	at: number;
}

export interface QuizResultRecord {
	clientId: string;
	lessonId: string;
	result: unknown;
	at: number;
}

class OfflineDb extends Dexie {
	outbox!: Table<OutboxItem, number>;
	downloads!: Table<DownloadRecord, string>;
	blobs!: Table<EncryptedBlob, string>;
	keys!: Table<{ id: string; key: CryptoKey }, string>;
	cache!: Table<CacheEntry, string>;
	quizResults!: Table<QuizResultRecord, string>;
	meta!: Table<{ id: string; value: unknown }, string>;

	constructor() {
		super('ta3lim-offline');
		this.version(1).stores({
			outbox: '++id, kind, key, createdAt',
			downloads: 'lessonId, savedAt',
			blobs: 'key',
			keys: 'id',
			cache: 'key, at',
			quizResults: 'clientId, lessonId',
			meta: 'id'
		});
	}
}

export const offlineDb = new OfflineDb();
