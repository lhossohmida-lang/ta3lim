/**
 * Auto-update orchestration for every platform (docs/project/AUTO_UPDATES.md):
 *  - Web/PWA: versioned service worker, "new version" prompt, SKIP_WAITING + reload.
 *  - Android: AppUpdater native plugin (resumable APK download, SHA-256 + signer check, system installer).
 *  - Windows: tauri-plugin-updater (signature verified by Tauri), download in background, relaunch.
 */
import { PUBLIC_RELEASES_BASE_URL, PUBLIC_RELEASE_CHANNEL } from '$app/env/public';
import { appVersion, isCapacitor, isTauri } from './index';
import {
	decideAndroidUpdate,
	validateAndroidManifest,
	type AndroidManifest
} from '../domain/version';

export type UpdatePhase =
	| 'idle'
	| 'checking'
	| 'available'
	| 'downloading'
	| 'ready'
	| 'installing'
	| 'error'
	| 'permission';

interface AppUpdaterPlugin {
	getInfo(): Promise<{ versionCode: number; versionName: string; signerSha256: string }>;
	download(o: { url: string; sha256: string; size: number }): Promise<{ path: string }>;
	verify(o: {
		path: string;
		sha256: string;
		signerSha256: string;
	}): Promise<{ ok: boolean; reason?: string }>;
	canInstall(): Promise<{ allowed: boolean }>;
	openInstallSettings(): Promise<void>;
	install(o: { path: string }): Promise<void>;
	addListener(
		event: 'progress',
		cb: (e: { loaded: number; total: number }) => void
	): Promise<{ remove: () => void }>;
}

class Updater {
	phase = $state<UpdatePhase>('idle');
	version = $state<string | null>(null);
	notes = $state<string>('');
	size = $state<number>(0);
	mandatory = $state(false);
	progress = $state(0);
	error = $state<string | null>(null);
	dismissed = $state(false);

	private swReg: ServiceWorkerRegistration | null = null;
	private updateRequested = false;
	private android: { plugin: AppUpdaterPlugin; manifest: AndroidManifest; path?: string } | null =
		null;
	private tauriUpdate: {
		downloadAndInstall: (
			cb?: (e: { event: string; data?: { contentLength?: number; chunkLength?: number } }) => void
		) => Promise<void>;
	} | null = null;

	async init() {
		if (isCapacitor) {
			await this.checkAndroid();
			setInterval(() => void this.checkAndroid(), 6 * 3600_000);
		} else if (isTauri) {
			await this.checkWindows();
			setInterval(() => void this.checkWindows(), 6 * 3600_000);
		} else {
			await this.initServiceWorker();
		}
	}

	/* ───────────── PWA ───────────── */
	private async initServiceWorker() {
		if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
		try {
			const reg = await navigator.serviceWorker.register('/service-worker.js', { type: 'module' });
			this.swReg = reg;
			const onWaiting = () => {
				if (reg.waiting && navigator.serviceWorker.controller) {
					this.phase = 'ready';
					this.version = 'web';
				}
			};
			onWaiting();
			reg.addEventListener('updatefound', () => {
				reg.installing?.addEventListener('statechange', onWaiting);
			});
			// Reload only after the user accepted an update (SKIP_WAITING). The very first install also
			// fires controllerchange (clients.claim) and must NOT reload the page mid-use.
			navigator.serviceWorker.addEventListener('controllerchange', () => {
				if (!this.updateRequested) return;
				this.updateRequested = false;
				location.reload();
			});
			document.addEventListener(
				'visibilitychange',
				() => document.visibilityState === 'visible' && void reg.update()
			);
			setInterval(() => void reg.update(), 3600_000);
		} catch (e) {
			console.warn('service worker registration failed', e);
		}
	}

