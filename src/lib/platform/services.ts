/**
 * Starts platform integrations after the app shell mounts: updater, OAuth deep links,
 * push registration, license refresh, Android back button. Each piece degrades gracefully.
 */
import { goto } from '$app/navigation';
import {
	PUBLIC_FIREBASE_API_KEY,
	PUBLIC_FIREBASE_APP_ID,
	PUBLIC_FIREBASE_PROJECT_ID,
	PUBLIC_FIREBASE_SENDER_ID,
	PUBLIC_FIREBASE_VAPID_KEY
} from '$app/env/public';
import { can, isCapacitor, isTauri, kind } from './index';
import { updater } from './updater.svelte';
import { backend } from '../services/backend';
import { api } from '../services/api';
import { connectivity } from '../stores/connectivity.svelte';
import { session } from '../stores/session.svelte';

let started = false;

export async function startPlatformServices(): Promise<void> {
	if (started) return;
	started = true;
	void updater.init().catch(() => undefined);
	void listenDeepLinks();
	if (isCapacitor) void androidBackButton();
	connectivity.onReconnect(() => void refreshLicensesQuietly());
	setTimeout(() => void refreshLicensesQuietly(), 5000);
}

async function refreshLicensesQuietly() {
	if (session.status !== 'ready') return;
	try {
		const { refreshLicenses } = await import('../offline/downloads');
		await refreshLicenses();
	} catch {
		/* offline or nothing downloaded */
	}
}

/** OAuth (Google) returns to app.t3lime://auth/callback (Android) or ta3lim://auth/callback (Windows). */
async function listenDeepLinks() {
	const handle = async (url: string) => {
		if (!url.includes('auth/callback')) return;
		const b = await backend();
		const ok = await b.auth.handleRedirect(url).catch(() => false);
		if (isCapacitor) {
			const { Browser } = await import('@capacitor/browser');
			await Browser.close().catch(() => undefined);
		}
		if (ok) {
			await session.refresh();
			await goto('/', { replace: true });
		}
	};
	if (isCapacitor) {
		const { App } = await import('@capacitor/app');
		await App.addListener('appUrlOpen', (e) => void handle(e.url));
	} else if (isTauri) {
		try {
			const { onOpenUrl } = await import('@tauri-apps/plugin-deep-link');
			await onOpenUrl((urls) => urls.forEach((u) => void handle(u)));
		} catch {
			/* plugin not available in this build */
		}
	}
}

async function androidBackButton() {
	const { App } = await import('@capacitor/app');
	await App.addListener('backButton', ({ canGoBack }) => {
		const dlg = document.querySelector('dialog[open]') as HTMLDialogElement | null;
		if (dlg) dlg.close();
		else if (canGoBack && location.pathname !== '/' && location.pathname !== '/home')
			history.back();
		else void App.minimizeApp();
	});
}

/** Toggle OS-level screenshot/recording protection where the platform supports it. */
export async function setSecureScreen(on: boolean): Promise<boolean> {
	try {
		if (isCapacitor) {
			const { registerPlugin } = await import('@capacitor/core');
			const p = registerPlugin<{ enable(): Promise<void>; disable(): Promise<void> }>(
				'SecureScreen'
			);
			await (on ? p.enable() : p.disable());
			return true;
		}
		if (isTauri) {
			const { getCurrentWindow } = await import('@tauri-apps/api/window');
			await getCurrentWindow().setContentProtected(on);
			return true;
		}
	} catch (e) {
		console.warn('secure screen unavailable', e);
	}
	return false;
}

export type PushResult = 'enabled' | 'denied' | 'unavailable';

/** Ask permission and register this device's push token with the server. */
export async function enablePush(): Promise<PushResult> {
	try {
		if (isCapacitor) {
			const { PushNotifications } = await import('@capacitor/push-notifications');
			const perm = await PushNotifications.requestPermissions();
			if (perm.receive !== 'granted') return 'denied';
			const token = await new Promise<string>((resolve, reject) => {
				void PushNotifications.addListener('registration', (t) => resolve(t.value));
				void PushNotifications.addListener('registrationError', (e) => reject(new Error(e.error)));
				void PushNotifications.register();
			});
			await api.registerPushToken(token, kind);
			await PushNotifications.addListener('pushNotificationActionPerformed', (a) => {
				const route = (a.notification.data as { route?: string } | undefined)?.route;
				if (route) void goto(route);
			});
			return 'enabled';
		}
		if (can.webPush && PUBLIC_FIREBASE_VAPID_KEY && PUBLIC_FIREBASE_API_KEY) {
			const perm = await Notification.requestPermission();
			if (perm !== 'granted') return 'denied';
			const reg = await navigator.serviceWorker.ready;
			const { initializeApp } = await import('firebase/app');
			const { getMessaging, getToken } = await import('firebase/messaging');
			const app = initializeApp({
				apiKey: PUBLIC_FIREBASE_API_KEY,
				projectId: PUBLIC_FIREBASE_PROJECT_ID,
				messagingSenderId: PUBLIC_FIREBASE_SENDER_ID,
				appId: PUBLIC_FIREBASE_APP_ID
			});
			const token = await getToken(getMessaging(app), {
				vapidKey: PUBLIC_FIREBASE_VAPID_KEY,
				serviceWorkerRegistration: reg
			});
			await api.registerPushToken(token, kind);
			return 'enabled';
		}
	} catch (e) {
		console.warn('push registration failed', e);
	}
	return 'unavailable';
}
