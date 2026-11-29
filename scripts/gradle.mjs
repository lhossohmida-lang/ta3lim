#!/usr/bin/env node
/**
 * Runs the Android Gradle wrapper with a usable JDK (Android Studio's bundled JBR when JAVA_HOME is unset).
 * Usage: node scripts/gradle.mjs assembleDebug | assembleRelease | bundleRelease
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = join(root, 'android');
const env = { ...process.env };

// load ANDROID_* signing variables from .env.local without printing them
const envFile = join(root, '.env.local');
if (existsSync(envFile)) {
	for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
		const m = /^\s*(ANDROID_[A-Z_]+)\s*=\s*(.*)\s*$/.exec(line);
		if (m && m[2] && !env[m[1]]) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
	}
}

if (!env.JAVA_HOME) {
	const candidates = [
		'C:\\Program Files\\Android\\Android Studio\\jbr',
		'/Applications/Android Studio.app/Contents/jbr/Contents/Home',
		'/opt/android-studio/jbr'
	];
	const found = candidates.find((c) => existsSync(c));
	if (found) env.JAVA_HOME = found;
}
if (!env.ANDROID_HOME && process.platform === 'win32' && env.LOCALAPPDATA) {
	const sdk = join(env.LOCALAPPDATA, 'Android', 'Sdk');
	if (existsSync(sdk)) env.ANDROID_HOME = sdk;
}

const tasks = process.argv.slice(2);
if (!tasks.length) tasks.push('assembleDebug');
// Claude Code / hardened shells set NoDefaultCurrentDirectoryInExePath, so the wrapper is called by explicit path.
const args = [...tasks, '--no-daemon', '--console=plain'];
const r =
	process.platform === 'win32'
		? spawnSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/c', '.\\gradlew.bat', ...args], {
				cwd: androidDir,
				env,
				stdio: 'inherit',
				windowsVerbatimArguments: false
			})
		: spawnSync('./gradlew', args, { cwd: androidDir, env, stdio: 'inherit' });
process.exit(r.status ?? 1);