	/* ───────────── Android ───────────── */
	private async checkAndroid() {
		try {
			this.phase = 'checking';
			const { registerPlugin } = await import('@capacitor/core');
			const plugin = registerPlugin<AppUpdaterPlugin>('AppUpdater');
			const info = await plugin.getInfo();
			const res = await fetch(
				`${PUBLIC_RELEASES_BASE_URL}/${PUBLIC_RELEASE_CHANNEL}/android.json?t=${Date.now()}`,
				{ cache: 'no-store' }
			);
			if (!res.ok) throw new Error(`manifest ${res.status}`);
			const manifest: unknown = await res.json();
			if (!validateAndroidManifest(manifest)) throw new Error('invalid manifest');
			if (manifest.signerSha256.toUpperCase() !== info.signerSha256.toUpperCase())
				throw new Error('signer mismatch in manifest');
			const decision = decideAndroidUpdate(info.versionCode, manifest);
			if (decision.kind === 'none') {
				this.phase = 'idle';
				return;
			}
			this.android = { plugin, manifest };
			this.version = manifest.version;
			this.notes = manifest.notes ?? '';
			this.size = manifest.size;
			this.mandatory = decision.kind === 'mandatory';
			this.phase = 'available';
		} catch (e) {
			this.phase = 'idle';
			console.warn('android update check failed', e);
		}
	}

	/* ───────────── Windows ───────────── */
	private async checkWindows() {
		try {
			this.phase = 'checking';
			const { check } = await import('@tauri-apps/plugin-updater');
			const update = await check();
			if (!update) {
				this.phase = 'idle';
				return;
			}
			this.tauriUpdate = update;
			this.version = update.version;
			this.notes = update.body ?? '';
			this.phase = 'available';
		} catch (e) {
			this.phase = 'idle';
			console.warn('windows update check failed', e);
		}
	}

	async checkNow(): Promise<boolean> {
		if (isCapacitor) await this.checkAndroid();
		else if (isTauri) await this.checkWindows();
		else await this.swReg?.update();
		return this.phase === 'available' || this.phase === 'ready';
	}

	/** User pressed "update now". */
	async install() {
		this.error = null;
		try {
			if (this.phase === 'ready' && this.swReg?.waiting) {
				this.updateRequested = true;
				this.swReg.waiting.postMessage({ type: 'SKIP_WAITING' });
				return;
			}
			if (this.android) {
				const { plugin, manifest } = this.android;
				const allowed = await plugin.canInstall();
				if (!allowed.allowed) {
					this.phase = 'permission';
					await plugin.openInstallSettings();
					return;
				}
				if (!this.android.path) {
					this.phase = 'downloading';
					const sub = await plugin.addListener(
						'progress',
						(e) => (this.progress = e.total ? Math.round((e.loaded / e.total) * 100) : 0)
					);
					const { path } = await plugin.download({
						url: manifest.url,
						sha256: manifest.sha256,
						size: manifest.size
					});
					sub.remove();
					const v = await plugin.verify({
						path,
						sha256: manifest.sha256,
						signerSha256: manifest.signerSha256
					});
					if (!v.ok) throw new Error(v.reason ?? 'verify');
					this.android.path = path;
				}
				this.phase = 'installing';
				await plugin.install({ path: this.android.path });
				this.phase = 'ready';
				return;
			}
			if (this.tauriUpdate) {
				this.phase = 'downloading';
				let total = 0;
				let got = 0;
				await this.tauriUpdate.downloadAndInstall((ev) => {
					if (ev.event === 'Started') total = ev.data?.contentLength ?? 0;
					if (ev.event === 'Progress') {
						got += ev.data?.chunkLength ?? 0;
						this.progress = total ? Math.round((got / total) * 100) : 0;
					}
				});
				this.phase = 'installing';
				const { relaunch } = await import('@tauri-apps/plugin-process');
				await relaunch();
			}
		} catch (e) {
			this.phase = 'error';
			this.error = e instanceof Error ? e.message : String(e);
		}
	}

	get current(): string {
		return appVersion;
	}
}

export const updater = new Updater();
