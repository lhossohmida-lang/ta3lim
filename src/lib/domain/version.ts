/** SemVer helpers shared by the app updater and scripts/release.mjs (see docs/project/AUTO_UPDATES.md). */

export function parseVersion(v: string): [number, number, number] {
	const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v.trim());
	if (!m) throw new Error(`invalid version: ${v}`);
	return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function compareVersions(a: string, b: string): number {
	const pa = parseVersion(a);
	const pb = parseVersion(b);
	for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
	return 0;
}

/** Android versionCode: MAJOR*10000 + MINOR*100 + PATCH (always increases with the version). */
export function versionCode(v: string): number {
	const [maj, min, pat] = parseVersion(v);
	if (min > 99 || pat > 99) throw new Error('minor/patch must be ≤ 99');
	return maj * 10000 + min * 100 + pat;
}

export interface AndroidManifest {
	version: string;
	versionCode: number;
	minSupportedVersionCode?: number;
	url: string;
	sha256: string;
	size: number;
	signerSha256: string;
	notes?: string;
	publishedAt?: string;
	mandatory?: boolean;
}

export function validateAndroidManifest(m: unknown): m is AndroidManifest {
	if (!m || typeof m !== 'object') return false;
	const x = m as Record<string, unknown>;
	return (
		typeof x.version === 'string' &&
		/^\d+\.\d+\.\d+$/.test(x.version) &&
		typeof x.versionCode === 'number' &&
		x.versionCode === versionCode(x.version) &&
		typeof x.url === 'string' &&
		/^https:\/\//.test(x.url) &&
		typeof x.sha256 === 'string' &&
		/^[0-9a-f]{64}$/.test(x.sha256) &&
		typeof x.size === 'number' &&
		x.size > 0 &&
		typeof x.signerSha256 === 'string' &&
		x.signerSha256.length > 0
	);
}

export type UpdateDecision =
	{ kind: 'none' } | { kind: 'optional'; version: string } | { kind: 'mandatory'; version: string };

export function decideAndroidUpdate(installedCode: number, m: AndroidManifest): UpdateDecision {
	if (m.versionCode <= installedCode) return { kind: 'none' };
	const mandatory =
		!!m.mandatory ||
		(m.minSupportedVersionCode !== undefined && installedCode < m.minSupportedVersionCode);
	return mandatory
		? { kind: 'mandatory', version: m.version }
		: { kind: 'optional', version: m.version };
}
