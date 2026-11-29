// AI assistant for admins/teachers (AI-01..04).
// The caller's JWT is forwarded: ai_context() itself enforces "staff only" and scopes teachers to their own data.
// The provider key never leaves the server. Provider/model are swappable via AI_BASE_URL / AI_MODEL.
import { codeOf, cors, errorResponse, json, userClient } from '../_shared/common.ts';

const BASE = Deno.env.get('AI_BASE_URL') ?? 'https://openrouter.ai/api/v1';
const KEY = Deno.env.get('OPENROUTER_API_KEY') ?? '';
const MODEL = Deno.env.get('AI_MODEL') ?? 'anthropic/claude-sonnet-4.5';
const MAX_CONTEXT_CHARS = 60_000;

const SYSTEM = `أنت مساعد تحليلي لمنصة «تعلّم» التعليمية الجزائرية.
تجيب بالعربية الفصحى المبسطة (أو بالفرنسية إن سُئلت بها)، بإيجاز ووضوح، مع أرقام دقيقة.
اعتمد فقط على بيانات JSON المرفقة (هي البيانات التي يحق لهذا المستخدم رؤيتها). إن لم تكفِ البيانات فقل ذلك صراحة.
لا تخترع أسماء أو أرقاماً. اقترح إجراءات عملية عندما يكون ذلك مفيداً (مثل: متابعة المتأخرين، تحسين درس ضعيف المشاهدة).`;

Deno.serve(async (req) => {
	if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
	if (req.method !== 'POST') return errorResponse(req, 'METHOD_NOT_ALLOWED', 405);

	let question = '';
	try {
		question = String(((await req.json()) as { question?: string }).question ?? '')
			.trim()
			.slice(0, 2000);
	} catch {
		return errorResponse(req, 'INVALID_INPUT');
	}
	if (!question) return errorResponse(req, 'INVALID_INPUT');

	const sb = userClient(req);
	const { data: ctx, error } = await sb.rpc('ai_context');
	if (error) return errorResponse(req, codeOf(error), 403);

	let answer: string;
	let mock = false;
	if (!KEY) {
		mock = true;
		answer =
			'المساعد يعمل في الوضع التجريبي: لم يُضبط OPENROUTER_API_KEY على الخادم. ' +
			'ملخص سريع: ' +
			JSON.stringify(ctx).slice(0, 600);
	} else {
		const res = await fetch(`${BASE}/chat/completions`, {
			method: 'POST',
			headers: {
				authorization: `Bearer ${KEY}`,
				'content-type': 'application/json',
				'x-title': 'Ta3lim'
			},
			body: JSON.stringify({
				model: MODEL,
				temperature: 0.2,
				max_tokens: 1200,
				messages: [
					{ role: 'system', content: SYSTEM },
					{
						role: 'user',
						content: `بيانات المنصة (JSON):\n${JSON.stringify(ctx).slice(0, MAX_CONTEXT_CHARS)}\n\nالسؤال: ${question}`
					}
				]
			})
		});
		if (!res.ok) return errorResponse(req, 'AI_PROVIDER_ERROR', 502);
		const out = (await res.json()) as { choices?: { message?: { content?: string } }[] };
		answer = out.choices?.[0]?.message?.content?.trim() || '—';
	}

	await sb.rpc('ai_log', {
		p_question: question,
		p_answer: answer,
		p_meta: { model: mock ? 'mock' : MODEL }
	});
	return json(req, { answer, mock, model: mock ? null : MODEL });
});
