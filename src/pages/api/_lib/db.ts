// The one file that touches the Workers runtime. `cloudflare:workers` exists only inside workerd (see gate.ts).
// @ts-ignore -- built into the runtime; no type declarations for it are installed. `Env` below says what is used.
import { env as bound } from 'cloudflare:workers';

/** The small part of D1's API that this site uses. Values are always bound, never written into the SQL. */
export interface Statement {
  bind(...values: (string | number | null)[]): Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<Result<T>>;
  run(): Promise<Result<never>>;
}
export interface Result<T> {
  results: T[];
  meta: { changes: number };
}
export interface Database {
  prepare(sql: string): Statement;
  /** Runs the statements in order as one transaction: all of them, or none. */
  batch(statements: Statement[]): Promise<Result<any>[]>;
}

interface Env {
  DB?: Database;
  GUESTBOOK_ADMIN_TOKEN?: unknown;
}
const env = bound as Env;

export function db(): Database {
  if (!env.DB) throw new Error('api: no DB binding (see cloudflare.config.ts)');
  return env.DB;
}

/** The owner's secret, or null when it is missing or too short to be one: the admin endpoints are then off. */
export function adminToken(): string | null {
  const token = env.GUESTBOOK_ADMIN_TOKEN;
  return typeof token === 'string' && token.length >= 16 ? token : null;
}

/** Unix time in seconds. */
export const now = (): number => Math.floor(Date.now() / 1000);
