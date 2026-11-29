/**
 * Content encryption for offline downloads: AES-GCM-256 with a device-local, NON-extractable key.
 * Files copied out of the app's storage are unreadable; this deters casual copying, it is not DRM.
 */
export async function generateDeviceKey(): Promise<CryptoKey> {
	return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function encrypt(
	key: CryptoKey,
	data: ArrayBuffer
): Promise<{ iv: Uint8Array; data: ArrayBuffer }> {
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const out = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);
	return { iv, data: out };
}

export async function decrypt(
	key: CryptoKey,
	iv: Uint8Array,
	data: ArrayBuffer
): Promise<ArrayBuffer> {
	return crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, data);
}

export async function sha256Hex(data: ArrayBuffer | Blob): Promise<string> {
	const buf = data instanceof Blob ? await data.arrayBuffer() : data;
	const digest = await crypto.subtle.digest('SHA-256', buf);
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * A license is usable only if it has not expired AND the device clock was not moved backwards
 * since the last time we saw the server clock (simple rollback protection).
 */
export function licenseValid(
	expiresAt: string | null | undefined,
	now: number,
	lastServerNow: number | null
): boolean {
	if (!expiresAt) return false;
	const exp = new Date(expiresAt).getTime();
	if (Number.isNaN(exp)) return false;
	if (lastServerNow !== null && now + 5 * 60_000 < lastServerNow) return false; // clock rolled back
	return now < exp;
}
