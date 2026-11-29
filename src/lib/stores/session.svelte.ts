/**
 * Session lifecycle: auth state → device registration (3-device limit, server enforced) → profile.
 * Screens read `session.me`, `session.status` and the role helpers; nothing here is a security control.
 */
import { backend } from '../services/backend';
import { api } from '../services/api';
import type { Me, DeviceRow } from '../services/types';
import type { Session } from '../services/driver/types';
import { deviceId, deviceName, kind } from '../platform';
import { i18n } from '../i18n/index.svelte';

export type SessionStatus =
	'loading' | 'signed_out' | 'device_limit' | 'device_revoked' | 'ready' | 'error';

class SessionStore {
	status = $state<SessionStatus>('loading');
	auth = $state<Session | null>(null);
	me = $state<Me | null>(null);
	limitDevices = $state<DeviceRow[]>([]);
	error = $state<string | null>(null);
	private started = false;
	private loading: Promise<void> | null = null;

	get role() {
		return this.me?.role ?? null;
	}
	get isAdmin() {
		return this.me?.role === 'admin';
	}
	get isTeacher() {
		return this.me?.role === 'teacher';
	}
	get isStaff() {
		return this.me?.role === 'admin' || this.me?.role === 'teacher';
	}
	get subscribed() {
		return !!this.me?.subscribed || this.isStaff;
	}
	/** Admin signed in without the second factor yet. */
	get needsMfa() {
		return this.me?.role === 'admin' && !this.me.is_admin_effective;
	}

	async start() {
		if (this.started) return;
		this.started = true;
		const b = await backend();
		b.auth.onChange((s) => {
			const changed =
				s?.sessionId !== this.auth?.sessionId ||
				s?.aal !== this.auth?.aal ||
				s?.userId !== this.auth?.userId;
			this.auth = s;
			if (changed) void this.refresh();
		});
		this.auth = await b.auth.getSession();
		await this.refresh();
	}

	refresh(): Promise<void> {
		this.loading ??= this.load().finally(() => (this.loading = null));
		return this.loading;
	}

	private async load() {
		try {
			const b = await backend();
			const s = await b.auth.getSession();
			this.auth = s;
			if (!s) {
				this.me = null;
				this.status = 'signed_out';
				return;
			}
			const reg = await api.registerDevice(deviceId(), kind, deviceName());
			if (!reg.ok) {
				this.me = await api.me();
				if (reg.code === 'DEVICE_LIMIT') {
					this.limitDevices = reg.devices;
					this.status = 'device_limit';
				} else {
					this.status = 'device_revoked';
					await b.auth.signOut();
				}
				return;
			}
			this.me = await api.me();
			if (
				this.me?.locale &&
				this.me.locale !== i18n.locale &&
				!localStorage.getItem('ta3lim.locale')
			)
				i18n.set(this.me.locale);
			this.status = 'ready';
			this.error = null;
		} catch (e) {
			this.error = e instanceof Error ? e.message : String(e);
			// offline with a cached session: keep the app usable with downloaded content
			this.status = this.me ? 'ready' : this.auth ? 'error' : 'signed_out';
		}
	}

	async reloadMe() {
		this.me = await api.me();
	}

	async signOut() {
		const b = await backend();
		await b.auth.signOut();
		this.me = null;
		this.auth = null;
		this.status = 'signed_out';
	}
}

export const session = new SessionStore();
