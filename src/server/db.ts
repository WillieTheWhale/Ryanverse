// The site's one database. Online it is Turso (SQLite over HTTP); on your own computer it is a file, .data/site.db.
// The tables are made the first time anything asks for them, so there is no separate set-up step.
// Scripts import this file directly with Node, so it uses process.env and nothing from Astro.
import type { Client, InValue } from '@libsql/client';

export type Value = string | number | null | Uint8Array;
/** A question to the database. Values are always bound (?1, ?2 ...), never written into the SQL. */
export interface Statement {
  sql: string;
  args: Value[];
  bind(...values: Value[]): Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<Result<T>>;
  run(): Promise<Result<never>>;
}
export interface Result<T> { results: T[]; meta: { changes: number } }

const TABLES = [
  // the number on the blog's machine
  'CREATE TABLE IF NOT EXISTS visits (id INTEGER PRIMARY KEY CHECK (id = 1), count INTEGER NOT NULL DEFAULT 0)',
  'INSERT OR IGNORE INTO visits (id, count) VALUES (1, 0)',
  // the guest book: every entry waits as 'pending' until the owner shows it
  `CREATE TABLE IF NOT EXISTS guestbook (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, message TEXT NOT NULL, avatar TEXT NOT NULL DEFAULT '',
    site TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  'CREATE INDEX IF NOT EXISTS guestbook_status ON guestbook (status, id)',
  // One salt per UTC day, deleted two days later. A visitor is known only as HMAC(salt of the day, address).
  'CREATE TABLE IF NOT EXISTS salts (day TEXT PRIMARY KEY, salt TEXT NOT NULL)',
  // Short-lived marks behind every limit; a row goes once `until` has passed.
  //   visit  counted on the machine (30 minutes)      sign  signed the guest book (3 an hour)
  //   fail   wrong password (8 in 15 minutes)         day   counted as a visitor that day     page  opened that page (30 minutes)
  `CREATE TABLE IF NOT EXISTS marks (kind TEXT NOT NULL, hash TEXT NOT NULL, until INTEGER NOT NULL, ref TEXT NOT NULL DEFAULT '')`,
  'CREATE INDEX IF NOT EXISTS marks_lookup ON marks (kind, hash, until)',
  'CREATE INDEX IF NOT EXISTS marks_until ON marks (until)',
  // Visitor numbers, added up per day. kind: people | views | page | from | country. Never one person's row.
  `CREATE TABLE IF NOT EXISTS tally (day TEXT NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, kind, name))`,
  // who may edit
  `CREATE TABLE IF NOT EXISTS people (name TEXT PRIMARY KEY, shown TEXT NOT NULL, password TEXT, since TEXT NOT NULL DEFAULT (datetime('now')))`,
  'CREATE TABLE IF NOT EXISTS invites (hash TEXT PRIMARY KEY, person TEXT NOT NULL, until INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, person TEXT NOT NULL, until INTEGER NOT NULL)',
  // Edits. `files` lies on top of the files the site shipped with; a row with no sha means "removed".
  // Contents are kept by their fingerprint and never thrown away, so every change can be undone.
  'CREATE TABLE IF NOT EXISTS blobs (sha TEXT PRIMARY KEY, body BLOB NOT NULL, type TEXT NOT NULL, w INTEGER, h INTEGER)',
  'CREATE TABLE IF NOT EXISTS files (path TEXT PRIMARY KEY, sha TEXT)',
  `CREATE TABLE IF NOT EXISTS saves (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, person TEXT NOT NULL, label TEXT NOT NULL)`,
  // before / after: a fingerprint, 'shipped' (the file as the site came), or '' (no such file)
  'CREATE TABLE IF NOT EXISTS save_files (save INTEGER NOT NULL, path TEXT NOT NULL, before TEXT NOT NULL, after TEXT NOT NULL, PRIMARY KEY (save, path))',
  'CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value INTEGER NOT NULL)',
  "INSERT OR IGNORE INTO meta (key, value) VALUES ('version', 0)",
];

let opening: Promise<Client> | null = null;
async function open(): Promise<Client> {
  const remote = process.env.TURSO_DATABASE_URL;
  if (!remote && process.env.VERCEL) throw new Error('api: TURSO_DATABASE_URL is not set');
  let client: Client;
  if (remote) {
    const { createClient } = await import('@libsql/client/web');
    client = createClient({ url: remote, authToken: process.env.TURSO_AUTH_TOKEN });
  } else {
    const file = process.env.SITE_DB || '.data/site.db';
    const [{ createClient }, { mkdirSync }, { dirname, resolve }] = await Promise.all([import('@libsql/client'), import('node:fs'), import('node:path')]);
    mkdirSync(dirname(resolve(file)), { recursive: true });
    client = createClient({ url: `file:${resolve(file)}` });
    await client.execute('PRAGMA busy_timeout = 5000');
  }
  // the last table and row of the list: if they are there, all of them are
  const ready = await client.execute("SELECT value FROM meta WHERE key = 'version'").then((r) => r.rows.length > 0, () => false);
  if (!ready) await client.batch(TABLES, 'write');
  return client;
}
function client(): Promise<Client> {
  opening ??= open().catch((err) => { opening = null; throw err; });     // a failure is tried again by the next request
  return opening;
}

/** ?1, ?2 ... become plain ? with the values repeated in order: the one form every SQLite driver binds the same way. */
function plain(s: Statement): { sql: string; args: InValue[] } {
  const args: InValue[] = [];
  return { sql: s.sql.replace(/\?(\d+)/g, (_, n) => { args.push(s.args[Number(n) - 1] as InValue); return '?'; }), args };
}
const tidy = (r: { columns: string[]; rows: ArrayLike<unknown>[]; rowsAffected: number }): Result<any> => ({
  results: r.rows.map((row) => Object.fromEntries(r.columns.map((c, i) => [c, row[i] instanceof ArrayBuffer ? new Uint8Array(row[i] as ArrayBuffer) : row[i]]))),
  meta: { changes: r.rowsAffected },
});

class Ask implements Statement {
  sql: string;
  args: Value[] = [];
  constructor(sql: string) { this.sql = sql; }
  bind(...values: Value[]): Statement { const s = new Ask(this.sql); s.args = values; return s; }
  async all<T>(): Promise<Result<T>> { return tidy((await (await client()).execute(plain(this))) as any) as Result<T>; }
  async first<T>(): Promise<T | null> { return (await this.all<T>()).results[0] ?? null; }
  async run(): Promise<Result<never>> { return (await this.all()) as Result<never>; }
}
const database = {
  prepare: (sql: string): Statement => new Ask(sql),
  /** Runs the statements in order as one transaction: all of them, or none. */
  async batch(statements: Statement[]): Promise<Result<any>[]> {
    return ((await (await client()).batch(statements.map(plain), 'write')) as any[]).map(tidy);
  },
};
export const db = () => database;

/** Unix time in seconds. */
export const now = (): number => Math.floor(Date.now() / 1000);
