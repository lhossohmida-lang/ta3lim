// Push delivery (NOTIF-02/03). Triggered by a Database Webhook on `notifications` INSERT.
// Sends FCM HTTP v1 messages to every registered token of the user; prunes dead tokens.
// Secrets: FCM_SERVICE_ACCOUNT_JSON (Firebase service account), PUSH_WEBHOOK_SECRET (shared with the webhook header).
import { safeEqual, serviceClient } from '../_shared/common.ts';

interface ServiceAccount {
	client_email: string;
	private_key: string;
	project_id: string;
}

let cached: { token: string; exp: number } | null = null;

function b64url(data: ArrayBuffer | string): string {
	const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
	let s = '';
	for (const b of bytes) s += String.fromCharCode(b);
	return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function accessToken(sa: ServiceAccount): Promise<string> {
	if (cached && cached.exp > Date.now() + 60_000) return cached.token;
	const now = Math.floor(Date.now() / 1000);
	const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
	const claims = b64url(
		JSON.stringify({
			iss: sa.client_email,
			scope: 'https://www.googleapis.com/auth/firebase.messaging',
			aud: 'https://oauth2.googleapis.com/token',
			iat: now,
			exp: now + 3600
		})
	);
	const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
	const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
	const key = await crypto.subtle.importKey(
		'pkcs8',
		der,
		{ name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
		false,
		['sign']
	);
	const sig = await crypto.subtle.sign(
		'RSASSA-PKCS1-v1_5',
		key,
		new TextEncoder().encode(`${header}.${claims}`)
	);
	const res = await fetch('https://oauth2.googleapis.com/token', {
		method: 'POST',
		headers: { 'content-type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
			assertion: `${header}.${claims}.${b64url(sig)}`
		})
	});
	if (!res.ok) throw new Error(`oauth ${res.status}`);
	const body = (await res.json()) as { access_token: string; expires_in: number };
	cached = { token: body.access_token, exp: Date.now() + body.expires_in * 1000 };
	return body.access_token;
}

Deno.serve(async (req) => {
	const secret = Deno.env.get('PUSH_WEBHOOK_SECRET') ?? '';
	if (!secret || !safeEqual(req.headers.get('x-webhook-secret') ?? '', secret))
		return new Response('forbidden', { status: 403 });

	const saJson = Deno.env.get('FCM_SERVICE_ACCOUNT_JSON');
	if (!saJson)
		return new Response(JSON.stringify({ skipped: 'FCM not configured' }), { status: 200 });
	const sa = JSON.parse(saJson) as ServiceAccount;

	const payload = (await req.json()) as {
		type: string;
		record?: {
			id: number;
			user_id: string;
			title: string;
			body: string;
			data: Record<string, unknown>;
		};
	};
	const n = payload.record;
	if (payload.type !== 'INSERT' || !n) return new Response('ignored');

	const sb = serviceClient();
	const { data: tokens } = await sb
		.from('push_tokens')
		.select('token, platform')
		.eq('user_id', n.user_id);
	if (!tokens?.length) return new Response(JSON.stringify({ sent: 0 }));

	const auth = await accessToken(sa);
	let sent = 0;
	for (const t of tokens) {
		const res = await fetch(
			`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`,
			{
				method: 'POST',
				headers: { authorization: `Bearer ${auth}`, 'content-type': 'application/json' },
				body: JSON.stringify({
					message: {
						token: t.token,
						notification: { title: n.title, body: n.body },
						data: {
							route: String(n.data?.route ?? '/notifications'),
							notification_id: String(n.id)
						},
						android: {
							priority: 'high',
							notification: { channel_id: 'default', icon: 'ic_stat_notify', color: '#0F7B66' }
						},
						webpush: { fcm_options: { link: String(n.data?.route ?? '/notifications') } }
					}
				})
			}
		);
		if (res.ok) sent++;
		else if (res.status === 404 || res.status === 400) {
			const err = await res.text();
			if (/UNREGISTERED|INVALID_ARGUMENT/.test(err))
				await sb.from('push_tokens').delete().eq('token', t.token);
		}
	}
	await sb.from('notifications').update({ pushed_at: new Date().toISOString() }).eq('id', n.id);
	return new Response(JSON.stringify({ sent }), {
		headers: { 'content-type': 'application/json' }
	});
});
