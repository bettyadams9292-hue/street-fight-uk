/**
 * The platform database for tests: an embedded Postgres (PGlite) with a small stand-in for Supabase's `auth`
 * schema and roles, then every migration in supabase/migrations in order. Queries run as the Postgres role an API
 * caller would have (anon, authenticated with a user id, or the server's service_role), so Row Level Security,
 * grants and the SECURITY DEFINER functions are tested as Supabase would apply them.
 *
 * What it doesn't stand in for: Supabase Auth itself (sign-up, passwords, email links). Users are made by inserting
 * into auth.users as Auth would, which fires the same triggers.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const ROOT = join(import.meta.dirname, '..', '..');

const AUTH_STUB = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  raw_user_meta_data jsonb not null default '{}',
  email_confirmed_at timestamptz,
  last_sign_in_at timestamptz,
  created_at timestamptz not null default now()
);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
$$;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
-- What a new Supabase project grants by default, so the migrations' revokes are tested against the real thing.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

export type Who = { role: 'anon' } | { role: 'authenticated'; id: string } | { role: 'service_role' };
export const anon: Who = { role: 'anon' };
export const service: Who = { role: 'service_role' };
export const user = (id: string): Who => ({ role: 'authenticated', id });

export class TestDb {
  private constructor(readonly pg: PGlite) {}

  static async create(): Promise<TestDb> {
    const pg = await PGlite.create({ extensions: { pgcrypto } });
    await pg.exec(AUTH_STUB);
    const dir = join(ROOT, 'supabase', 'migrations');
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.sql')).sort()) {
      try {
        await pg.exec(readFileSync(join(dir, f), 'utf8'));
      } catch (e) {
        throw new Error(`migration ${f} failed: ${(e as Error).message}`);
      }
    }
    return new TestDb(pg);
  }

  /** As the database owner (the SQL editor, a migration). */
  async sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
    return (await this.pg.query<T>(text, params)).rows;
  }

  /** As an API caller. Runs in its own transaction, as each PostgREST request does. */
  async as<T = Record<string, unknown>>(who: Who, text: string, params: unknown[] = []): Promise<T[]> {
    return this.pg.transaction(async (tx: Transaction) => {
      await tx.exec(`set local role ${who.role}`);
      const claims = who.role === 'authenticated' ? JSON.stringify({ sub: who.id, role: who.role }) : '';
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [claims]);
      return (await tx.query<T>(text, params)).rows;
    });
  }

  /** The first row's first column, as an API caller. */
  async one<T = unknown>(who: Who, text: string, params: unknown[] = []): Promise<T> {
    const rows = await this.as<Record<string, T>>(who, text, params);
    return rows[0] ? Object.values(rows[0])[0] : (undefined as T);
  }

  /** Error message of a call that should fail, or null if it succeeded. */
  async fails(who: Who, text: string, params: unknown[] = []): Promise<string | null> {
    try {
      await this.as(who, text, params);
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  }

  /** What Supabase Auth does on sign-up: a row in auth.users with the username in its metadata. */
  async signUp(email: string, username: string, verified = true): Promise<string> {
    const rows = await this.sql<{ id: string }>(
      `insert into auth.users (email, raw_user_meta_data, email_confirmed_at) values ($1, $2, $3) returning id`,
      [email, JSON.stringify({ username }), verified ? new Date().toISOString() : null],
    );
    return rows[0].id;
  }

  async verify(id: string): Promise<void> {
    await this.sql(`update auth.users set email_confirmed_at = now() where id = $1`, [id]);
  }
}
