/**
 * In-app offline downloads: files are encrypted on the device, bound to a server-issued license
 * that expires (default 14 days) and is re-validated against the subscription when online.
 */
import { offlineDb, type DownloadRecord } from './db';
import { decrypt, encrypt, generateDeviceKey, licenseValid } from './crypto';
import { api } from '../services/api';
import { backend } from '../services/backend';
import { deviceId } from '../platform';
import type { LessonPage } from '../services/types';
import { ApiError } from '../services/driver/types';

async function deviceKey(): Promise<CryptoKey> {
	const existing = await offlineDb.keys.get('master');
	if (existing) return existing.key;
	const key = await generateDeviceKey();
	await offlineDb.keys.put({ id: 'master', key });
	return key;
}

async function lastServerNow(): Promise<number | null> {
	const m = await offlineDb.meta.get('server_now');
	return typeof m?.value === 'number' ? m.value : null;
}

export async function rememberServerNow(iso: string | null | undefined) {
	if (!iso) return;
	const t = new Date(iso).getTime();
	const prev = (await lastServerNow()) ?? 0;
	if (t > prev) await offlineDb.meta.put({ id: 'server_now', value: t });
}

export function isDownloadable(page: LessonPage): boolean {
	return (
		page.access &&
		page.lesson.downloadable &&
		page.assets.length > 0 &&
		page.assets.every((a) => !/\.m3u8$/i.test(a.path))
	);
}

async function fetchWithProgress(
	url: string,
	onProgress: (loaded: number, total: number) => void
): Promise<ArrayBuffer> {
	const res = await fetch(url);
	if (!res.ok || !res.body) throw new ApiError('NETWORK', `download failed: ${res.status}`);
	const total = Number(res.headers.get('content-length')) || 0;
	const reader = res.body.getReader();
	const chunks: Uint8Array[] = [];
	let loaded = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		chunks.push(value);
		loaded += value.length;
		onProgress(loaded, total);
	}
	const out = new Uint8Array(loaded);
	let offset = 0;
	for (const c of chunks) {
		out.set(c, offset);
		offset += c.length;
	}
	return out.buffer;
}

export async function downloadLesson(
	page: LessonPage,
	onProgress: (pct: number) => void
): Promise<DownloadRecord> {
	if (!isDownloadable(page)) throw new ApiError('NOT_DOWNLOADABLE');
	const license = await api.issueLicense(page.lesson.id, deviceId());
	const b = await backend();
	const key = await deviceKey();
	const totalBytes =
		page.assets.reduce((s, a) => s + (Number(a.size_bytes) || 0), 0) || page.assets.length;
	let done = 0;
	const assets: DownloadRecord['assets'] = [];
	for (const a of page.assets) {
		const url = await b.files.signedUrl('lesson-content', a.path, 3600);
		const buf = await fetchWithProgress(url, (loaded) =>
			onProgress(Math.min(99, ((done + loaded) / totalBytes) * 100))
		);
		const enc = await encrypt(key, buf);
		const blobKey = `${page.lesson.id}/${a.id}`;
		await offlineDb.blobs.put({ key: blobKey, iv: enc.iv, data: enc.data, mime: a.mime });
		done += Number(a.size_bytes) || buf.byteLength;
		assets.push({
			id: a.id,
			kind: a.kind,
			name: a.file_name,
			mime: a.mime,
			size: buf.byteLength,
			blobKey
		});
	}
	const record: DownloadRecord = {
		lessonId: page.lesson.id,
		title: page.lesson.title,
		type: page.lesson.type,
		subjectName: page.subject.name_ar,
		assets,
		licenseExpiresAt: license.expires_at,
		savedAt: Date.now(),
		bytes: assets.reduce((s, a) => s + a.size, 0)
	};
	await offlineDb.downloads.put(record);
	await rememberServerNow(page.server_now);
	onProgress(100);
	return record;
}

export async function getDownload(lessonId: string): Promise<DownloadRecord | undefined> {
	return offlineDb.downloads.get(lessonId);
}

export async function listDownloads(): Promise<(DownloadRecord & { valid: boolean })[]> {
	const last = await lastServerNow();
	const rows = await offlineDb.downloads.orderBy('savedAt').reverse().toArray();
	return rows.map((r) => ({ ...r, valid: licenseValid(r.licenseExpiresAt, Date.now(), last) }));
}

/** Decrypts an asset into an object URL, refusing when the license is no longer valid. */
export async function openAsset(lessonId: string, assetId: string): Promise<string> {
	const rec = await offlineDb.downloads.get(lessonId);
	if (!rec) throw new ApiError('NOT_FOUND');
	if (!licenseValid(rec.licenseExpiresAt, Date.now(), await lastServerNow()))
		throw new ApiError('LICENSE_EXPIRED');
	const asset = rec.assets.find((a) => a.id === assetId);
	if (!asset) throw new ApiError('NOT_FOUND');
	const blob = await offlineDb.blobs.get(asset.blobKey);
	if (!blob) throw new ApiError('NOT_FOUND');
	const plain = await decrypt(await deviceKey(), blob.iv, blob.data);
	return URL.createObjectURL(new Blob([plain], { type: blob.mime }));
}

export async function removeDownload(lessonId: string): Promise<void> {
	const rec = await offlineDb.downloads.get(lessonId);
	if (!rec) return;
	await offlineDb.transaction('rw', offlineDb.downloads, offlineDb.blobs, async () => {
		for (const a of rec.assets) await offlineDb.blobs.delete(a.blobKey);
		await offlineDb.downloads.delete(lessonId);
	});
}

/** Online: renew every license (or delete content whose access was lost — e.g. subscription ended). */
export async function refreshLicenses(): Promise<{ renewed: number; revoked: number }> {
	const rows = await offlineDb.downloads.toArray();
	if (!rows.length) return { renewed: 0, revoked: 0 };
	const res = await api.refreshLicenses(
		deviceId(),
		rows.map((r) => r.lessonId)
	);
	await rememberServerNow(res.server_now);
	let renewed = 0;
	let revoked = 0;
	for (const r of rows) {
		const exp = res.licenses[r.lessonId];
		if (exp) {
			await offlineDb.downloads.update(r.lessonId, { licenseExpiresAt: exp });
			renewed++;
		} else {
			await removeDownload(r.lessonId);
			revoked++;
		}
	}
	return { renewed, revoked };
}

export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
	if (!navigator.storage?.estimate) return null;
	const e = await navigator.storage.estimate();
	return { usage: e.usage ?? 0, quota: e.quota ?? 0 };
}
