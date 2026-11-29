// Shared helpers for Ta3lim Edge Functions (Deno). Secrets come from `supabase secrets set …`.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? '*').split(',').map((s) => s.trim());

export function cors(req: Request): Record<string, string> {
	const origin = req.headers.get('origin') ?? '';
	const allow =
		ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin)
			? origin || '*'
			: ALLOWED_ORIGINS[0];
	return {
		'access-control-allow-origin': allow,
		'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
		'access-control-allow-methods': 'POST, OPTIONS',
		vary: 'origin'
	};
}

export function json(req: Request, body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json', ...cors(req) }
	});
}

export function errorResponse(req: Request, code: string, status = 400): Response {
	return json(req, { error: code }, status);
}

/** Client acting AS the caller (RLS + RPC authorization apply). */
export function userClient(req: Request): SupabaseClient {
	return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
		global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
		auth: { persistSession: false }
	});
}

/** Privileged client (bypasses RLS) — only for provider callbacks and push delivery. */
export function serviceClient(): SupabaseClient {
	return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
		auth: { persistSession: false }
	});
}

export function codeOf(err: { message?: string } | null): string {
	const m = err?.message?.match(/\b([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+|FORBIDDEN)\b/);
	return m ? m[1] : 'UNKNOWN';
}

/** Constant-time comparison for secrets/signatures. */
export function safeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let r = 0;
	for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return r === 0;
}

export async function hmacHex(secret: string, data: string): Promise<string> {
	const key = await crypto.subtle.importKey(
		'raw',
		new TextEncoder().encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
	return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
