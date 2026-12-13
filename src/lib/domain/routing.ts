import type { Me } from '../services/types';
import type { SessionStatus } from '../stores/session.svelte';

export const PUBLIC_ROUTES = ['/welcome', '/login', '/register', '/recover', '/auth/callback'];
/** Reachable both signed in and signed out. */
export const NEUTRAL_ROUTES = ['/reset-password', '/offline'];

const STUDENT_ROUTES = [
	'/home',
	'/subjects',
	'/spaces',
	'/lessons',
	'/games',
	'/bank',
	'/deadlines',
	'/downloads',
	'/subscription',
	'/search'
];
const SHARED_ROUTES = ['/live', '/notifications', '/settings'];

function isContentPreview(path: string): boolean {
	const parts = path.split('/').filter(Boolean);
	return (parts[0] === 'spaces' || parts[0] === 'lessons') && parts.length === 2;
}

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
	if (path === '/onboarding' && me?.role !== 'student') return homeFor(me);
	if (
		me?.role === 'admin' &&
		!me.is_admin_effective &&
		(path.startsWith('/admin') || path === '/mfa')
	)
		return path === '/mfa' ? null : '/mfa';
	if (me?.role === 'admin' && me.is_admin_effective && path === '/mfa') return '/admin';
	if (path === '/mfa' && me?.role !== 'admin') return homeFor(me);
	if (me?.role === 'admin' && path.startsWith('/teacher')) return '/admin';
	if (me?.role === 'teacher' && path.startsWith('/admin')) return '/teacher';
	if (me?.role === 'student' && (path.startsWith('/admin') || path.startsWith('/teacher')))
		return '/home';
	if (
		(me?.role === 'admin' || me?.role === 'teacher') &&
		(path.startsWith('/spaces') || path.startsWith('/lessons'))
	)
		return isContentPreview(path) ? null : homeFor(me);
	const staffStudentRoutes = STUDENT_ROUTES.filter((r) => r !== '/spaces' && r !== '/lessons');
	if (me?.role === 'admin' && matches(path, staffStudentRoutes)) return '/admin';
	if (me?.role === 'teacher' && matches(path, staffStudentRoutes)) return '/teacher';
	if (me?.role === 'student' && matches(path, [...SHARED_ROUTES, '/chat', ...STUDENT_ROUTES]))
		return null;
	if (me?.role === 'teacher' && matches(path, [...SHARED_ROUTES, '/chat', '/teacher'])) return null;
	if (me?.role === 'admin' && matches(path, [...SHARED_ROUTES, '/admin'])) return null;
	return null;
}
