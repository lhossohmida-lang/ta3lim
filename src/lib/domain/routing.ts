import type { Me } from '../services/types';
import type { SessionStatus } from '../stores/session.svelte';

export const PUBLIC_ROUTES = ['/welcome', '/login', '/register', '/recover', '/auth/callback'];
/** Reachable both signed in and signed out. */
export const NEUTRAL_ROUTES = ['/reset-password', '/offline'];

export function homeFor(me: Me | null): string {
	if (!me) return '/welcome';
	if (me.role === 'admin') return '/admin';
	if (me.role === 'teacher') return '/teacher';
	return '/home';
}

const matches = (path: string, list: string[]) =>
	list.some((r) => path === r || path.startsWith(r + '/'));

/**
 * Client-side navigation guard (UX only — the server enforces every rule again).
 * Returns the path to redirect to, or null to stay.
 */
export function guard(path: string, status: SessionStatus, me: Me | null): string | null {
	if (status === 'loading') return null;
	if (matches(path, NEUTRAL_ROUTES)) return null;
	const isPublic = path === '/' || matches(path, PUBLIC_ROUTES);
	if (status === 'signed_out' || status === 'device_revoked')
		return isPublic && path !== '/' ? null : '/welcome';
	if (status === 'device_limit') return path === '/devices/limit' ? null : '/devices/limit';
	if (status === 'error') return null;
	// ready
	if (path === '/devices/limit') return homeFor(me);
	if (isPublic) return homeFor(me);
	if (me && me.role === 'student' && !me.onboarded && path !== '/onboarding') return '/onboarding';
	if (
		me?.role === 'admin' &&
		!me.is_admin_effective &&
		(path.startsWith('/admin') || path === '/mfa')
	)
		return path === '/mfa' ? null : '/mfa';
	if (path.startsWith('/admin') && me?.role !== 'admin') return homeFor(me);
	if (path.startsWith('/teacher') && me?.role !== 'teacher' && me?.role !== 'admin')
		return homeFor(me);
	return null;
}
