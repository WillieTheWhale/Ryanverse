#!/usr/bin/env node
// Checks what is behind the pages: the counter on the blog, the guest book, the visitor numbers, and who may do what.
//
//   npm run build && node scripts/apitest.mjs [--no-browser]
//
// It starts its own server with an empty database of its own and removes both at the end, so it changes nothing in the
// project. It pretends to be many visitors by sending its own X-Vercel-Forwarded-For header; on Vercel itself a
// visitor cannot do that, because Vercel writes that header.
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { createHmac, randomBytes, randomInt } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const flag = (name) => process.argv.includes(`--${name}`);
const PORT = 4336, base = new URL(`http://127.0.0.1:${PORT}/`), origin = base.origin;

/* ------------------------------------------------------------------ its own server and database */
const dir = mkdtempSync(path.join(tmpdir(), 'apitest-'));
const env = { ...process.env, SITE_DB: path.join(dir, 'site.db'), HOST: '127.0.0.1', PORT: String(PORT) };
delete env.TURSO_DATABASE_URL; delete env.VERCEL;
execFileSync('node', ['scripts/invite.mjs', 'apitest', 'Api', origin], { env });
const INVITE = readFileSync('private/invite-apitest.txt', 'utf8').trim().split('#')[1];
rmSync('private/invite-apitest.txt');
const server = spawn('node', ['dist/server/entry.mjs'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
server.stdout.on('data', (d) => (log += d)); server.stderr.on('data', (d) => (log += d));
process.on('exit', () => { server.kill(); rmSync(dir, { recursive: true, force: true }); });
const file = new DatabaseSync(env.SITE_DB, { timeout: 5000 });
/** Runs one or more statements; gives the rows of each. */
const sql = (command) => command.split(/;\s*(?=SELECT|INSERT|UPDATE|DELETE)/i).map((one) => file.prepare(one).all());
const q = (text) => `'${String(text).replaceAll("'", "''")}'`;
const dbCount = () => sql('SELECT count FROM visits WHERE id = 1')[0][0].count;
const PASSWORD = randomBytes(12).toString('base64url');
let TOKEN = '';                                               // the signed-in person's cookie

/* ------------------------------------------------------------------ results */
let passed = 0;
let failed = 0;
/** What may be printed of a detail: never the admin token (a browser's error message can quote what was typed). */
const printable = (detail) => {
  const text = String(detail);
  return (TOKEN ? text.replaceAll(TOKEN, '<token>') : text).slice(0, 300);
};
function check(name, ok, detail = '') {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${!ok && detail ? `   [${printable(detail)}]` : ''}`);
  return ok;
}
/** A check that cannot be made here. It is said, and it counts neither as a pass nor as a failure. */
let skipped = 0;
function skip(name, why) {
  skipped++;
  console.log(`skip  ${name}   [${printable(why)}]`);
}
const brief = (r) => `${r.status} ${r.text.slice(0, 120)}`;

/* ------------------------------------------------------------------ HTTP with every header under our control */
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const hex4 = () => randomInt(1, 0xffff).toString(16);
/** A made-up visitor address. Ranges set aside for tests and documents, so they belong to nobody. */
const ip4 = () => `198.${randomInt(18, 20)}.${randomInt(0, 256)}.${randomInt(1, 255)}`;
const ip6 = () => `2001:db8:${hex4()}:${hex4()}::${hex4()}`;

/**
 * opt: ip, ua, origin (null leaves the header out), json | form | body+type, token, headers.
 * By default the request looks like one from a browser on the site itself.
 */
function req(method, pathname, opt = {}) {
  const url = new URL(pathname, base);
  const headers = {};
  if (opt.origin !== null) headers.Origin = opt.origin ?? origin;
  if (opt.ua !== null) headers['User-Agent'] = opt.ua ?? UA;
  if (opt.ip !== null) headers['X-Vercel-Forwarded-For'] = opt.ip ?? '198.18.0.1';
  let body = null;
  if (opt.json !== undefined) {
    body = Buffer.from(JSON.stringify(opt.json));
    headers['Content-Type'] = 'application/json';
  } else if (opt.form !== undefined) {
    body = Buffer.from(new URLSearchParams(opt.form).toString());
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
  } else if (opt.body !== undefined) {
    body = Buffer.from(opt.body);
    if (opt.type) headers['Content-Type'] = opt.type;
  }
  if (opt.token) headers.Cookie = `desk=${opt.token}`;
  Object.assign(headers, opt.headers);
  if (method !== 'GET') headers['Content-Length'] = body ? body.length : 0;
  return new Promise((resolve, reject) => {
    const request = (url.protocol === 'https:' ? https : http).request(url, { method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try {
          json = JSON.parse(text);
        } catch {
          /* not JSON */
        }
        resolve({ status: res.statusCode, headers: res.headers, text, json });
      });
    });
    request.on('error', reject);
    request.setTimeout(20000, () => request.destroy(new Error('timeout')));
    if (body) request.write(body);
    request.end();
  });
}

const run = `${Date.now().toString(36)}${hex4()}`; // marks this run's entries
let serial = 0;
/** A valid entry. Each one carries a marker so that it can be found again. */
function entry(over = {}) {
  const marker = `apitest ${run} #${++serial}`;
  return { marker, fields: { name: 'apitest', message: `An entry made by scripts/apitest.mjs. ${marker}`, site: '', avatar: '', subject: '', t: 5000, ...over } };
}
const sign = (fields, opt = {}) => req('POST', '/api/guestbook/', { json: fields, ...opt });
const adminIp = ip4();
const admin = (method, query = '', json, opt = {}) => req(method, `/api/edit/messages/${query}`, { token: TOKEN, ip: adminIp, json, ...opt });
const act = (id, action) => admin('POST', '', { id, action });
const publicList = async (query = '?limit=50') => (await req('GET', `/api/guestbook/${query}`)).json;
/** The id of an entry by the marker in its message, whatever its status (read from the database). */
const idOf = (marker) => sql(`SELECT id FROM guestbook WHERE message LIKE ${q(`%${marker}%`)} OR name LIKE ${q(`%${marker}%`)}`)[0][0]?.id ?? null;

const before = { visits: 0, marks: [] };

/* ================================================================== the checks over HTTP */
async function apiChecks() {
  /* ---- addresses: every endpoint answers with and without the slash at the end */
  const alike = (x, y) => x.status === y.status && x.text === y.text && x.headers['content-type'] === y.headers['content-type'] && x.headers['cache-control'] === y.headers['cache-control'];
  const slashed = await req('GET', '/api/visits/');
  const bare = await req('GET', '/api/visits');
  check('address: /api/visits answers the same as /api/visits/', slashed.status === 200 && alike(bare, slashed), `${brief(slashed)} | ${brief(bare)}`);
  const listSlashed = await req('GET', '/api/guestbook/?limit=5');
  const listBare = await req('GET', '/api/guestbook?limit=5');
  check('address: /api/guestbook answers the same as /api/guestbook/', listSlashed.status === 200 && Array.isArray(listSlashed.json?.entries) && alike(listBare, listSlashed), `${brief(listSlashed)} | ${brief(listBare)}`);
  const deskSlashed = await admin('GET', '?status=pending&limit=5');
  const deskBare = await req('GET', '/api/edit/messages?status=pending&limit=5', { token: TOKEN, ip: adminIp });
  const lockedSlashed = await req('GET', '/api/edit/messages/', { ip: adminIp });
  const lockedBare = await req('GET', '/api/edit/messages', { ip: adminIp });
  check('address: /api/edit/messages answers the same as /api/edit/messages/ (signed in and not)', deskSlashed.status === 200 && alike(deskBare, deskSlashed) && lockedSlashed.status === 401 && alike(lockedBare, lockedSlashed), `${deskSlashed.status} ${deskBare.status} ${lockedSlashed.status} ${lockedBare.status}`);
  const postBare = [
    await req('POST', '/api/visits', { ip: ip4(), ua: 'curl/8.7.1' }),
    await req('POST', '/api/guestbook', { ip: ip4(), json: entry({ name: '' }).fields }),
    await req('POST', '/api/guestbook', { ip: ip4(), form: { name: '', message: 'x' } }),
    await req('POST', '/api/edit/messages', { ip: adminIp, token: TOKEN, json: { id: 1, action: 'promote' } }),
  ];
  check(
    'address: POST answers without the slash too (a robot\'s visit, a refused entry as JSON and as a form, a refused action)',
    postBare[0].status === 200 && postBare[0].json?.counted === false && postBare[1].status === 400 && postBare[1].json?.error === 'name' && postBare[2].status === 303 && postBare[2].headers.location === '/heaven/guestbook/?error=name#gb-error' && postBare[3].status === 400 && postBare[3].json?.error === 'bad_request',
    postBare.map((r) => r.status).join(),
  );
  check('every answer is JSON with Cache-Control: no-store', /application\/json/.test(slashed.headers['content-type'] ?? '') && slashed.headers['cache-control'] === 'no-store', JSON.stringify(slashed.headers));
  const put = await req('PUT', '/api/visits/');
  check('another method is refused with 405 and an Allow header', put.status === 405 && /GET/.test(put.headers.allow ?? '') && put.json?.error === 'method', brief(put));

  /* ---- the counter */
  let expected = before.visits;
  check(`counter: starts where the database says (${expected})`, slashed.json?.count === expected, brief(slashed));

  const a = ip4();
  const first = await req('POST', '/api/visits/', { ip: a });
  check('counter: a first visit is counted', first.status === 200 && first.json?.count === expected + 1 && first.json?.counted === true, brief(first));
  expected += first.json?.counted ? 1 : 0;
  check('the server under test writes to this local database', dbCount() === expected, `database says ${dbCount()}, server says ${first.json?.count}`);

  const again = await req('POST', '/api/visits/', { ip: a });
  check('counter: the same visitor again is not counted (holds for 30 minutes)', again.json?.count === expected && again.json?.counted === false, brief(again));
  const read = await req('GET', '/api/visits/', { ip: a });
  check('counter: GET gives the number without counting', read.json?.count === expected && dbCount() === expected, brief(read));

  const b = ip4();
  const second = await req('POST', '/api/visits/', { ip: b });
  check('counter: another visitor is counted', second.json?.count === expected + 1 && second.json?.counted === true, brief(second));
  expected += second.json?.counted ? 1 : 0;

  for (const [label, ua] of [['a crawler (Googlebot)', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'], ['a headless browser', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36'], ['curl', 'curl/8.7.1'], ['no User-Agent at all', null]]) {
    const r = await req('POST', '/api/visits/', { ip: ip4(), ua });
    check(`counter: a robot is not counted: ${label}`, r.status === 200 && r.json?.counted === false && r.json?.count === expected, brief(r));
  }

  const phone = await req('POST', '/api/visits/', { ip: ip4(), ua: 'Mozilla/5.0 (Linux; Android 11; CUBOT NOTE 20 PRO) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36' });
  check('counter: a phone whose name happens to contain "bot" (Cubot) is a visitor, not a robot', phone.json?.counted === true && phone.json?.count === expected + 1, brief(phone));
  expected += phone.json?.counted ? 1 : 0;

  const cross = await req('POST', '/api/visits/', { ip: ip4(), origin: 'https://example.org', json: {} });
  check('counter: a cross-origin POST is refused (403 origin)', cross.status === 403 && cross.json?.error === 'origin', brief(cross));
  const crossPlain = await req('POST', '/api/visits/', { ip: ip4(), origin: 'https://example.org' });
  check('counter: a cross-origin POST without a content type is refused too (403)', crossPlain.status === 403, brief(crossPlain));
  const noOrigin = await req('POST', '/api/visits/', { ip: ip4(), origin: null, json: {} });
  check('counter: a POST with no Origin header is refused', noOrigin.status === 403 && noOrigin.json?.error === 'origin', brief(noOrigin));
  const crossSite = await req('POST', '/api/visits/', { ip: ip4(), json: {}, headers: { 'Sec-Fetch-Site': 'cross-site' } });
  check('counter: own Origin with Sec-Fetch-Site: cross-site is refused', crossSite.status === 403, brief(crossSite));
  const sameSite = await req('POST', '/api/visits/', { ip: ip4(), json: {}, headers: { 'Sec-Fetch-Site': 'same-site' } });
  check('counter: own Origin with Sec-Fetch-Site: same-site (a sister site) is refused (403 origin)', sameSite.status === 403 && sameSite.json?.error === 'origin', brief(sameSite));
  check('counter: none of the refused requests was counted', dbCount() === expected, `database says ${dbCount()}, expected ${expected}`);

  const nullOrigin = await req('POST', '/api/visits/', { ip: ip4(), origin: 'null', headers: { 'Sec-Fetch-Site': 'same-origin' } });
  check('counter: Origin "null" with Sec-Fetch-Site: same-origin is accepted (a no-referrer page)', nullOrigin.json?.counted === true, brief(nullOrigin));
  expected += nullOrigin.json?.counted ? 1 : 0;

  const net = `2001:db8:${hex4()}:${hex4()}`;
  const v6a = await req('POST', '/api/visits/', { ip: `${net}::1` });
  const v6b = await req('POST', '/api/visits/', { ip: `${net}:aaaa:bbbb:cccc:dddd` });
  check('counter: two IPv6 addresses in one /64 are one visitor', v6a.json?.counted === true && v6b.json?.counted === false, `${brief(v6a)} | ${brief(v6b)}`);
  expected += v6a.json?.counted ? 1 : 0;

  const crowd = ip4();
  const burst = await Promise.all(Array.from({ length: 20 }, () => req('POST', '/api/visits/', { ip: crowd })));
  const counted = burst.filter((r) => r.json?.counted === true).length;
  check('counter: 20 requests at once from one visitor are counted once', counted === 1 && dbCount() === expected + 1, `${counted} counted, database ${dbCount()}, expected ${expected + 1}`);
  expected += counted;

  // What is stored about a visitor: a keyed hash and nothing else.
  const [marks, salts] = sql('SELECT kind, hash, until, ref FROM marks; SELECT day, salt FROM salts ORDER BY day');
  const today = new Date().toISOString().slice(0, 10);
  const salt = salts.find((s) => s.day === today)?.salt ?? '';
  const nameOf = (address) => createHmac('sha256', salt).update(address).digest('hex').slice(0, 32);
  check('privacy: the mark for a visitor is HMAC-SHA-256(salt of the day, address) cut to 128 bits', marks.some((m) => m.kind === 'visit' && m.hash === nameOf(a)) && marks.some((m) => m.hash === nameOf(`${net}::/64`)), `${marks.length} marks, salt for ${today}: ${salt ? 'yes' : 'no'}`);
  const everything = JSON.stringify(sql('SELECT * FROM marks; SELECT * FROM salts; SELECT * FROM visits'));
  check('privacy: no address appears anywhere in marks, salts or visits', ![a, b, crowd, net].some((address) => everything.includes(address)) && marks.every((m) => /^[0-9a-f]{32}$/.test(m.hash)));

  // The 30 minutes, without waiting for them: age this visitor's mark by hand.
  sql(`UPDATE marks SET until = ${Math.floor(Date.now() / 1000) - 1} WHERE kind = 'visit' AND hash = ${q(nameOf(a))}`);
  const later = await req('POST', '/api/visits/', { ip: a });
  check('counter: once the 30 minutes are over the same visitor counts again', later.json?.counted === true && later.json?.count === expected + 1, brief(later));
  expected += later.json?.counted ? 1 : 0;
  check('old marks are pruned', !sql('SELECT COUNT(*) AS n FROM marks WHERE until <= ' + Math.floor(Date.now() / 1000))[0][0].n);

  // Midnight, without waiting for it: make today's salt yesterday's. The visitor's mark was made under it.
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  sql(`DELETE FROM salts WHERE day = ${q(yesterday)}; UPDATE salts SET day = ${q(yesterday)} WHERE day = ${q(today)}`);
  const afterMidnight = await req('POST', '/api/visits/', { ip: a });
  const newSalts = sql('SELECT day, salt FROM salts ORDER BY day')[0];
  check('counter: the daily change of salt does not let a visitor be counted twice', afterMidnight.json?.counted === false && afterMidnight.json?.count === expected, brief(afterMidnight));
  check('salt: a new one is made for the new day, yesterday\'s is kept one more day', newSalts.length === 2 && newSalts[1].day === today && newSalts[1].salt !== salt && newSalts[0].salt === salt, JSON.stringify(newSalts.map((s) => s.day)));
  // Two days on: the salt the visitor's mark was made with is too old to be kept.
  sql(`UPDATE salts SET day = '2000-01-01' WHERE day = ${q(yesterday)}`);
  const twoDaysOn = await req('POST', '/api/visits/', { ip: a });
  check('salt: one older than yesterday is deleted', sql("SELECT COUNT(*) AS n FROM salts WHERE day = '2000-01-01'")[0][0].n === 0);
  check('salt: with it gone, yesterday\'s marks cannot be matched to anyone any more (the visitor is new again)', twoDaysOn.json?.counted === true && twoDaysOn.json?.count === expected + 1, brief(twoDaysOn));
  expected += twoDaysOn.json?.counted ? 1 : 0;
  check('counter: the database agrees with every count above', dbCount() === expected, `database ${dbCount()}, expected ${expected}`);

  /* ---- the guest book: what is refused */
  const entriesBefore = sql('SELECT COUNT(*) AS n FROM guestbook')[0][0].n;
  const visitor = ip4();
  const refusedWith = async (label, over, code, status = 400, opt = {}) => {
    const r = await sign(entry(over).fields, { ip: visitor, ...opt });
    check(`guest book refuses ${label} (${status} ${code})`, r.status === status && r.json?.ok === false && r.json?.error === code, brief(r));
  };
  await refusedWith('a missing name', { name: undefined }, 'name');
  await refusedWith('an empty name', { name: '   ' }, 'name');
  await refusedWith('a name of 41 characters', { name: 'n'.repeat(41) }, 'name');
  await refusedWith('a name that is not text', { name: 12 }, 'name');
  await refusedWith('a name made of control characters only', { name: '\u0000\u0007\u001b' }, 'name');
  await refusedWith('a name made of invisible characters only', { name: '\u200b\u200d\u2060' }, 'name');
  await refusedWith('a missing message', { message: undefined }, 'message');
  await refusedWith('an empty message', { message: ' \n \n ' }, 'message');
  await refusedWith('a message of 1001 characters', { message: 'm'.repeat(1001) }, 'message');
  await refusedWith('a site that is not http or https (javascript:)', { site: 'javascript:alert(1)' }, 'site');
  await refusedWith('a site that is not http or https (ftp:)', { site: 'ftp://example.org/' }, 'site');
  await refusedWith('a site without a scheme', { site: 'example.org' }, 'site');
  await refusedWith('a site with a password in it', { site: 'https://someone:secret@example.org/' }, 'site');
  await refusedWith('a site longer than 200 characters', { site: `https://example.org/${'a'.repeat(200)}` }, 'site');
  await refusedWith('a site that is not text', { site: ['https://example.org'] }, 'site');
  await refusedWith('an avatar id with other characters', { avatar: 'Bad_ID' }, 'avatar');
  await refusedWith('an avatar id of 33 characters', { avatar: 'a'.repeat(33) }, 'avatar');
  await refusedWith('a filled-in trap field', { subject: 'buy now' }, 'spam');
  await refusedWith('a form sent after 2.9 seconds', { t: 2999 }, 'too_fast');
  await refusedWith('a JSON entry without the time field', { t: undefined }, 'too_fast');
  await refusedWith('a time field that is not a number', { t: 'soon' }, 'too_fast');
  await refusedWith('a cross-origin entry', {}, 'origin', 403, { origin: 'https://example.org' });
  await refusedWith('an entry with no Origin header', {}, 'origin', 403, { origin: null });
  const plain = await req('POST', '/api/guestbook/', { ip: visitor, body: JSON.stringify(entry().fields), type: 'text/plain' });
  check('guest book refuses a body that is neither JSON nor a form (415 unsupported_type)', plain.status === 415 && plain.json?.error === 'unsupported_type', brief(plain));
  const broken = await req('POST', '/api/guestbook/', { ip: visitor, body: '{"name": "apitest", ', type: 'application/json' });
  check('guest book refuses JSON that does not parse (400 bad_request)', broken.status === 400 && broken.json?.error === 'bad_request', brief(broken));
  const list = await req('POST', '/api/guestbook/', { ip: visitor, json: [entry().fields] });
  check('guest book refuses JSON that is not an object (400 bad_request)', list.status === 400 && list.json?.error === 'bad_request', brief(list));
  const huge = await sign(entry({ message: 'x'.repeat(40000) }).fields, { ip: visitor });
  check('guest book refuses a body over 32 kB (413 too_large)', huge.status === 413 && huge.json?.error === 'too_large', brief(huge));
  for (const bad of ['?limit=0', '?limit=abc', '?before=-1', '?before=']) {
    const r = await req('GET', `/api/guestbook/${bad}`);
    check(`guest book refuses the query ${bad} (400 bad_query)`, r.status === 400 && r.json?.error === 'bad_query', brief(r));
  }
  check('nothing that was refused was stored, and no refusal used up the hourly limit', sql('SELECT COUNT(*) AS n FROM guestbook')[0][0].n === entriesBefore && sql("SELECT COUNT(*) AS n FROM marks WHERE kind = 'sign'")[0][0].n === before.marks.filter((m) => m.kind === 'sign' && m.until > Date.now() / 1000).length);

  /* ---- the guest book: an entry's way from pending to shown */
  const e1 = entry({ name: '<b>Bobby</b> & "Tables"', message: '<script>alert(1)</script><img src=x onerror=alert(1)> &amp; &lt;', site: 'https://example.org/a path?x=<1>', avatar: 'dot-green' });
  e1.fields.message += ` ${e1.marker}`;
  const signed = await sign(e1.fields, { ip: ip4() });
  check('guest book: a good entry is taken in as pending (201)', signed.status === 201 && signed.json?.ok === true && signed.json?.status === 'pending', brief(signed));
  const id1 = idOf(e1.marker);
  let shown = await publicList();
  check('guest book: a pending entry is not shown', Array.isArray(shown?.entries) && !shown.entries.some((e) => e.id === id1), JSON.stringify(shown).slice(0, 200));
  const pending = await admin('GET', '?status=pending&limit=100');
  check('admin: the pending list has it', pending.status === 200 && pending.json?.entries?.some((e) => e.id === id1 && e.status === 'pending') && typeof pending.json?.counts?.pending === 'number', brief(pending));
  const approved = await act(id1, 'approve');
  check('admin: approve answers ok', approved.status === 200 && approved.json?.ok === true && approved.json?.status === 'approved', brief(approved));
  shown = await publicList();
  const got = shown?.entries?.find((e) => e.id === id1);
  check('guest book: after approval the entry is shown', !!got, JSON.stringify(shown).slice(0, 200));
  check('guest book: HTML and script text comes back as the same text', got?.name === e1.fields.name && got?.message === e1.fields.message, JSON.stringify(got));
  check('guest book: an entry has exactly id, name, message, site, avatar, created_at', got && Object.keys(got).sort().join() === 'avatar,created_at,id,message,name,site' && got.avatar === 'dot-green' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(got.created_at), JSON.stringify(got));
  check('guest book: the site is stored as the URL parser writes it', got?.site === 'https://example.org/a%20path?x=%3C1%3E', got?.site);

  const rejected = await act(id1, 'reject');
  shown = await publicList();
  check('guest book: after rejection the entry is hidden', rejected.json?.status === 'rejected' && !shown.entries.some((e) => e.id === id1), brief(rejected));
  const rejectedList = await admin('GET', '?status=rejected');
  check('admin: the rejected list has it', rejectedList.json?.entries?.some((e) => e.id === id1), brief(rejectedList));
  await act(id1, 'approve');
  shown = await publicList();
  check('guest book: approved again, it is shown again', shown.entries.some((e) => e.id === id1));
  const removed = await act(id1, 'delete');
  shown = await publicList();
  check('guest book: after removal the entry is hidden', removed.json?.status === 'deleted' && !shown.entries.some((e) => e.id === id1), brief(removed));
  check('admin: a removed entry is gone from the database', sql(`SELECT COUNT(*) AS n FROM guestbook WHERE id = ${Number(id1)}`)[0][0].n === 0);
  const removedAgain = await act(id1, 'delete');
  check('admin: acting on an entry that is not there answers 404 not_found', removedAgain.status === 404 && removedAgain.json?.error === 'not_found', brief(removedAgain));

  /* ---- the guest book: cleaning what was typed */
  const e2 = entry({ name: '  Zoe\u0308\tA\u0000B\u0007C\r\nD  ', site: '  ', avatar: '' });
  e2.fields.message = `  line 1\r\nline 2 \n\n\n\n\u0001line 3\u2028line 4 ${e2.marker}  `;
  const cleaned = await sign(e2.fields, { ip: ip4() });
  const row = sql(`SELECT name, message, site, avatar, status FROM guestbook WHERE id = ${Number(idOf(e2.marker))}`)[0][0];
  check('guest book: a name is trimmed, put into NFC, and loses its control characters', cleaned.status === 201 && row?.name === 'Zo\u00eb ABC D', JSON.stringify(row?.name));
  check('guest book: a message keeps its line breaks and loses the other control characters', row?.message === `line 1\nline 2\n\nline 3\nline 4 ${e2.marker}`, JSON.stringify(row?.message));
  check('guest book: an entry is stored as pending, with empty site and avatar when none were given', row?.status === 'pending' && row?.site === '' && row?.avatar === '');
  const edge = entry({ name: '\u{1F600}'.repeat(40) });
  edge.fields.message = `${'\u{1F600}'.repeat(1000 - edge.marker.length - 1)} ${edge.marker}`;
  const edgeReply = await sign(edge.fields, { ip: ip4() });
  check('guest book: 40 and 1000 characters are allowed, counted as characters and not as bytes', edgeReply.status === 201, brief(edgeReply));
  const quick = await sign(entry({ t: 3000 }).fields, { ip: ip4() });
  check('guest book: a form sent after exactly 3 seconds is accepted', quick.status === 201, brief(quick));

  /* ---- newest first, and pages */
  const three = [];
  for (let i = 0; i < 3; i++) {
    const e = entry();
    await sign(e.fields, { ip: ip4() });
    const id = idOf(e.marker);
    await act(id, 'approve');
    three.push(id);
  }
  const page1 = await publicList('?limit=2');
  const mine = (page) => page.entries.map((e) => e.id).filter((id) => three.includes(id));
  check('guest book: newest first, and limit=2 gives two entries and says there are more', page1.entries.length === 2 && page1.more === true && page1.entries[0].id === three[2] && page1.entries[1].id === three[1], JSON.stringify(page1.entries.map((e) => e.id)));
  const page2 = await publicList(`?limit=2&before=${page1.entries[1].id}`);
  check('guest book: before=<id> gives the entries below it', mine(page2)[0] === three[0] && page2.entries.every((e) => e.id < page1.entries[1].id), JSON.stringify(page2.entries.map((e) => e.id)));
  const wide = await req('GET', '/api/guestbook/?limit=1000');
  check('guest book: a limit over 50 is cut to 50', wide.status === 200 && wide.json?.entries?.length <= 50, brief(wide));

  /* ---- limits */
  const keen = ip4();
  const tries = [];
  for (let i = 0; i < 4; i++) tries.push(await sign(entry().fields, { ip: keen }));
  check('guest book: the hourly limit lets 3 entries from one visitor in and refuses the 4th (429 rate_limited)', tries.slice(0, 3).every((r) => r.status === 201) && tries[3].status === 429 && tries[3].json?.error === 'rate_limited' && Number(tries[3].headers['retry-after']) > 0, tries.map((r) => r.status).join());
  const other = await sign(entry().fields, { ip: ip4() });
  check('guest book: another visitor can still sign', other.status === 201, brief(other));
  const eager = ip4();
  const flood = await Promise.all(Array.from({ length: 12 }, () => sign(entry().fields, { ip: eager })));
  check('guest book: 12 entries at once from one visitor: 3 get in', flood.filter((r) => r.status === 201).length === 3 && flood.filter((r) => r.status === 429).length === 9, flood.map((r) => r.status).join());

  /* ---- an ordinary form post, as a browser without JavaScript sends it */
  const f1 = entry();
  const { t: _t, ...plainFields } = f1.fields;
  const posted = await req('POST', '/api/guestbook/', { ip: ip4(), form: { ...plainFields, t: '' } });
  check('form post: answered with 303 to /heaven/guestbook/?signed=1', posted.status === 303 && posted.headers.location === '/heaven/guestbook/?signed=1#gb-signed' && posted.headers['cache-control'] === 'no-store', `${posted.status} ${posted.headers.location}`);
  check('form post: the entry is stored as pending', sql(`SELECT status FROM guestbook WHERE id = ${Number(idOf(f1.marker))}`)[0][0]?.status === 'pending');
  const badForm = await req('POST', '/api/guestbook/', { ip: ip4(), form: { ...plainFields, name: '' } });
  check('form post: a refusal is a 303 to ?error=<code>', badForm.status === 303 && badForm.headers.location === '/heaven/guestbook/?error=name#gb-error', `${badForm.status} ${badForm.headers.location}`);
  const fastForm = await req('POST', '/api/guestbook/', { ip: ip4(), form: { ...plainFields, t: '0' } });
  check('form post: a time field under 3 seconds is refused (?error=too_fast)', fastForm.headers.location === '/heaven/guestbook/?error=too_fast#gb-error', `${fastForm.status} ${fastForm.headers.location}`);
  const trapForm = await req('POST', '/api/guestbook/', { ip: ip4(), form: { ...plainFields, subject: 'x' } });
  check('form post: a filled-in trap field is refused (?error=spam)', trapForm.headers.location === '/heaven/guestbook/?error=spam#gb-error', `${trapForm.status} ${trapForm.headers.location}`);
  const f2 = entry();
  const boundary = `----apitest${run}`;
  const multipart = Object.entries({ ...f2.fields, t: '' }).map(([k, v]) => `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`).join('') + `--${boundary}--\r\n`;
  const postedMulti = await req('POST', '/api/guestbook/', { ip: ip4(), body: multipart, type: `multipart/form-data; boundary=${boundary}` });
  check('form post: multipart/form-data works the same', postedMulti.status === 303 && postedMulti.headers.location === '/heaven/guestbook/?signed=1#gb-signed' && idOf(f2.marker) !== null, `${postedMulti.status} ${postedMulti.headers.location}`);
  const crossForm = await req('POST', '/api/guestbook/', { ip: ip4(), origin: 'https://example.org', form: plainFields });
  check('form post: from another site it is refused and nothing is stored', crossForm.status === 403 || /error=origin/.test(crossForm.headers.location ?? ''), `${crossForm.status} ${crossForm.headers.location ?? ''}`);

  /* ---- more than 200 pending: closed until the owner has caught up */
  const waiting = sql("SELECT COUNT(*) AS n FROM guestbook WHERE status = 'pending'")[0][0].n;
  if (waiting <= 200) sql(`INSERT INTO guestbook (name, message) WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${200 - waiting}) SELECT 'apitest filler', 'apitest filler ${run}' FROM n`);
  const atLimit = await sign(entry().fields, { ip: ip4() });
  const overLimit = await sign(entry().fields, { ip: ip4() });
  const overForm = await req('POST', '/api/guestbook/', { ip: ip4(), form: plainFields });
  check('guest book: with 200 pending one more is taken, with 201 the next is refused (503 full)', atLimit.status === 201 && overLimit.status === 503 && overLimit.json?.error === 'full' && overForm.headers.location === '/heaven/guestbook/?error=full#gb-error', `${atLimit.status} ${brief(overLimit)} ${overForm.headers.location}`);
  sql(`DELETE FROM guestbook WHERE message = 'apitest filler ${run}'`);
  const reopened = await sign(entry().fields, { ip: ip4() });
  check('guest book: open again once fewer are pending', reopened.status === 201, brief(reopened));

  /* ---- the owner's side */
  const someId = three[0], still = () => sql(`SELECT status FROM guestbook WHERE id = ${Number(someId)}`)[0][0]?.status === 'approved';
  const out = [await req('GET', '/api/edit/messages/?status=pending', { ip: ip4() }), await req('GET', '/api/edit/messages/', { ip: ip4(), token: 'x'.repeat(43) }), await req('POST', '/api/edit/messages/', { ip: ip4(), json: { id: someId, action: 'delete' } }), await req('POST', '/api/edit/messages/', { ip: ip4(), form: { id: someId, action: 'delete' } })];
  check('owner: without a login, or with a made-up cookie, lists and actions are refused and nothing changes (401)', out.every((r) => r.status === 401 && r.json?.error === 'signed_out' && !('entries' in r.json)) && still(), out.map(brief).join(' | '));
  const right = await admin('GET', '?status=approved&limit=2');
  check('owner: signed in, the lists open, newest first, with counts', right.status === 200 && right.json.entries.length === 2 && right.json.entries[0].id > right.json.entries[1].id && right.json.more === true && right.json.counts.approved >= 3, brief(right));
  const bad = [await admin('GET', '?status=everything'), await admin('POST', '', { id: someId, action: 'promote' }), await admin('POST', '', { id: 'first', action: 'approve' })];
  check('owner: an unknown status, action or id is refused (400)', bad.every((r) => r.status === 400), bad.map(brief).join(' | '));
  const stolen = [await admin('POST', '', { id: someId, action: 'delete' }, { origin: 'https://example.org' }), await req('POST', '/api/edit/messages/', { token: TOKEN, origin: 'https://example.org', form: { id: someId, action: 'delete' } }), await req('POST', '/api/edit/undo/', { token: TOKEN, origin: 'https://example.org', form: { id: 1 } }), await req('POST', '/api/keystatic/update', { token: TOKEN, origin: 'https://example.org', headers: { 'no-cors': '1' }, json: { additions: [], deletions: [{ path: 'content/home.mdoc' }] } })];
  check('owner: another site cannot use a signed-in browser, even with the cookie', stolen.every((r) => r.status === 403 || r.status === 400) && still() && (await req('GET', '/')).status === 200, stolen.map(brief).join(' | '));

  /* ---- signing in */
  const login = (name, password, ip) => req('POST', '/api/edit/login', { ip, form: { name, password, next: '/edit/visitors/' } });
  const good = await login('Apitest', PASSWORD, ip4());
  check('sign in: the right password leads to the page asked for, with a cookie scripts cannot read', good.status === 303 && good.headers.location === '/edit/visitors/' && /^desk=[\w-]{40,}; .*HttpOnly/i.test(good.headers['set-cookie']?.[0] ?? '') && /SameSite=Lax/i.test(good.headers['set-cookie'][0]), JSON.stringify([good.status, good.headers.location]));
  const elsewhere = await req('POST', '/api/edit/login', { ip: ip4(), form: { name: 'apitest', password: PASSWORD, next: 'https://example.org/' } });
  check('sign in: a link cannot make it lead to another site', elsewhere.headers.location === '/edit/', elsewhere.headers.location);
  const nobody = await login('nobody', PASSWORD, ip4()), wrong = await login('apitest', 'wrong password', ip4());
  check('sign in: a wrong name and a wrong password get the same answer', nobody.headers.location === wrong.headers.location && /no=wrong/.test(wrong.headers.location) && !wrong.headers['set-cookie'], wrong.headers.location);
  const guesser = ip4(), guesses = [];
  for (let i = 0; i < 8; i++) guesses.push(await login('apitest', `wrong guess ${i}`, guesser));
  const locked = await login('apitest', PASSWORD, guesser);
  check('sign in: after 8 wrong passwords even the right one has to wait 15 minutes', guesses.every((r) => /no=wrong/.test(r.headers.location)) && /no=wait/.test(locked.headers.location), locked.headers.location);
  check('sign in: only that address has to wait', (await login('apitest', PASSWORD, ip4())).headers.location === '/edit/visitors/');
  const volley = await Promise.all(Array.from({ length: 12 }, ((ip) => (_, i) => login('apitest', `volley ${i}`, ip))(ip4())));
  check('sign in: 12 wrong passwords at once: 8 are looked at', volley.filter((r) => /no=wrong/.test(r.headers.location)).length === 8, volley.map((r) => r.headers.location).join());
  const kept = JSON.stringify([sql('SELECT * FROM people'), sql('SELECT * FROM sessions'), sql('SELECT * FROM invites')]);
  check('privacy: neither the password, the cookie nor the invitation is in the database, only what they hash to', ![PASSWORD, TOKEN, INVITE].some((x) => kept.includes(x)));

  /* ---- the editor's own requests */
  const put64 = (p, text) => req('POST', '/api/keystatic/update', { token: TOKEN, headers: { 'no-cors': '1' }, json: { additions: [{ path: p, contents: Buffer.from(text).toString('base64url') }], deletions: [] } });
  const places = ['../outside.yaml', 'content/../src/x.yaml', '/etc/x.yaml', 'src/pages/x.astro', 'public/evil.js', 'public/heaven/photos/../../x.jpg', 'content/x.js', 'package.json'];
  const tries2 = []; for (const p of places) tries2.push(await put64(p, 'title: x\n'));
  check('editor: it cannot write anywhere but content/ and the picture folders', tries2.every((r) => r.status >= 400 && r.status < 500), tries2.map((r, i) => `${places[i]} ${r.status}`).join(', '));
  const fake = await put64('public/heaven/photos/x.jpg', '<script>alert(1)</script>');
  check('editor: a file that is not a picture is refused, whatever its name', fake.status >= 400 && fake.status < 500 && /picture/i.test(fake.text), brief(fake));
  const spoiled = await put64('content/home.mdoc', '---\ntagline: [1, 2\n---\nx');
  check('editor: a save that would break a page is refused, and the page stays as it was', spoiled.status >= 400 && spoiled.status < 500 && (await req('GET', '/')).status === 200, brief(spoiled));
  check('editor: nothing of that was saved', sql('SELECT COUNT(*) AS n FROM saves')[0][0].n === 0 && sql('SELECT COUNT(*) AS n FROM files')[0][0].n === 0);

  const yaml = readFileSync('content/site.yaml', 'utf8'), shut = await put64('content/site.yaml', yaml.replace('guestbookOpen: true', 'guestbookOpen: false'));
  const late = await sign(entry({}).fields, { ip: ip4() }), page = await req('GET', '/heaven/guestbook/');
  check('guest book: closed at the desk, it takes nothing in and the page says so', shut.status === 200 && late.status === 403 && late.json?.error === 'closed' && page.text.includes('gb-closed') && !page.text.includes('gb-send'), brief(late));
  const bookOpen = await put64('content/site.yaml', yaml);
  check('guest book: opened again, it takes entries', bookOpen.status === 200 && (await sign(entry({}).fields, { ip: ip4() })).status === 201, brief(bookOpen));

  /* ---- visitor numbers */
  const see = (page, opt = {}) => req('POST', '/api/seen/', { json: { page, from: opt.from ?? '' }, ip: opt.ip, ...opt });
  const day = () => Object.fromEntries(sql('SELECT kind, name, SUM(n) AS n FROM tally GROUP BY kind, name')[0].map((r) => [`${r.kind} ${r.name}`.trim(), r.n]));
  const ada = ip4(), bob = ip4();
  await see('/', { ip: ada, from: 'https://www.instagram.com/ryan?x=private', headers: { 'X-Vercel-IP-Country': 'US' } }); await see('/', { ip: ada }); await see('/research/', { ip: ada }); await see('/', { ip: bob, headers: { 'X-Vercel-IP-Country': 'HK' } });
  let t = day();
  check('visitors: two people, three pages opened; the same page again within 30 minutes is not counted twice', t.people === 2 && t.views === 3 && t['page /'] === 2 && t['page /research/'] === 1, JSON.stringify(t));
  check('visitors: where they came from is kept as a site name only, and the country', t['from instagram.com'] === 1 && t['country US'] === 1 && t['country HK'] === 1 && !JSON.stringify(sql('SELECT * FROM tally')).includes('private'), JSON.stringify(t));
  await see('/', { ip: ip4(), ua: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' }); await see('/', { ip: ip4(), token: TOKEN }); await see('/not-a-page/', { ip: ip4() }); await see('/', { ip: ip4(), origin: 'https://example.org' }); await see('/edit/', { ip: ip4() });
  check('visitors: robots, the owner, made-up pages, the desk and other sites are not counted', JSON.stringify(day()) === JSON.stringify(t), JSON.stringify(day()));
  const many = ip4(); await Promise.all(Array.from({ length: 15 }, () => see('/cv/', { ip: many }))); t = day();
  check('visitors: 15 requests at once from one person count once', t.people === 3 && t['page /cv/'] === 1, JSON.stringify(t));
  check('visitors: no address is stored', ![ada, bob, many].some((ip) => JSON.stringify([sql('SELECT * FROM tally'), sql('SELECT * FROM marks')]).includes(ip)));

  /* ---- headers */
  const home = await req('GET', '/'), blog = await req('GET', '/heaven/'), door = await req('GET', '/edit/login/'), desk = await req('GET', '/edit/', { token: TOKEN });
  check('headers: public pages may be kept by Vercel under the name that every save clears', home.headers['vercel-cache-tag'] === 'site' && /s-maxage/.test(home.headers['vercel-cdn-cache-control']) && !home.headers['set-cookie'], JSON.stringify(home.headers));
  check('headers: the desk is never kept, never framed, never in a search engine; the blog is not in search engines either', [door, desk].every((r) => r.status === 200 && r.headers['cache-control'] === 'no-store' && r.headers['x-frame-options'] === 'DENY' && /noindex/.test(r.headers['x-robots-tag']) && !r.headers['vercel-cdn-cache-control']) && /noindex/.test(blog.headers['x-robots-tag']) && !home.headers['x-robots-tag'], JSON.stringify(desk.headers));
}

/* ================================================================== the checks in a browser */
async function browserChecks() {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch(), url = `${origin}/heaven/guestbook/`;
  try {
    // more than one page of entries, and some made of markup, put straight into the database
    sql("DELETE FROM guestbook");
    sql(`INSERT INTO guestbook (name, message, status) WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 25) SELECT 'row ' || i, 'x', 'approved' FROM n`);
    sql(`INSERT INTO guestbook (name, message, site, status) VALUES (${q('<img src=x onerror="window.__xss=1">')}, ${q('<script>window.__xss=2</script>\nsecond line')}, 'https://example.org/hello', 'approved'), ('js', 'x', 'javascript:alert(1)', 'approved')`);
    const context = await browser.newContext({ userAgent: UA, extraHTTPHeaders: { 'X-Vercel-Forwarded-For': ip4() } });
    context.setDefaultTimeout(8000);
    const page = await context.newPage(), trouble = [];
    page.on('pageerror', (e) => trouble.push(e.message));
    await page.goto(url); const rows = page.locator('.gb-entry'); await rows.first().waitFor();
    check('browser: 20 entries and a button for more', (await rows.count()) === 20);
    const evil = rows.nth(1);
    check('browser: markup in an entry is shown as text and does nothing', (await evil.locator('.gb-name').textContent()).startsWith('<img src=x') && (await evil.locator('.gb-message').textContent()).includes('<script>') && (await page.evaluate(() => window.__xss ?? null)) === null && (await evil.locator('script, img[src=x]').count()) === 0);
    check('browser: a web address becomes a link with rel="nofollow noopener ugc"; javascript: does not', (await evil.locator('a.gb-site').getAttribute('rel')) === 'nofollow noopener ugc' && (await rows.first().locator('a').count()) === 0);
    await page.getByRole('button', { name: 'More entries' }).click(); await page.waitForFunction(() => document.querySelectorAll('.gb-entry').length > 20);
    check('browser: the button adds the rest and goes away', (await rows.count()) === 27 && !(await page.getByRole('button', { name: 'More entries' }).isVisible()));
    check('browser: no script errors', trouble.length === 0, trouble.join(' | ')); await context.close();

    const plain = await browser.newContext({ userAgent: UA, javaScriptEnabled: false, extraHTTPHeaders: { 'X-Vercel-Forwarded-For': ip4() } }), np = await plain.newPage();
    plain.setDefaultTimeout(8000);
    await np.goto(url); await np.locator('form [name=name]').fill('plain'); await np.locator('form [name=message]').fill('no script\nsecond line'); await np.locator('form button[type=submit]').first().click(); await np.waitForURL('**/heaven/guestbook/?signed=1**');
    check('browser without JavaScript: the form works by itself and the page says the entry is waiting', (await np.locator('#gb-signed').isVisible()) && sql("SELECT status FROM guestbook WHERE name = 'plain'")[0][0]?.status === 'pending'); await plain.close();
  } finally { await browser.close(); }
}

/* ================================================================== run */
try {
  for (let i = 0; i < 100 && !(await req('GET', '/api/visits/').then((r) => r.status === 200, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
  const opened = await req('POST', '/api/edit/invite', { form: { link: INVITE, password: PASSWORD } });
  TOKEN = /desk=([\w-]+)/.exec(opened.headers['set-cookie']?.[0] ?? '')?.[1] ?? '';
  check('an invitation makes a login', opened.json?.ok === true && TOKEN.length >= 40, brief(opened));
  const used = await req('POST', '/api/edit/invite', { form: { link: INVITE, password: `${PASSWORD}x` } });
  check('it works once', used.status === 400 && used.json?.error === 'link', brief(used));
  await apiChecks();
  if (!flag('no-browser')) await browserChecks();
} catch (err) {
  check('the run finished without an unexpected error', false, err?.stack ?? String(err));
}
check('the server wrote no errors into its log', !/\bfailed\b|Error/.test(log.replace(/\[content\] refused a save.*/g, '')), log.slice(-400));
console.log(`\n${passed + failed} checks: ${passed} pass, ${failed} fail${skipped ? `, and ${skipped} skipped` : ''}`);
process.exit(failed ? 1 : 0);
