#!/usr/bin/env node
/**
 * Demo files referenced by supabase/seed/dev_seed.sql (local driver only). Removed from production
 * builds by scripts/release.mjs (build/demo is deleted when PUBLIC_BACKEND=supabase).
 */
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'static', 'demo');
mkdirSync(dir, { recursive: true });

/** Minimal valid PDF (2 pages, Helvetica) with a correct xref table. */
function pdf(pages) {
	const objs = [];
	const add = (s) => objs.push(s) && objs.length;
	const catalog = add('<< /Type /Catalog /Pages 2 0 R >>');
	add('PAGES');
	const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
	const kids = [];
	for (const lines of pages) {
		const text = lines
			.map(
				(l, i) =>
					`BT /F1 ${i === 0 ? 22 : 14} Tf 60 ${740 - i * 34} Td (${l.replace(/[()\\]/g, '')}) Tj ET`
			)
			.join('\n');
		const content = add(`<< /Length ${text.length} >>\nstream\n${text}\nendstream`);
		kids.push(
			add(
				`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${content} 0 R >>`
			)
		);
	}
	objs[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
	let body = '%PDF-1.4\n';
	const offsets = [];
	objs.forEach((o, i) => {
		offsets.push(body.length);
		body += `${i + 1} 0 obj\n${o}\nendobj\n`;
	});
	const xref = body.length;
	body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
	body += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
	return body;
}

writeFileSync(
	join(dir, 'summary.pdf'),
	pdf([
		[
			'Ta3lim - demo document',
			'Exponential function: exp(a+b) = exp(a) * exp(b)',
			'exp(0) = 1, exp > 0 on R, strictly increasing',
			"Derivative: (exp(u))' = u' * exp(u)",
			'lim exp(x) = 0 when x -> -inf'
		],
		[
			'Page 2 - exercises',
			'1) Solve exp(2x) = 5',
			'2) Study f(x) = x * exp(-x)',
			'3) Compute lim (exp(x) - 1) / x as x -> 0'
		]
	])
);

const svgPage = (
	title,
	lines,
	extra = ''
) => `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1400" viewBox="0 0 1000 1400">
<rect width="1000" height="1400" fill="#fffdf7"/>
${Array.from({ length: 34 }, (_, i) => `<line x1="60" x2="940" y1="${150 + i * 36}" y2="${150 + i * 36}" stroke="#d6e4f0" stroke-width="2"/>`).join('')}
<text x="940" y="100" font-family="Tahoma, sans-serif" font-size="46" text-anchor="end" fill="#1a1a18" direction="rtl">${title}</text>
${lines.map((l, i) => `<text x="940" y="${200 + i * 72}" font-family="Tahoma, sans-serif" font-size="34" text-anchor="end" fill="#20304a" direction="rtl">${l}</text>`).join('\n')}
${extra}
</svg>`;

writeFileSync(
	join(dir, 'exercise-1.svg'),
	svgPage('تمرين 1 — متتالية حسابية', [
		'u₀ = 3 ، r = 2',
		'uₙ = u₀ + n·r = 3 + 2n',
		'u₁₀ = 3 + 20 = 23',
		'S = (n+1)(u₀+uₙ)/2'
	])
);
writeFileSync(
	join(dir, 'exercise-2.svg'),
	svgPage('تمرين 2 — متتالية هندسية', [
		'v₀ = 5 ، q = 1/2',
		'vₙ = 5 · (1/2)ⁿ',
		'المتتالية متناقصة لأن 0 < q < 1',
		'lim vₙ = 0'
	])
);
writeFileSync(
	join(dir, 'answer-page.svg'),
	svgPage('حل الامتحان — الميكانيك', [
		'ΣF = m·a',
		'a = (F − f) / m = (20 − 4) / 2',
		'a = 8 m/s²',
		'v = a·t = 8 × 3 = 24 m/s',
		'd = ½·a·t² = 36 m'
	])
);
writeFileSync(
	join(dir, 'receipt.svg'),
	`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#fff"/><rect x="40" y="40" width="720" height="920" fill="none" stroke="#333" stroke-dasharray="8 6"/><text x="400" y="140" font-size="44" text-anchor="middle" font-family="Tahoma">وصل تجريبي — DEMO</text><text x="400" y="260" font-size="32" text-anchor="middle" font-family="Tahoma">CCP / BaridiMob</text><text x="400" y="360" font-size="40" text-anchor="middle" font-family="Tahoma">4 500 DA</text><text x="400" y="460" font-size="26" text-anchor="middle" font-family="monospace">REF: CCP-DEMO</text></svg>`
);
console.log('demo assets written to', dir);

// PGlite extension bundle for the local backend, served without a .gz extension (see local/engine.ts)
const pgliteDir = join(dir, '..', 'pglite');
mkdirSync(pgliteDir, { recursive: true });
copyFileSync(
	join(dir, '..', '..', 'node_modules', '@electric-sql', 'pglite', 'dist', 'pg_trgm.tar.gz'),
	join(pgliteDir, 'pg_trgm.tar.gz.bin')
);
console.log('pglite extension bundle copied to', pgliteDir);
