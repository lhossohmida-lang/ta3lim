// Live streaming provider bridge (LIVE-04/07). Deployed with --no-verify-jwt because it also receives
// provider webhooks; user calls are authorised by forwarding the caller's JWT to live_join().
//
// POST { action: "create", live_id }          (teacher/admin)  → provisions RTMPS ingest + HLS playback
// POST <Cloudflare Stream webhook>            (provider)       → live started/ended, recording → replay lesson
//
// Secrets: LIVE_PROVIDER (mock|cloudflare), CF_ACCOUNT_ID, CF_STREAM_TOKEN, CF_STREAM_CUSTOMER_CODE, LIVE_WEBHOOK_SECRET
import {
	codeOf,
	cors,
	errorResponse,
	hmacHex,
	json,
	safeEqual,
	serviceClient,
	userClient
} from '../_shared/common.ts';

const PROVIDER = Deno.env.get('LIVE_PROVIDER') ?? 'mock';
const CF_ACCOUNT = Deno.env.get('CF_ACCOUNT_ID') ?? '';
const CF_TOKEN = Deno.env.get('CF_STREAM_TOKEN') ?? '';
const CF_CODE = Deno.env.get('CF_STREAM_CUSTOMER_CODE') ?? '';
const WEBHOOK_SECRET = Deno.env.get('LIVE_WEBHOOK_SECRET') ?? '';
const DEMO_HLS = 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8';

async function createCloudflareInput(liveId: string) {
	const res = await fetch(
		`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/stream/live_inputs`,
		{
			method: 'POST',
			headers: { authorization: `Bearer ${CF_TOKEN}`, 'content-type': 'application/json' },
			body: JSON.stringify({
				meta: { name: `ta3lim-${liveId}` },
				recording: { mode: 'automatic', timeoutSeconds: 60 },
				deleteRecordingAfterDays: null
			})
		}
	);
	const body = (await res.json()) as {
		success: boolean;
		result: { uid: string; rtmps: { url: string; streamKey: string } };
	};
	if (!body.success) throw new Error('cloudflare create failed');
	return {
		ref: body.result.uid,
		ingest: body.result.rtmps.url,
		key: body.result.rtmps.streamKey,
		playback: `https://customer-${CF_CODE}.cloudflarestream.com/${body.result.uid}/manifest/video.m3u8`
	};
}

/** Cloudflare signs webhooks: Webhook-Signature: time=<unix>,sig1=<hex hmac(time.body)>. */
async function verifyCloudflare(req: Request, raw: string): Promise<boolean> {
	const header = req.headers.get('webhook-signature') ?? '';
	const parts = Object.fromEntries(
		header.split(',').map((kv) => kv.split('=') as [string, string])
	);
	if (!parts.time || !parts.sig1 || !WEBHOOK_SECRET) return false;
	if (Math.abs(Date.now() / 1000 - Number(parts.time)) > 300) return false;
	return safeEqual(await hmacHex(WEBHOOK_SECRET, `${parts.time}.${raw}`), parts.sig1);
}

Deno.serve(async (req) => {
	if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
	if (req.method !== 'POST') return errorResponse(req, 'METHOD_NOT_ALLOWED', 405);
	const raw = await req.text();

	// ── provider webhook ──
	if (req.headers.has('webhook-signature')) {
		if (!(await verifyCloudflare(req, raw))) return new Response('bad signature', { status: 401 });
		const evt = JSON.parse(raw) as {
			name?: string;
			data?: { input_id?: string; event_type?: string };
			uid?: string;
			liveInput?: string;
			readyToStream?: boolean;
			duration?: number;
			size?: number;
		};
		const sb = serviceClient();
		const inputId = evt.data?.input_id ?? evt.liveInput;
		if (!inputId) return new Response('ignored');
		const { data: stream } = await sb
			.from('live_streams')
			.select('live_id')
			.eq('provider_ref', inputId)
			.maybeSingle();
		if (!stream) return new Response('unknown input');
		const type = evt.data?.event_type ?? '';
		if (type === 'live_input.connected')
			await sb.rpc('live_set_status', { p_live: stream.live_id, p_status: 'live' });
		else if (type === 'live_input.disconnected')
			await sb.rpc('live_set_status', { p_live: stream.live_id, p_status: 'ended' });
		else if (evt.uid && evt.readyToStream) {
			// recording finished → replay lesson (HLS asset served by the provider)
			await sb.rpc('live_to_replay', {
				p_live: stream.live_id,
				p_asset_path: `https://customer-${CF_CODE}.cloudflarestream.com/${evt.uid}/manifest/video.m3u8`,
				p_duration: Math.round(evt.duration ?? 0),
				p_size: evt.size ?? 0
			});
		}
		return new Response('ok');
	}

	// ── teacher/admin call ──
	let body: { action?: string; live_id?: string };
	try {
		body = JSON.parse(raw);
	} catch {
		return errorResponse(req, 'INVALID_INPUT');
	}
	if (body.action !== 'create' || !body.live_id) return errorResponse(req, 'INVALID_INPUT');

	const user = userClient(req);
	const { data: join, error } = await user.rpc('live_join', { p_live: body.live_id });
	if (error) return errorResponse(req, codeOf(error), 403);
	if (!(join as { can_moderate: boolean }).can_moderate)
		return errorResponse(req, 'FORBIDDEN', 403);

	let stream: { ref: string; ingest: string; key: string; playback: string };
	if (PROVIDER === 'cloudflare' && CF_ACCOUNT && CF_TOKEN && CF_CODE)
		stream = await createCloudflareInput(body.live_id);
	else
		stream = {
			ref: 'mock',
			ingest: 'rtmps://live.example.invalid:443/live',
			key: `demo-${crypto.randomUUID().slice(0, 8)}`,
			playback: DEMO_HLS
		};

	const svc = serviceClient();
	const { error: e2 } = await svc.rpc('live_attach_stream', {
		p_live: body.live_id,
		p_provider: PROVIDER,
		p_ref: stream.ref,
		p_playback: stream.playback,
		p_ingest: stream.ingest,
		p_key: stream.key
	});
	if (e2) return errorResponse(req, codeOf(e2), 500);
	return json(req, { ok: true, provider: PROVIDER });
});
