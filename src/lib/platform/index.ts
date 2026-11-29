/**
 * Platform detection & capabilities. The only module allowed to touch window.Capacitor / __TAURI__.
 * See docs/project/PLATFORM_STRATEGY.md.
 */
import type { PlatformKind } from '../services/types';

interface CapacitorGlobal {
	isNativePlatform?: () => boolean;
	getPlatform?: () => string;
	Plugins?: Record<string, unknown>;
}

const w = (typeof window !== 'undefined' ? window : undefined) as
	| (Window & { Capacitor?: CapacitorGlobal; __TAURI_INTERNALS__?: unknown; __TAURI__?: unknown })
	| undefined;

export const isCapacitor = !!w?.Capacitor?.isNativePlatform?.();
export const isTauri = !!(w && ('__TAURI_INTERNALS__' in w || '__TAURI__' in w));

function detectTv(): boolean {
	if (!w) return false;
	const q = new URLSearchParams(w.location.search);
	if (q.get('tv') === '1') {
		localStorage.setItem('ta3lim.tv', '1');
		return true;
	}
	if (q.get('tv') === '0') localStorage.removeItem('ta3lim.tv');
	if (localStorage.getItem('ta3lim.tv') === '1') return true;
	// Android TV WebViews report "Android TV"/"AFT"/"BRAVIA" etc.; leanback builds also set this flag natively.
	return (
		isCapacitor &&
		/\b(Ta3limTV|Android TV|AFT[A-Z]|BRAVIA|SMART-TV|GoogleTV|MiTV|SHIELD)\b/i.test(
			navigator.userAgent
		)
	);
}

function detectIos(): boolean {
	if (!w) return false;
	return (
		/iPad|iPhone|iPod/.test(navigator.userAgent) ||
		(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
	);
}

export const isTv = detectTv();
export const isIos = detectIos();
export const isStandalone =
	!!w &&
	(w.matchMedia?.('(display-mode: standalone)').matches ||
		(navigator as Navigator & { standalone?: boolean }).standalone === true);

export const kind: PlatformKind = isCapacitor
	? isTv
		? 'android_tv'
		: 'android'
	: isTauri
		? 'windows'
		: isIos
			? 'ios_pwa'
			: 'web';

export const can = {
	/** OS-level screenshot blocking (FLAG_SECURE / SetWindowDisplayAffinity). */
	blockScreenshots: isCapacitor || isTauri,
	nativePush: isCapacitor,
	webPush:
		!isCapacitor &&
		!isTauri &&
		typeof window !== 'undefined' &&
		'PushManager' in window &&
		'serviceWorker' in navigator,
	camera: !isTv,
	nativeUpdates: isCapacitor || isTauri,
	serviceWorker:
		!isCapacitor && !isTauri && typeof navigator !== 'undefined' && 'serviceWorker' in navigator
};

export function deviceName(): string {
	if (!w) return 'unknown';
	const ua = navigator.userAgent;
	if (kind === 'windows') return 'Windows'; // the desktop app (browsers are named «Chrome · Windows»)
	if (kind === 'android_tv') return 'Android TV';
	if (kind === 'android') return (ua.match(/Android [\d.]+; ([^;)]+)/)?.[1] ?? 'Android').trim();
	if (kind === 'ios_pwa') return /iPad/.test(ua) ? 'iPad' : 'iPhone';
	const browser = /Edg\//.test(ua)
		? 'Edge'
		: /Firefox\//.test(ua)
			? 'Firefox'
			: /Chrome\//.test(ua)
				? 'Chrome'
				: /Safari\//.test(ua)
					? 'Safari'
					: 'Browser';
	const os = /Windows/.test(ua)
		? 'Windows'
		: /Mac OS X/.test(ua)
			? 'macOS'
			: /Android/.test(ua)
				? 'Android'
				: /Linux/.test(ua)
					? 'Linux'
					: '';
	return `${browser}${os ? ` — ${os}` : ''}`;
}

const DEVICE_KEY = 'ta3lim.device_id';
/** Stable per-installation identifier (not a hardware id; reinstalling creates a new device). */
export function deviceId(): string {
	let id = localStorage.getItem(DEVICE_KEY);
	if (!id) {
		id = `${kind}-${crypto.randomUUID()}`;
		localStorage.setItem(DEVICE_KEY, id);
	}
	return id;
}

export const appVersion: string =
	typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0';
