#!/usr/bin/env node
/**
 * RTL guard (DESIGN_SYSTEM.md §10): physical CSS directions are forbidden in app styles —
 * use logical properties (margin-inline-start, inset-inline-end, text-align: start…).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { root } from './_env.mjs';

const FORBIDDEN = [
	/\b(margin|padding|border)-(left|right)\b/,
	/(^|[\s;{])(left|right)\s*:/,
	/text-align\s*:\s*(left|right)\b/,
	/\bfloat\s*:\s*(left|right)\b/,
	/border-(top|bottom)-(left|right)-radius/
];
const problems = [];

function styleBlocks(file, text) {
	if (file.endsWith('.css')) return [text];
	return [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
}

function walk(dir) {
	for (const f of readdirSync(dir)) {
		const p = join(dir, f);
		if (statSync(p).isDirectory()) walk(p);
		else if (/\.(svelte|css)$/.test(f)) {
			for (const block of styleBlocks(f, readFileSync(p, 'utf8'))) {
				block.split('\n').forEach((line, i) => {
					const code = line.replace(/\/\*.*?\*\//g, '');
					for (const re of FORBIDDEN)
						if (re.test(code))
							problems.push(
								`${relative(root, p)}: "${line.trim()}" (line ~${i + 1} of style block)`
							);
				});
			}
		}
	}
}

walk(join(root, 'src'));
if (problems.length) {
	console.error(
		'✗ physical CSS directions found (use logical properties for RTL):\n' + problems.join('\n')
	);
	process.exit(1);
}
console.log('✓ RTL lint: no physical directions in styles');
