/**
 * PGlite harness: a real Postgres (WASM) with the Supabase platform emulated
 * (supabase/local/bootstrap.sql), then every production migration applied in order.
 */
import { expect } from 'vitest';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

const root = join(import.meta.dirname, '..', '..');

export function migrationFiles(): { name: string; sql: string }[] {
	const dir = join(root, 'supabase', 'migrations');
	return readdirSync(dir)
		.filter((f) => f.endsWith('.sql'))
		.sort()
		.map((name) => ({ name, sql: readFileSync(join(dir, name), 'utf8') }));
}

export interface TestUser {
	id: string;
	email: string;
	session: string;
	aal: 'aal1' | 'aal2';
}

export class TestDb {
	private constructor(public pg: PGlite) {}

	static async create(): Promise<TestDb> {
		const pg = await PGlite.create({ extensions: { pg_trgm } });
		await pg.exec(readFileSync(join(root, 'supabase', 'local', 'bootstrap.sql'), 'utf8'));
		for (const m of migrationFiles()) {
			try {
				await pg.exec(m.sql);
			} catch (e) {
				throw new Error(`migration ${m.name} failed: ${(e as Error).message}`, { cause: e });
			}
		}
		return new TestDb(pg);
	}

	/** Run SQL as superuser (setup only). */
	async sql<T = Record<string, unknown>>(query: string, params: unknown[] = []): Promise<T[]> {
		return (await this.pg.query<T>(query, params)).rows;
	}

	/** Run inside a transaction as the given user (RLS enforced), like a PostgREST request. */
	async as<T>(
		user: TestUser | null,
		fn: (tx: Transaction) => Promise<T>,
		opts: { service?: boolean } = {}
	): Promise<T> {
		return this.pg.transaction(async (tx) => {
			const claims = opts.service
				? { role: 'service_role' }
				: user
					? {
							sub: user.id,
							role: 'authenticated',
							session_id: user.session,
							aal: user.aal,
							email: user.email
						}
					: { role: 'anon' };
			await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
			await tx.exec(
				`set local role ${opts.service ? 'service_role' : user ? 'authenticated' : 'anon'}`
			);
			return fn(tx);
		});
	}

	/** Call an RPC returning jsonb as a user. */
	async rpc<T = unknown>(
		user: TestUser | null,
		fn: string,
		args: Record<string, unknown> = {}
	): Promise<T> {
		const keys = Object.keys(args);
		const call = `select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`;
		return this.as(user, async (tx) => {
			const res = await tx.query<{ r: T }>(
				call,
				keys.map((k) => normalise(args[k]))
			);
			return res.rows[0]?.r as T;
		});
	}

	async select<T = Record<string, unknown>>(
		user: TestUser | null,
		query: string,
		params: unknown[] = []
	): Promise<T[]> {
		return this.as(user, async (tx) => (await tx.query<T>(query, params)).rows);
	}

	async createUser(
		role: 'admin' | 'teacher' | 'student' = 'student',
		opts: { name?: string; registerDevice?: boolean; aal?: 'aal1' | 'aal2' } = {}
	): Promise<TestUser> {
		const email = `${role}-${randomUUID().slice(0, 8)}@test.local`;
		const [{ id }] = await this.sql<{ id: string }>(
			`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`,
			[email, JSON.stringify({ full_name: opts.name ?? `${role} user` })]
		);
		const [{ id: session }] = await this.sql<{ id: string }>(
			`insert into auth.sessions (user_id) values ($1) returning id`,
			[id]
		);
		if (role !== 'student')
			await this.sql(`update public.profiles set role = $2 where id = $1`, [id, role]);
		if (role === 'teacher') {
			await this.sql(
				`insert into public.teacher_profiles (user_id, display_name) values ($1, $2)`,
				[id, opts.name ?? 'Teacher']
			);
		}
		const user: TestUser = {
			id,
			email,
			session,
			aal: opts.aal ?? (role === 'admin' ? 'aal2' : 'aal1')
		};
		if (opts.registerDevice !== false) {
			await this.rpc(user, 'register_device', {
				p_device_id: `device-${session}`,
				p_platform: 'web',
				p_name: 'test'
			});
		}
		return user;
	}

	async subscribe(user: TestUser, days = 365): Promise<void> {
		await this.sql(
			`insert into public.subscriptions (user_id, starts_at, ends_at, source) values ($1, now() - interval '1 day', now() + make_interval(days => $2), 'manual')`,
			[user.id, days]
		);
	}

	/** Subject + teacher space + chapter, all published. */
	async createSpace(teacher: TestUser, opts: { slug?: string } = {}) {
		const [subject] = await this.sql<{ id: string }>(
			`insert into public.subjects (name_ar, name_fr, slug, is_published) values ('رياضيات', 'Maths', $1, true) returning id`,
			[opts.slug ?? `math-${randomUUID().slice(0, 6)}`]
		);
		const [space] = await this.sql<{ id: string }>(
			`insert into public.teacher_spaces (subject_id, teacher_id, title) values ($1, $2, 'Space') returning id`,
			[subject.id, teacher.id]
		);
		const [chapter] = await this.sql<{ id: string }>(
			`insert into public.chapters (space_id, title) values ($1, 'الفصل 1') returning id`,
			[space.id]
		);
		return { subjectId: subject.id, spaceId: space.id, chapterId: chapter.id };
	}

	async createLesson(
		chapterId: string,
		type: string,
		fields: {
			title?: string;
			due_at?: string | null;
			published?: boolean;
			allow_late?: boolean;
		} = {}
	): Promise<string> {
		const [row] = await this.sql<{ id: string }>(
			`insert into public.lessons (chapter_id, space_id, subject_id, type, title, is_published, due_at, allow_late)
			 select $1, c.space_id, s.subject_id, $2::public.lesson_type, $3, $4, $5::timestamptz, $6
			 from public.chapters c join public.teacher_spaces s on s.id = c.space_id where c.id = $1 returning id`,
			[
				chapterId,
				type,
				fields.title ?? `درس ${type}`,
				fields.published ?? true,
				fields.due_at ?? null,
				fields.allow_late ?? true
			]
		);
		return row.id;
	}

	async close(): Promise<void> {
		await this.pg.close();
	}
}

/** Wrap a value that must be sent as jsonb (arrays would otherwise become Postgres arrays). */
export class JsonArg {
	constructor(public value: unknown) {}
}
export const json = (value: unknown) => new JsonArg(value);

function normalise(v: unknown): unknown {
	if (v instanceof JsonArg) return JSON.stringify(v.value);
	if (v !== null && typeof v === 'object' && !(v instanceof Date) && !Array.isArray(v))
		return JSON.stringify(v);
	return v;
}

/** Await a promise expected to fail with a Postgres exception containing `code`. */
export async function rejects(p: Promise<unknown>, code: string): Promise<void> {
	let msg: string | null = null;
	try {
		await p;
	} catch (e) {
		msg = (e as Error).message;
	}
	expect(msg, `expected error "${code}" but call succeeded`).not.toBeNull();
	expect(msg).toContain(code);
}
