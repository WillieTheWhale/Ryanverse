// Everything the site says, and every change made to it.
//
// The files in content/ and the pictures in public/ ship with the site. Whatever is changed in the editor is kept in
// the database and lies on top of them. When the version number moves, both are written out together to a temporary
// folder, and the pages read that folder (src/lib/content.ts). Nothing is ever overwritten: each save remembers what
// was there before, so it can be put back.
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createReader } from '@keystatic/core/reader';
import { imageMetadata } from 'astro/assets/utils';
import config from '../../keystatic.config';
import shipped from '../generated/shipped.json';
import { db, now, type Statement } from './db';
import { PICTURE_DIRS, RESERVED } from './shared';

const texts = import.meta.glob(['/content/**/*.yaml', '/content/**/*.mdoc'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
/** The pictures the site shipped with: fingerprint, width, height. Made by scripts/images.mjs. */
const pictures = shipped as unknown as Record<string, [string, number | null, number | null]>;

const sha1 = (...parts: (string | Uint8Array)[]) => { const h = createHash('sha1'); for (const p of parts) h.update(p); return h.digest('hex'); };
/** The fingerprint git (and the editor) uses for a file. */
export const fingerprint = (body: Uint8Array) => sha1(`blob ${body.byteLength}\0`, body);

const utf8 = new TextEncoder();
const base = new Map<string, { sha: string; body?: Uint8Array }>();
for (const [path, text] of Object.entries(texts)) { const body = utf8.encode(text); base.set(path.slice(1), { sha: fingerprint(body), body }); }
for (const [path, [sha]] of Object.entries(pictures)) base.set(path, { sha });

export interface Picture { sha: string; type: string; w: number | null; h: number | null }
type Reader = ReturnType<typeof createReader<(typeof config)['collections'] & {}, (typeof config)['singletons'] & {}>>;
interface State {
  version: number;
  reader: Reader;
  /** every file there is now, by path, with its fingerprint */
  files: Map<string, string>;
  /** text files changed in the editor */
  edited: Map<string, Uint8Array>;
  /** pictures added in the editor, by path */
  added: Map<string, Picture>;
  dir: string;
}

const isText = (path: string) => path.startsWith('content/');

function build(version: number, files: Map<string, string>, edited: Map<string, Uint8Array>, added: Map<string, Picture>): State {
  const dir = mkdtempSync(join(tmpdir(), 'ryan-site-'));
  for (const path of files.keys()) {
    if (!isText(path)) continue;
    const body = edited.get(path) ?? base.get(path)?.body;
    if (!body) continue;
    const to = join(dir, path);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, body);
  }
  return { version, reader: createReader(dir, config), files, edited, added, dir };
}
const shippedState = () => build(-1, new Map([...base].map(([p, f]) => [p, f.sha])), new Map(), new Map());

interface Row { path: string; sha: string | null; body: Uint8Array | null; type: string | null; w: number | null; h: number | null }
async function load(version: number): Promise<State> {
  const { results } = await db().prepare("SELECT f.path, f.sha, b.type, b.w, b.h, CASE WHEN f.path LIKE 'content/%' THEN b.body END AS body FROM files f LEFT JOIN blobs b ON b.sha = f.sha").all<Row>();
  const files = new Map([...base].map(([p, f]) => [p, f.sha]));
  const edited = new Map<string, Uint8Array>(), added = new Map<string, Picture>();
  for (const r of results) {
    if (!r.sha) { files.delete(r.path); continue; }
    files.set(r.path, r.sha);
    if (r.body) edited.set(r.path, r.body);
    else added.set(r.path, { sha: r.sha, type: r.type ?? 'application/octet-stream', w: r.w, h: r.h });
  }
  return build(version, files, edited, added);
}

let state: State | null = null;
let old: string[] = [];
function use(next: State) {
  if (state) old.push(state.dir);
  // pages being drawn may still be reading the folder before this one
  while (old.length > 2) rmSync(old.shift()!, { recursive: true, force: true });
  return (state = next);
}
let busy: Promise<boolean> | null = null;
/**
 * Brings the content up to date. Called once at the start of every page request (src/middleware.ts).
 * false: the database could not be asked. The site then goes on with what it had, or with what it shipped with.
 */
export function refresh(): Promise<boolean> {
  busy ??= (async () => {
    try {
      const row = await db().prepare("SELECT value FROM meta WHERE key = 'version'").first<{ value: number }>();
      const version = row?.value ?? 0;
      if (!state || state.version !== version) use(await load(version));
      return true;
    } catch (err) {
      console.error(`[content] the database did not answer: ${(err as Error)?.name ?? 'error'}`);
      if (!state) use(shippedState());
      return false;
    } finally { busy = null; }
  })();
  return busy;
}
export async function content(): Promise<State> {
  if (!state) await refresh();
  return state!;
}

/* ------------------------------------------------------------------ pictures */
const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', svg: 'image/svg+xml' };
/** What a file really is, from its first bytes. Its name is not believed. */
function kindOf(body: Uint8Array): string | null {
  const head = String.fromCharCode(...body.subarray(0, 400));
  if (head.startsWith('\xff\xd8\xff')) return 'jpg';
  if (head.startsWith('\x89PNG\r\n')) return 'png';
  if (/^GIF8[79]a/.test(head)) return 'gif';
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') return 'webp';
  if (head.slice(4, 8) === 'ftyp') return /avi[fs]/.test(head.slice(8, 40)) ? 'avif' : 'heic';
  if (/^\s*(<\?xml[^>]*>\s*)?(<!--[^]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(head)) return 'svg';
  return null;
}
export const extension = (type: string) => Object.entries(TYPES).find(([, t]) => t === type)?.[0] ?? 'bin';
/** Where a picture is, and how big. A picture from the editor gets an address made of its fingerprint, so a changed
 *  picture is a new address and no browser keeps showing the old one. */
export function findPicture(src: string): { src: string; w: number | null; h: number | null; own: boolean } | null {
  let path: string;
  try { path = 'public' + decodeURIComponent(src.split('?')[0]!); } catch { return null; }
  const mine = state?.added.get(path);
  if (mine) return { src: `/media/${mine.sha}.${extension(mine.type)}`, w: mine.w, h: mine.h, own: true };
  const p = pictures[path];
  return p ? { src, w: p[1], h: p[2], own: false } : null;
}
export const blob = (sha: string) => db().prepare('SELECT body, type FROM blobs WHERE sha = ?1').bind(sha).first<{ body: Uint8Array; type: string }>();

/* ------------------------------------------------------------------ what the editor asks for */
interface Entry { path: string; mode: string; type: 'blob' | 'tree'; sha: string }
/** Every file and folder with its fingerprint, the way git writes them down. */
export async function tree(): Promise<Entry[]> {
  const { files } = await content();
  type Dir = Map<string, string | Dir>;
  const root: Dir = new Map();
  for (const [path, sha] of files) {
    const parts = path.split('/'), name = parts.pop()!;
    let at = root;
    for (const p of parts) { let next = at.get(p); if (!(next instanceof Map)) at.set(p, (next = new Map())); at = next; }
    at.set(name, sha);
  }
  const out: Entry[] = [];
  const walk = (dir: Dir, prefix: string): string => {
    const rows = [...dir].map(([name, v]) => {
      const path = prefix + name;
      if (typeof v === 'string') { out.push({ path, mode: '100644', type: 'blob', sha: v }); return { name, key: name, mode: '100644', sha: v }; }
      const entry: Entry = { path, mode: '040000', type: 'tree', sha: '' };
      out.push(entry);
      entry.sha = walk(v, path + '/');
      return { name, key: name + '/', mode: '40000', sha: entry.sha };
    }).sort((a, b) => (a.key < b.key ? -1 : 1));
    const body = Buffer.concat(rows.map((r) => Buffer.concat([Buffer.from(`${r.mode} ${r.name}\0`), Buffer.from(r.sha, 'hex')])));
    return sha1(`tree ${body.byteLength}\0`, body);
  };
  walk(root, '');
  return out;
}
/** The bytes of a file as the editor knows it; a string is an address to fetch it from. */
export async function read(sha: string, path: string): Promise<Uint8Array | string | null> {
  const b = base.get(path);
  if (b?.sha === sha) return b.body ?? '/' + path.replace(/^public\//, '').split('/').map(encodeURIComponent).join('/');
  return (await blob(sha))?.body ?? null;
}

/* ------------------------------------------------------------------ saving */
/** Something the person at the editor should read. */
export class Refused extends Error {}
const MAX_PICTURE = 3 * 1024 * 1024;

function allowed(path: string): boolean {
  if (path.length > 240 || /[\\\u0000-\u001f]/.test(path) || path.split('/').some((p) => !p || p === '.' || p === '..')) return false;
  return /^content\/.+\.(yaml|mdoc)$/.test(path) || PICTURE_DIRS.some((d) => path.startsWith(d));
}
/** What changed, in words: "Blog post: My first week". */
function describe(path: string, body?: Uint8Array): string {
  const slug = path.replace(/^.*\//, '').replace(/\.[^.]+$/, '');
  const title = body ? /^(?:title|object):\s*(.+)$/m.exec(new TextDecoder().decode(body))?.[1]?.replace(/^(['"])(.*)\1$/, '$2') : undefined;
  const singles: Record<string, string> = { home: 'Home page', site: 'Name, contact and settings', profile: 'Blog profile', words: 'Headings and small words (front)', machine: 'Headings and small words (blog)' };
  const kinds: Record<string, string> = { pages: 'Page', roles: 'Role', awards: 'Award', publications: 'Publication', posts: 'Blog post', links: 'Blog link', finds: 'Find in the forest' };
  const parts = path.split('/');
  if (parts[0] === 'content') return parts.length === 2 ? (singles[slug] ?? slug) : `${kinds[parts[1]!] ?? parts[1]}: ${title && !/^[|>]/.test(title) ? title : slug.replace(/-/g, ' ')}`;
  return 'Picture';
}

/** Reads every entry once. Whatever would stop a page from being drawn stops the save instead. */
async function check(next: State) {
  const r = next.reader as any;
  for (const [kind, group] of [['singletons', config.singletons], ['collections', config.collections]] as const) {
    for (const key of Object.keys(group ?? {})) {
      try { await (kind === 'collections' ? r.collections[key].all({ resolveLinkedFiles: true }) : r.singletons[key].read({ resolveLinkedFiles: true })); }
      catch (err) {
        console.error(`[content] refused a save: ${key}: ${String((err as Error)?.message).slice(0, 200)}`);
        throw new Refused('That was not saved: something in it cannot be shown on the site. Check the fields you just changed.');
      }
    }
  }
}

/** Writes changes down, all of them or none. `body: null` removes the file; `body: 'shipped'` goes back to the original. */
async function write(person: string, label: string, changes: Map<string, { sha: string; body?: Uint8Array; type?: string; w?: number | null; h?: number | null } | 'shipped' | null>) {
  await refresh();
  const was = await content();
  const files = new Map(was.files), edited = new Map(was.edited), added = new Map(was.added);
  const d = db();
  const steps: Statement[] = [d.prepare('INSERT INTO saves (at, person, label) VALUES (?1, ?2, ?3)').bind(now(), person, label)];
  for (const [path, change] of changes) {
    const before = !was.files.has(path) ? '' : was.edited.has(path) || was.added.has(path) ? was.files.get(path)! : 'shipped';
    edited.delete(path); added.delete(path);
    let after: string;
    if (change === null) {
      after = '';
      files.delete(path);
      steps.push(base.has(path) ? d.prepare('INSERT INTO files (path, sha) VALUES (?1, NULL) ON CONFLICT (path) DO UPDATE SET sha = NULL').bind(path) : d.prepare('DELETE FROM files WHERE path = ?1').bind(path));
    } else if (change === 'shipped') {
      after = base.has(path) ? 'shipped' : '';
      if (base.has(path)) files.set(path, base.get(path)!.sha); else files.delete(path);
      steps.push(d.prepare('DELETE FROM files WHERE path = ?1').bind(path));
    } else {
      after = change.sha;
      files.set(path, change.sha);
      if (change.body && change.type) steps.push(d.prepare('INSERT OR IGNORE INTO blobs (sha, body, type, w, h) VALUES (?1, ?2, ?3, ?4, ?5)').bind(change.sha, change.body, change.type, change.w ?? null, change.h ?? null));
      steps.push(d.prepare('INSERT INTO files (path, sha) VALUES (?1, ?2) ON CONFLICT (path) DO UPDATE SET sha = excluded.sha').bind(path, change.sha));
      const kept = change.body ? change : await blobRow(change.sha);
      if (isText(path)) edited.set(path, kept.body!); else added.set(path, { sha: change.sha, type: kept.type!, w: kept.w ?? null, h: kept.h ?? null });
    }
    steps.push(d.prepare('INSERT INTO save_files (save, path, before, after) VALUES ((SELECT MAX(id) FROM saves), ?1, ?2, ?3)').bind(path, before, after));
  }
  steps.push(d.prepare("UPDATE meta SET value = value + 1 WHERE key = 'version'"), d.prepare("SELECT value FROM meta WHERE key = 'version'"));

  const trial = build(-1, files, edited, added);
  try { await check(trial); } finally { rmSync(trial.dir, { recursive: true, force: true }); }
  await d.batch(steps);
  await refresh();
  await fresh();
}
async function blobRow(sha: string) {
  const row = await db().prepare('SELECT body, type, w, h FROM blobs WHERE sha = ?1').bind(sha).first<{ body: Uint8Array; type: string; w: number | null; h: number | null }>();
  if (!row) throw new Refused('That older version is no longer there.');
  return row;
}
/** Tells Vercel to forget its copies of the pages, so that the change shows at once. */
export async function fresh() {
  if (!process.env.VERCEL) return;
  try {
    const { dangerouslyDeleteByTag } = await import('@vercel/functions');
    await dangerouslyDeleteByTag('site');
  } catch (err) { console.error(`[content] the page copies could not be cleared: ${(err as Error)?.message?.slice(0, 200)}`); }
}

export async function save(person: string, additions: { path: string; body: Uint8Array }[], deletions: string[]) {
  const changes = new Map<string, { sha: string; body: Uint8Array; type: string; w: number | null; h: number | null } | null>();
  for (const path of deletions) {
    if (!allowed(path)) throw new Refused('That file cannot be changed from here.');
    changes.set(path, null);
  }
  for (const { path, body } of additions) {
    if (!allowed(path)) throw new Refused('That file cannot be changed from here.');
    const page = /^content\/pages\/(.+)\.mdoc$/.exec(path)?.[1];
    if (page && (RESERVED.has(page.toLowerCase()) || page.includes('/'))) throw new Refused(`The address "${page}" is used by the site itself. Choose another one for this page.`);
    if (isText(path)) {
      if (body.byteLength > 512 * 1024) throw new Refused('That text is too long to save.');
      changes.set(path, { sha: fingerprint(body), body, type: 'text/plain', w: null, h: null });
      continue;
    }
    const name = path.replace(/^.*\//, ''), kind = kindOf(body);
    if (kind === 'heic') throw new Refused(`"${name}" is an iPhone picture file (HEIC), which most browsers cannot show. Save it as a JPG first, then add it again.`);
    if (!kind) throw new Refused(`"${name}" is not a picture this site can show. Use a JPG, PNG, GIF or WebP.`);
    if (body.byteLength > MAX_PICTURE) throw new Refused(`"${name}" is too big (${(body.byteLength / 1048576).toFixed(1)} MB). Use one under 3 MB.`);
    const m = await imageMetadata(body, path).catch(() => null);
    const turned = (m?.orientation ?? 1) >= 5;
    changes.set(path, { sha: fingerprint(body), body, type: TYPES[kind]!, w: (turned ? m?.height : m?.width) ?? null, h: (turned ? m?.width : m?.height) ?? null });
  }
  if (!changes.size) return;
  const main = [...changes].find(([p]) => isText(p)) ?? [...changes][0]!;
  const had = (await content()).files.has(main[0]);
  const gone = main[1] === null, removed = deletions.find((p) => isText(p)), renamed = !gone && !!removed;
  const words = gone ? describe(main[0], (await content()).edited.get(main[0]) ?? base.get(main[0])?.body) : describe(main[0], main[1]!.body);
  await write(person, `${words} (${gone ? 'deleted' : renamed ? 'renamed' : had ? 'changed' : 'added'})`, changes);
}

export interface Save { id: number; at: number; person: string; label: string; later: number }
/** The latest saves, newest first. `later`: how many newer saves touched the same files. */
export async function saves(limit = 60): Promise<Save[]> {
  const { results } = await db().prepare(`SELECT s.id, s.at, s.person, s.label,
    (SELECT COUNT(DISTINCT b.save) FROM save_files a JOIN save_files b ON a.path = b.path AND b.save > a.save WHERE a.save = s.id) AS later
    FROM saves s ORDER BY s.id DESC LIMIT ?1`).bind(limit).all<Save>();
  return results;
}
/** Puts the files of one save back to how they were just before it. That is a save too, so it can be taken back as well. */
export async function putBack(person: string, id: number) {
  const { results } = await db().prepare('SELECT f.path, f.before, s.label FROM save_files f JOIN saves s ON s.id = f.save WHERE f.save = ?1').bind(id).all<{ path: string; before: string; label: string }>();
  if (!results.length) throw new Refused('That change is no longer there.');
  const label = results[0]!.label.replace(/^Put back: /, '').replace(/ \((changed|added|deleted|renamed)\)$/, '');
  await write(person, `Put back: ${label}`, new Map(results.map((r) => [r.path, r.before === '' ? null : r.before === 'shipped' ? 'shipped' as const : { sha: r.before }])));
}
