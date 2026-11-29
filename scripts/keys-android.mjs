#!/usr/bin/env node
/**
 * Creates the Android release keystore ONCE, outside the repository:
 *   %USERPROFILE%/.ta3lim/keys/ta3lim-release.jks  +  android/keystore.properties (gitignored)
 * Losing this keystore means installed apps can never be updated again — back it up (encrypted) twice.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { root } from './_env.mjs';

const dir = join(homedir(), '.ta3lim', 'keys');
const store = join(dir, 'ta3lim-release.jks');
const props = join(root, 'android', 'keystore.properties');
if (existsSync(store)) {
	console.log(`✓ keystore already exists: ${store} (not overwritten)`);
	process.exit(0);
}
mkdirSync(dir, { recursive: true });
const password = randomBytes(24).toString('base64url');
const jbr = [
	'C:\\Program Files\\Android\\Android Studio\\jbr\\bin\\keytool.exe',
	'/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/keytool'
].find((p) => existsSync(p));
const keytool = process.env.JAVA_HOME
	? join(process.env.JAVA_HOME, 'bin', 'keytool')
	: (jbr ?? 'keytool');
const r = spawnSync(
	keytool,
	[
		'-genkeypair',
		'-v',
		'-storetype',
		'PKCS12',
		'-keystore',
		store,
		'-alias',
		'ta3lim',
		'-keyalg',
		'RSA',
		'-keysize',
		'4096',
		'-validity',
		'10000',
		'-storepass',
		password,
		'-keypass',
		password,
		'-dname',
		'CN=Ta3lim, O=Ta3lim, C=DZ'
	],
	{ stdio: ['ignore', 'ignore', 'inherit'] }
);
if (r.status !== 0) process.exit(r.status ?? 1);
writeFileSync(
	props,
	`storeFile=${store.replace(/\\/g, '/')}\nstorePassword=${password}\nkeyAlias=ta3lim\nkeyPassword=${password}\n`,
	{ mode: 0o600 }
);
console.log(`✓ keystore created: ${store}`);
console.log(`✓ signing config written to android/keystore.properties (gitignored)`);
console.log(
	'⚠ Back up BOTH files now (password manager + offline encrypted copy). They are not recoverable.'
);
