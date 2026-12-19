#!/usr/bin/env node
// Checks the visitor counter and the guest book against a running LOCAL server, first over HTTP, then in a browser.
//
//   source scripts/env.sh && node scripts/apitest.mjs http://127.0.0.1:4320 [--no-browser] [--edit-url http://127.0.0.1:4321]
//
// It prints one line per check ("pass" or "FAIL") and a count at the end; the exit code is 1 if anything failed.
//
// The test really counts visits and really signs the guest book, so it puts the database back afterwards: it reads
// and repairs the local D1 files (.cloudflare/state) through wrangler, the same way `npm run db:migrate:local` does.
// That is also why it refuses any address that is not on this machine. It pretends to be many visitors by sending
// its own CF-Connecting-IP header, which only works where no Cloudflare edge is in front. Run it while nobody else
// is using that server: a real visit made during the run would be put back along with the test's own.
//
// The admin token is read from .dev.vars and is never printed.
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHmac, randomInt } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => (args.indexOf(`--${name}`) >= 0 ? args[args.indexOf(`--${name}`) + 1] : undefined);
const baseArg = args.find((a) => /^https?:\/\//.test(a) && a !== option('edit-url'));
if (!baseArg) {
  console.error('usage: node scripts/apitest.mjs <base-url> [--no-browser] [--edit-url <url>]');
  process.exit(2);
}
const base = new URL(baseArg);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname)) {
  console.error(`apitest changes the database and repairs it through the local D1 files, so it only runs against a server on this machine (got ${base.hostname}).`);
  process.exit(2);
}
const origin = base.origin;
const editUrl = option('edit-url');
if (editUrl && !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(editUrl).hostname)) {
  console.error('--edit-url has to be a server on this machine too.');
  process.exit(2);
}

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

/* ------------------------------------------------------------------ the admin token */
function readToken() {
  const file = path.join(root, '.dev.vars');
  if (!existsSync(file)) return '';
  const line = readFileSync(file, 'utf8').split('\n').find((l) => l.startsWith('GUESTBOOK_ADMIN_TOKEN='));
  return line ? line.slice('GUESTBOOK_ADMIN_TOKEN='.length).trim().replace(/^(['"])(.*)\1$/, '$2') : '';
}
const TOKEN = readToken();

/* ------------------------------------------------------------------ the local database, through wrangler */
const wrangler = path.join(root, 'node_modules/wrangler/bin/wrangler.js');
function sql(command) {
  const out = execFileSync(
    process.execPath,
    [wrangler, 'd1', 'execute', 'DB', '--local', '--config', 'migrations/wrangler.d1-local.jsonc', '--persist-to', '.cloudflare/state', '--json', '--command', command],
    { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', CLOUDFLARE_CF_FETCH_ENABLED: 'false' } },
  );
  return JSON.parse(out.slice(out.indexOf('['))).map((r) => r.results ?? []);
}
const q = (text) => `'${String(text).replaceAll("'", "''")}'`;
const dbCount = () => sql('SELECT count FROM visits WHERE id = 1')[0][0].count;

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
  if (opt.ip !== null) headers['CF-Connecting-IP'] = opt.ip ?? '198.18.0.1';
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
  if (opt.token) headers.Authorization = `Bearer ${opt.token}`;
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
const admin = (method, query = '', json, opt = {}) => req(method, `/api/guestbook/admin/${query}`, { token: TOKEN, ip: adminIp, json, ...opt });
const act = (id, action) => admin('POST', '', { id, action });
const publicList = async (query = '?limit=50') => (await req('GET', `/api/guestbook/${query}`)).json;
/** The id of an entry by the marker in its message, whatever its status (read from the database). */
const idOf = (marker) => sql(`SELECT id FROM guestbook WHERE message LIKE ${q(`%${marker}%`)} OR name LIKE ${q(`%${marker}%`)}`)[0][0]?.id ?? null;

/* ------------------------------------------------------------------ before and after */
let before = null;
function snapshot() {
  const [[row], marks, salts] = sql(
    "SELECT (SELECT count FROM visits WHERE id = 1) AS visits, (SELECT COUNT(*) FROM guestbook) AS entries, (SELECT COALESCE(MAX(id), 0) FROM guestbook) AS top, (SELECT seq FROM sqlite_sequence WHERE name = 'guestbook') AS seq; SELECT kind, hash, until, ref FROM marks; SELECT day, salt FROM salts ORDER BY day",
  );
  return { ...row, marks, salts };
}
const markKey = (m) => `${m.kind}|${m.hash}|${m.until}|${m.ref}`;

function restore() {
  if (!before) return;
  const kept = new Set(before.marks.map(markKey));
  const now = Math.floor(Date.now() / 1000);
  // Marks that were there before and are still good stay; everything this run made goes.
  const extra = sql('SELECT rowid AS r, kind, hash, until, ref FROM marks')[0].filter((m) => !kept.has(markKey(m))).map((m) => m.r);
  const statements = [
    `UPDATE visits SET count = ${Number(before.visits)} WHERE id = 1`,
    `DELETE FROM guestbook WHERE id > ${Number(before.top)}`,
    before.seq === null || before.seq === undefined ? "DELETE FROM sqlite_sequence WHERE name = 'guestbook'" : `UPDATE sqlite_sequence SET seq = ${Number(before.seq)} WHERE name = 'guestbook'`,
    extra.length ? `DELETE FROM marks WHERE rowid IN (${extra.join(',')})` : 'SELECT 1',
    'DELETE FROM salts',
    ...before.salts.map((s) => `INSERT INTO salts (day, salt) VALUES (${q(s.day)}, ${q(s.salt)})`),
  ];
  sql(statements.join('; '));
  const after = snapshot();
  const same =
    after.visits === before.visits &&
    after.entries === before.entries &&
    after.top === before.top &&
    (after.seq ?? null) === (before.seq ?? null) &&
    JSON.stringify(after.salts) === JSON.stringify(before.salts) &&
    after.marks.every((m) => kept.has(markKey(m))) &&
    before.marks.filter((m) => m.until > now + 5).every((m) => after.marks.some((a) => markKey(a) === markKey(m)));
  check(`clean-up: the database is as it was found (count ${after.visits}, ${after.entries} entries, ${after.marks.length} marks, ${after.salts.length} salts)`, same, JSON.stringify({ before: { ...before, marks: before.marks.length, salts: before.salts.length }, after: { ...after, marks: after.marks.length, salts: after.salts.length } }));
}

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
  const deskBare = await req('GET', '/api/guestbook/admin?status=pending&limit=5', { token: TOKEN, ip: adminIp });
  const lockedSlashed = await req('GET', '/api/guestbook/admin/', { ip: adminIp });
  const lockedBare = await req('GET', '/api/guestbook/admin', { ip: adminIp });
  check('address: /api/guestbook/admin answers the same as /api/guestbook/admin/ (with the token and without)', deskSlashed.status === 200 && alike(deskBare, deskSlashed) && lockedSlashed.status === 401 && alike(lockedBare, lockedSlashed), `${deskSlashed.status} ${deskBare.status} ${lockedSlashed.status} ${lockedBare.status}`);
  const postBare = [
    await req('POST', '/api/visits', { ip: ip4(), ua: 'curl/8.7.1' }),
    await req('POST', '/api/guestbook', { ip: ip4(), json: entry({ name: '' }).fields }),
    await req('POST', '/api/guestbook', { ip: ip4(), form: { name: '', message: 'x' } }),
    await req('POST', '/api/guestbook/admin', { ip: adminIp, token: TOKEN, json: { id: 1, action: 'promote' } }),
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
  if (dbCount() !== expected) throw new Error('The server is not using the local database in .cloudflare/state; stopping before anything else is changed.');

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
  check('the admin token in .dev.vars is there and long enough for these checks', TOKEN.length >= 16);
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
  const someId = three[0];
  const noToken = await req('GET', '/api/guestbook/admin/?status=pending', { ip: ip4() });
  check('admin: a missing token is refused (401)', noToken.status === 401 && noToken.json?.error === 'unauthorized' && /bearer/i.test(noToken.headers['www-authenticate'] ?? ''), brief(noToken));
  const wrongToken = await req('GET', '/api/guestbook/admin/?status=pending', { ip: ip4(), token: `${TOKEN}x` });
  check('admin: a wrong token is refused (401)', wrongToken.status === 401 && wrongToken.json?.error === 'unauthorized' && !('entries' in (wrongToken.json ?? {})), brief(wrongToken));
  const basic = await req('GET', '/api/guestbook/admin/', { ip: ip4(), headers: { Authorization: `Basic ${Buffer.from(`owner:${TOKEN}`).toString('base64')}` } });
  check('admin: the token in another kind of Authorization header is refused (401)', basic.status === 401, brief(basic));
  const noTokenPost = await req('POST', '/api/guestbook/admin/', { ip: ip4(), json: { id: someId, action: 'delete' } });
  const wrongTokenPost = await req('POST', '/api/guestbook/admin/', { ip: ip4(), token: 'not-the-token-at-all', json: { id: someId, action: 'delete' } });
  check('admin: actions without the right token are refused and change nothing', noTokenPost.status === 401 && wrongTokenPost.status === 401 && sql(`SELECT status FROM guestbook WHERE id = ${Number(someId)}`)[0][0]?.status === 'approved', `${noTokenPost.status} ${wrongTokenPost.status}`);
  const rightToken = await admin('GET', '?status=approved&limit=2');
  check('admin: the right token opens the lists, newest first, with counts', rightToken.status === 200 && rightToken.json?.ok === true && rightToken.json.entries.length === 2 && rightToken.json.entries[0].id > rightToken.json.entries[1].id && rightToken.json.more === true && rightToken.json.counts.approved >= 3, brief(rightToken));
  const badStatus = await admin('GET', '?status=everything');
  const badAction = await admin('POST', '', { id: someId, action: 'promote' });
  const badId = await admin('POST', '', { id: 'first', action: 'approve' });
  check('admin: an unknown status, action or id is refused (400)', badStatus.status === 400 && badStatus.json?.error === 'bad_query' && badAction.status === 400 && badAction.json?.error === 'bad_request' && badId.status === 400, `${brief(badStatus)} | ${brief(badAction)} | ${brief(badId)}`);

  const guesser = ip4();
  const guesses = [];
  for (let i = 0; i < 5; i++) guesses.push(await req('GET', '/api/guestbook/admin/', { ip: guesser, token: `wrong-guess-number-${i}` }));
  const locked = await req('GET', '/api/guestbook/admin/', { ip: guesser, token: TOKEN });
  check('admin: after 5 wrong tokens from one address even the right one is refused (429 too_many_attempts)', guesses.every((r) => r.status === 401) && locked.status === 429 && locked.json?.error === 'too_many_attempts' && Number(locked.headers['retry-after']) > 0, `${guesses.map((r) => r.status).join()} then ${brief(locked)}`);
  const elsewhere = await req('GET', '/api/guestbook/admin/', { ip: ip4(), token: TOKEN });
  check('admin: the throttle is per address: the right token from elsewhere still works', elsewhere.status === 200, brief(elsewhere));
  const patient = ip4();
  for (let i = 0; i < 8; i++) await req('GET', '/api/guestbook/admin/', { ip: patient });
  for (let i = 0; i < 8; i++) await req('GET', '/api/guestbook/admin/', { ip: patient, token: TOKEN });
  const stillFine = await req('GET', '/api/guestbook/admin/', { ip: patient, token: TOKEN });
  check('admin: requests without a token, and requests with the right one, do not count as failures', stillFine.status === 200, brief(stillFine));
  const storm = ip4();
  const volley = await Promise.all(Array.from({ length: 15 }, (_, i) => req('GET', '/api/guestbook/admin/', { ip: storm, token: `volley-guess-${i}` })));
  check('admin: 15 wrong tokens at once: 5 are looked at, 10 are turned away unseen', volley.filter((r) => r.status === 401).length === 5 && volley.filter((r) => r.status === 429).length === 10, volley.map((r) => r.status).join());

  if (editUrl) {
    const edit = new URL(editUrl);
    const there = (method, pathname, opt = {}) => req(method, new URL(pathname, edit).href, { origin: edit.origin, ...opt });
    const g = await there('GET', '/api/visits/');
    const p = await there('POST', '/api/visits/');
    const l = await there('GET', '/api/guestbook/');
    const s = await there('POST', '/api/guestbook/', { json: entry().fields });
    const f = await there('POST', '/api/guestbook/', { form: plainFields });
    const ad = await there('GET', '/api/guestbook/admin/', { token: TOKEN });
    const quiet = (r) => r.status === 200 && r.json?.ok === false && r.json?.error === 'unavailable';
    check('editing server: every endpoint answers 200 {"ok":false,"error":"unavailable"} (a form post: 303 ?error=unavailable)', [g, p, l, s, ad].every(quiet) && f.status === 303 && f.headers.location === '/heaven/guestbook/?error=unavailable#gb-error', [g, p, l, s, f, ad].map((r) => r.status).join());
  }
}

/* ================================================================== the checks in a browser */
async function browserChecks() {
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch (err) {
    check('browser: Playwright is installed', false, err.message);
    return;
  }
  // Launched the way scripts/shot.mjs does it.
  const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  /** Waits until fn() is truthy; gives the last value either way. */
  const until = async (fn, ms = 8000) => {
    const end = Date.now() + ms;
    let value;
    for (;;) {
      value = await fn().catch(() => null);
      if (value || Date.now() > end) return value;
      await sleep(80);
    }
  };
  const pageUrl = new URL('/dev/guestbook/', base).href;
  /**
   * A browser context whose pages the dev server cannot reload. A dev server tells every open page to reload
   * whenever a file in the project is saved; in the middle of a check that empties the form and starts the page
   * again. Its live-reload channel is a WebSocket, so the WebSocket is answered here and never reaches the server.
   */
  const newContext = async (options) => {
    const context = await browser.newContext(options);
    context.setDefaultTimeout(15000);
    await context.routeWebSocket(/.*/, () => {});
    return context;
  };
  const SIGNED = 'Your entry is waiting for approval.';
  const TOO_FAST = 'That was sent too quickly. Wait a few seconds and send it again.';
  const NOT_HERE = 'The guest book is not running here.';
  // What a browser writes into its console by itself when the server refuses something on purpose.
  const refusedOnPurpose = /Failed to load resource: the server responded with a status of (400|401|429)/;

  try {
    /* ---- a visitor with an ordinary browser */
    const visitorIp = ip4();
    const context = await newContext({ userAgent: UA, extraHTTPHeaders: { 'CF-Connecting-IP': visitorIp } });
    const page = await context.newPage();
    const trouble = [];
    const visitCalls = [];
    let listCalls = 0;
    let adminPosts = 0;
    page.on('console', (m) => m.type() === 'error' && trouble.push(`console: ${m.text()}`));
    page.on('pageerror', (e) => trouble.push(`pageerror: ${e.message}`));
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.pathname === '/api/visits/') visitCalls.push(r.method());
      if (u.pathname === '/api/guestbook/' && r.method() === 'GET') listCalls++;
      if (u.pathname === '/api/guestbook/admin/' && r.method() === 'POST') adminPosts++;
    });
    const open = page.locator('#dev-open');
    const book = open.locator('[data-mount="guestbook"]');
    const status = open.locator('[data-gb="status"]');
    const statusIs = (text) => until(async () => (await status.textContent()) === text);
    const names = () => open.locator('.gb-entry .gb-name').allTextContents();
    const shownEntry = (name) => open.locator('.gb-entry', { has: page.locator('.gb-name', { hasText: name }) });
    const listReady = () => until(async () => (await book.getAttribute('data-state')) === 'ready');
    const nameField = page.getByLabel('Name', { exact: true });
    const messageField = page.getByLabel('Message', { exact: true });
    const siteField = page.getByLabel(/^Your site/);
    const sendButton = open.getByRole('button', { name: 'Sign the guest book' });
    /** Presses the button and gives the status of the server's answer. */
    const send = async () => {
      const [answer] = await Promise.all([page.waitForResponse((r) => new URL(r.url()).pathname === '/api/guestbook/' && r.request().method() === 'POST'), sendButton.click()]);
      return answer.status();
    };

    const countBefore = dbCount();
    await page.goto(pageUrl, { waitUntil: 'load' });
    const shownAt = Date.now();

    // straight away: too fast
    await nameField.fill('apitest browser');
    await messageField.fill(`Signed in a browser. ${run} b1`);
    const hasty = await send();
    check('browser: a form sent within 3 seconds is refused, and what was typed stays', hasty === 400 && (await statusIs(TOO_FAST)) && (await status.getAttribute('data-tone')) === 'error' && (await nameField.inputValue()) === 'apitest browser', `${hasty} ${await status.textContent()}`);

    // the counter
    const counted = await until(() => page.evaluate(() => document.documentElement.dataset.counted));
    check('browser: the first view of a session is counted', counted === String(countBefore + 1) && dbCount() === countBefore + 1 && visitCalls.join() === 'POST', `page says ${counted}, database ${dbCount()}, calls ${visitCalls.join()}`);
    const second = await page.evaluate(() => window.__gbTest.countVisit());
    check('browser: countVisit() again in the same session only reads (GET) and gives the same number', second === countBefore + 1 && visitCalls.join() === 'POST,GET', `${second} ${visitCalls.join()}`);

    // the form, as a person and as assistive technology meet it
    check('browser: the fields have real labels', (await nameField.count()) === 1 && (await messageField.count()) === 1 && (await siteField.count()) === 1 && (await nameField.getAttribute('id')) === 'gb-name');
    check('browser: the avatars are a radio group, each picture named by its alt text', (await open.getByRole('group', { name: /Picture/ }).count()) === 1 && (await open.getByRole('radio').count()) === 3 && (await open.getByRole('radio', { name: 'a blue dot' }).count()) === 1 && (await open.getByRole('radio', { name: 'None' }).isChecked()));
    const trap = open.locator('.gb-trap');
    check(
      'browser: the trap field is hidden from people, from assistive technology and from the Tab key',
      !(await trap.isVisible()) && (await trap.getAttribute('aria-hidden')) === 'true' && (await open.getByRole('textbox').count()) === 3 && (await open.locator('#gb-subject').getAttribute('tabindex')) === '-1' && (await page.getByRole('textbox', { name: /Leave this field empty/ }).count()) === 0,
    );
    check('browser: the status line is an aria-live region', (await status.getAttribute('aria-live')) === 'polite' && (await status.getAttribute('role')) === 'status');

    // signing
    await sleep(Math.max(0, 3400 - (Date.now() - shownAt)));
    const taken = await send();
    check('browser: after signing the page says the entry is waiting for approval, and the form is empty again', taken === 201 && (await statusIs(SIGNED)) && (await status.getAttribute('data-tone')) === 'ok' && (await nameField.inputValue()) === '' && (await messageField.inputValue()) === '', `${taken} ${await status.textContent()}`);
    check('browser: the new entry is not in the list (it is pending)', !(await names()).includes('apitest browser') && sql(`SELECT status FROM guestbook WHERE message = ${q(`Signed in a browser. ${run} b1`)}`)[0][0]?.status === 'pending');

    // an entry made of markup
    const evilName = '<img src=x onerror="window.__xss=1">';
    const evilMessage = `<img src=x onerror="window.__xss=2"><script>window.__xss=3</script> ${run} b2\nsecond line`;
    await nameField.fill(evilName);
    await messageField.fill(evilMessage);
    await siteField.fill('https://example.org/hello');
    await open.getByRole('radio', { name: 'a blue dot' }).check();
    await sleep(3400);
    const evilTaken = await send();
    check('browser: an entry made of <img onerror> and <script> text is taken in like any other', evilTaken === 201 && (await statusIs(SIGNED)), `${evilTaken} ${await status.textContent()}`);

    /* ---- the owner */
    const adminBox = page.locator('#dev-admin');
    const desk = adminBox.locator('[data-mount="admin"]');
    const adminStatus = adminBox.locator('[data-gba="status"]');
    const deskIdle = () => until(async () => (await desk.getAttribute('data-busy')) === null);
    const adminSays = async (text) => (await deskIdle()) && until(async () => (await adminStatus.textContent()) === text);
    const deskNames = (list) => adminBox.locator(`[data-gba-list="${list}"] .gba-name`).allTextContents();
    const deskEntry = (list, name) => adminBox.locator(`[data-gba-list="${list}"] .gba-entry`, { has: page.locator('.gba-name', { hasText: name }) });
    const kept = () => page.evaluate(() => sessionStorage.getItem('rp-gb-admin'));
    const tokenField = adminBox.locator('[data-gba="token"]');
    const lists = adminBox.locator('[data-gba="lists"]');

    check('browser: the token field is a password field with a label and no name', (await tokenField.getAttribute('type')) === 'password' && (await tokenField.getAttribute('name')) === null && (await page.getByLabel('Admin token').count()) === 1 && (await tokenField.isEnabled()));
    await tokenField.fill('this-is-not-the-token');
    await adminBox.getByRole('button', { name: 'Open' }).click();
    check('browser: a wrong token gets a clear message and opens nothing', (await adminSays('That token is wrong.')) && !(await lists.isVisible()) && (await kept()) === null, await adminStatus.textContent());
    await tokenField.fill(TOKEN);
    await adminBox.getByRole('button', { name: 'Open' }).click();
    check('browser: the right token opens the lists', (await adminSays('Open.')) && (await lists.isVisible()) && (await desk.getAttribute('data-state')) === 'open', await adminStatus.textContent());
    check(
      'browser: the token is kept in sessionStorage only: not in the address, a cookie, localStorage or the page',
      (await kept()) === TOKEN && !page.url().includes(TOKEN) && (await context.cookies()).length === 0 && (await page.evaluate(() => localStorage.length)) === 0 && !(await page.content()).includes(TOKEN) && (await tokenField.inputValue()) === '',
    );
    const waiting = await deskNames('pending');
    check('browser: the pending list shows both entries, the markup as plain text', waiting.includes('apitest browser') && waiting.includes(evilName), JSON.stringify(waiting.slice(0, 4)));
    for (const name of ['apitest browser', evilName]) {
      await deskEntry('pending', name).getByRole('button', { name: 'Approve' }).click();
      await deskIdle();
    }
    const nowWaiting = await deskNames('pending');
    const nowApproved = await deskNames('approved');
    check('browser: Approve moves an entry from the pending list to the approved one', (await adminSays('Approved. The entry now shows in the guest book.')) && nowApproved.includes(evilName) && nowApproved.includes('apitest browser') && !nowWaiting.includes(evilName) && !nowWaiting.includes('apitest browser'), await adminStatus.textContent());

    /* ---- the visitor again: the approved entries */
    await page.reload({ waitUntil: 'load' });
    await listReady();
    const shown = await names();
    check('browser: after approval the entries are in the list, newest first', shown[0] === evilName && shown[1] === 'apitest browser', JSON.stringify(shown.slice(0, 3)));
    const evil = shownEntry(evilName);
    const made = await open.locator('.gb-entries').evaluate((list) => ({ strayImages: list.querySelectorAll('img:not(.gb-avatar)').length, scripts: list.querySelectorAll('script').length, handlers: list.querySelectorAll('[onerror], [onclick], [onload]').length, xss: window.__xss ?? null }));
    check('browser: the <img onerror> entry created no element and ran nothing', made.strayImages === 0 && made.scripts === 0 && made.handlers === 0 && made.xss === null && (await evil.locator('.gb-name').innerHTML()).startsWith('&lt;img'), JSON.stringify(made));
    check('browser: its message is the same text, with a <br> where the line broke', (await evil.locator('.gb-message').evaluate((p) => [...p.childNodes].map((n) => (n.nodeType === 3 ? n.textContent : `<${n.nodeName}>`)).join(''))) === evilMessage.replace('\n', '<BR>'));
    const link = evil.locator('a.gb-site');
    check('browser: the site link has rel="nofollow noopener ugc" and shows the host', (await link.getAttribute('rel')) === 'nofollow noopener ugc' && (await link.getAttribute('href')) === 'https://example.org/hello' && (await link.textContent()) === 'example.org');
    check('browser: a known avatar id is drawn as that image, no avatar as nothing', (await evil.locator('img.gb-avatar').getAttribute('alt')) === 'a blue dot' && (await shownEntry('apitest browser').locator('img').count()) === 0);
    check('browser: a returning view in the same session reads the counter and does not count again', visitCalls.join() === 'POST,GET,GET' && dbCount() === countBefore + 1, visitCalls.join());

    // things the API would never store, put straight into the database: the page must still be safe with them
    sql(
      `INSERT INTO guestbook (name, message, site, avatar, status) VALUES ('apitest js-site ${run}', 'x', 'javascript:alert(1)', '', 'approved'), ('apitest odd-site ${run}', 'x', 'not an address', 'no-such-picture', 'approved'), ('apitest data-site ${run}', 'x', 'data:text/html,<script>alert(1)</script>', '', 'approved')`,
    );
    await page.reload({ waitUntil: 'load' });
    await listReady();
    const odd = shownEntry(`-site ${run}`);
    check('browser: a site that is not http or https gets no link; an unknown avatar id draws nothing', (await odd.count()) === 3 && (await odd.locator('a').count()) === 0 && (await odd.locator('img').count()) === 0, `${await odd.count()} entries, ${await odd.locator('a').count()} links, ${await odd.locator('img').count()} images`);

    // the owner again, in the same tab: no typing this time
    check('browser: in the same tab the admin view opens by itself after a reload', (await adminSays('Open.')) && (await lists.isVisible()), await adminStatus.textContent());
    const victim = deskEntry('approved', evilName);
    check(
      'browser: the admin view shows the full address of an entry\'s site, and markup as text',
      (await victim.locator('a.gba-site').textContent()) === 'https://example.org/hello' && /noreferrer/.test((await victim.locator('a.gba-site').getAttribute('rel')) ?? '') && (await adminBox.locator('.gba-entries img:not(.gb-avatar), .gba-entries script, .gba-entries [onerror]').count()) === 0 && (await page.evaluate(() => window.__xss ?? null)) === null,
    );
    const oddOnDesk = deskEntry('approved', `js-site ${run}`);
    check('browser: the admin view shows a site that is not http or https as text, not as a link', (await oddOnDesk.locator('span.gba-site').textContent()) === 'javascript:alert(1)' && (await oddOnDesk.locator('a').count()) === 0);
    const postsBefore = adminPosts;
    const remove = victim.locator('.gba-remove');
    await remove.click();
    const asked = (await remove.textContent()) === 'Remove for good?' && (await remove.getAttribute('data-armed')) !== null && (await adminStatus.textContent()) === 'Press Remove again to delete this entry for good.' && adminPosts === postsBefore;
    await remove.click();
    check('browser: Remove asks once more, then deletes the entry', asked && (await adminSays('Removed for good.')) && adminPosts === postsBefore + 1 && sql(`SELECT COUNT(*) AS n FROM guestbook WHERE name = ${q(evilName)}`)[0][0].n === 0, `asked: ${asked}, ${await adminStatus.textContent()}`);
    await page.reload({ waitUntil: 'load' });
    await listReady();
    check('browser: a removed entry is gone from the guest book', !(await names()).includes(evilName) && (await names()).includes('apitest browser'), JSON.stringify((await names()).slice(0, 5)));
    await deskIdle();

    // "More entries"
    sql(`INSERT INTO guestbook (name, message, status) WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 25) SELECT 'apitest row ' || i, 'apitest more ${run}', 'approved' FROM n`);
    await page.reload({ waitUntil: 'load' });
    await listReady();
    await deskIdle();
    const moreButton = open.getByRole('button', { name: 'More entries' });
    const total = sql("SELECT COUNT(*) AS n FROM guestbook WHERE status = 'approved'")[0][0].n;
    check('browser: the list shows 20 entries and a "More entries" button', (await open.locator('.gb-entry').count()) === 20 && (await moreButton.isVisible()) && (await names())[0] === 'apitest row 25', `${await open.locator('.gb-entry').count()} entries`);
    await moreButton.focus();
    await moreButton.click();
    await until(async () => (await open.locator('.gb-entry').count()) > 20);
    check('browser: the button adds the next page below and hands the focus to its first entry', (await open.locator('.gb-entry').count()) === Math.min(40, total) && (await page.evaluate(() => document.activeElement?.closest('.gb-entry')?.querySelector('.gb-name')?.textContent)) === 'apitest row 5', `${await open.locator('.gb-entry').count()} of ${total}`);
    for (let pages = 2; pages * 20 < total; pages++) {
      await moreButton.click();
      await until(async () => (await open.locator('.gb-entry').count()) >= Math.min((pages + 1) * 20, total));
    }
    check('browser: at the end of the list the button goes away, and no entry is shown twice', (await open.locator('.gb-entry').count()) === total && !(await moreButton.isVisible()) && new Set(await open.locator('.gb-entry').evaluateAll((items) => items.map((i) => i.dataset.id))).size === total, `${await open.locator('.gb-entry').count()} of ${total}`);

    // mounted twice; and a page swapped in by the frame
    const callsBefore = listCalls;
    await page.evaluate(() => window.__gbTest.mountAll());
    await sleep(400);
    check('browser: calling mount again on the same element does nothing', listCalls === callsBefore && (await open.locator('.gb-entry').count()) === total, `${listCalls - callsBefore} more requests`);
    await page.evaluate(async () => {
      // what the frame does: fresh markup from the server replaces the old, then mount is called on what it finds
      const fresh = new DOMParser().parseFromString(await (await fetch(location.href)).text(), 'text/html');
      document.querySelector('#dev-open').innerHTML = fresh.querySelector('#dev-open').innerHTML;
      window.__gbTest.mountAll();
    });
    await listReady();
    await sleep(300);
    check('browser: markup swapped in without a page load is mounted and filled, once', (await open.locator('.gb-entry').count()) === 20 && listCalls === callsBefore + 1, `${await open.locator('.gb-entry').count()} entries, ${listCalls - callsBefore} more requests`);
    await nameField.fill('apitest swapped');
    await messageField.fill(`Signed after a swap. ${run} b3`);
    await sleep(3400);
    const swappedTaken = await send();
    check('browser: the swapped-in form signs too', swappedTaken === 201 && (await statusIs(SIGNED)), `${swappedTaken} ${await status.textContent()}`);
    await nameField.fill('apitest fourth');
    await messageField.fill(`A fourth entry within the hour. ${run} b4`);
    await sleep(3400);
    const fourth = await send();
    check('browser: the fourth entry within the hour gets the limit\'s message, and what was typed stays', fourth === 429 && (await statusIs('Too many entries from this address. Try again in an hour.')) && (await nameField.inputValue()) === 'apitest fourth', `${fourth} ${await status.textContent()}`);

    // the closed guest book
    const closed = page.locator('#dev-closed');
    check('browser: open={false} shows the list and a line, and no form', (await closed.locator('form').count()) === 0 && (await closed.locator('.gb-closed').textContent()) === 'The guest book is closed to new entries.' && (await closed.locator('.gb-entry').count()) === 20);

    // reject
    await page.reload({ waitUntil: 'load' });
    await listReady();
    await adminSays('Open.');
    await deskEntry('pending', 'apitest swapped').getByRole('button', { name: 'Reject' }).click();
    check('browser: Reject moves an entry from the pending list to the rejected one', (await adminSays('Rejected. The entry is not shown.')) && (await deskNames('rejected')).includes('apitest swapped') && !(await deskNames('pending')).includes('apitest swapped'), await adminStatus.textContent());
    await page.reload({ waitUntil: 'load' });
    await listReady();
    await adminSays('Open.');
    check('browser: a rejected entry is not in the guest book', (await names())[0] === 'apitest row 25' && !(await names()).includes('apitest swapped') && sql(`SELECT status FROM guestbook WHERE name = 'apitest swapped'`)[0][0]?.status === 'rejected');
    await adminBox.getByRole('button', { name: 'Lock' }).click();
    check('browser: Lock forgets the token and closes the lists', (await adminSays('Locked. The token is forgotten.')) && (await kept()) === null && !(await lists.isVisible()) && (await adminBox.locator('.gba-entry').count()) === 0);
    const unexpected = trouble.filter((t) => !refusedOnPurpose.test(t));
    check('browser: nothing went wrong on the page in all of this (no exception, no console error but the refusals asked for)', unexpected.length === 0, unexpected.join(' | '));

    // back from a plain form post
    await page.goto(`${pageUrl}?signed=1#gb-signed`, { waitUntil: 'load' });
    check('browser: ?signed=1 says the entry is waiting for approval and is then taken out of the address', (await statusIs(SIGNED)) && page.url() === pageUrl, `${await status.textContent()} ${page.url()}`);
    await page.goto(`${pageUrl}?error=too_fast#gb-error`, { waitUntil: 'load' });
    check('browser: ?error=<code> says what was wrong', (await statusIs(TOO_FAST)) && page.url() === pageUrl, `${await status.textContent()} ${page.url()}`);
    await page.goto(`${pageUrl}?error=constructor&x=%3Cb%3E1`, { waitUntil: 'load' });
    check('browser: an unknown ?error= value gets the general sentence, never its own text', (await statusIs('The entry could not be saved. Try again.')) && page.url() === `${pageUrl}?x=%3Cb%3E1`, `${await status.textContent()} ${page.url()}`);
    await context.close();

    /* ---- an empty guest book (the list is answered by the test, so that it is empty whatever the database holds) */
    {
      const quiet = await newContext({ userAgent: UA });
      const p = await quiet.newPage();
      await p.route('**/api/guestbook/?*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"entries":[],"more":false}' }));
      await p.route('**/api/visits/', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"count":7}' }));
      await p.goto(pageUrl, { waitUntil: 'load' });
      const line = p.locator('#dev-open [data-gb="list-status"]');
      check('browser: an empty guest book says "No entries yet."', !!(await until(async () => (await line.textContent()) === 'No entries yet.')) && (await p.locator('#dev-open .gb-entry').count()) === 0 && !(await p.locator('#dev-open [data-gb="more"]').isVisible()));
      await quiet.close();
    }

    /* ---- what the admin view says when the server refuses for other reasons (the refusal is answered by the test) */
    for (const [label, status, error, sentence] of [
      ['is switched off (503 admin_off)', 503, 'admin_off', 'The admin is switched off on this server: GUESTBOOK_ADMIN_TOKEN is not set, or it is shorter than 16 characters.'],
      ['has seen too many wrong tokens (429 too_many_attempts)', 429, 'too_many_attempts', 'Too many wrong tokens from this address. Wait 15 minutes, then try again.'],
    ]) {
      const told = await newContext({ userAgent: UA });
      const p = await told.newPage();
      await p.route('**/api/guestbook/?*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"entries":[],"more":false}' }));
      await p.route('**/api/visits/', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"count":7}' }));
      await p.route('**/api/guestbook/admin/**', (route) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ ok: false, error }) }));
      await p.goto(pageUrl, { waitUntil: 'load' });
      await p.locator('#dev-admin [data-gba="token"]').fill('a-token-made-up-for-this-check');
      await p.locator('#dev-admin').getByRole('button', { name: 'Open' }).click();
      const line = p.locator('#dev-admin [data-gba="status"]');
      const says = await until(async () => (await line.textContent()) === sentence);
      check(`browser: when the admin ${label} the view says so and opens nothing`, !!says && (await line.getAttribute('data-tone')) === 'error' && !(await p.locator('#dev-admin [data-gba="lists"]').isVisible()) && (await p.locator('#dev-admin [data-gba="login"]').isVisible()), await line.textContent());
      await told.close();
    }

    /* ---- no API at this address */
    for (const [label, answer] of [['answers 404', (route) => route.fulfill({ status: 404, contentType: 'text/html', body: '<h1>404</h1>' })], ['cannot be reached', (route) => route.abort()]]) {
      const lonely = await newContext({ userAgent: UA });
      const p = await lonely.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.route('**/api/**', answer);
      await p.goto(pageUrl, { waitUntil: 'load' });
      const says = await until(async () => (await p.locator('#dev-open [data-gb="list-status"]').textContent()) === NOT_HERE);
      const controls = await p.locator('#dev-open form').evaluate((form) => [...form.querySelectorAll('input, textarea, button')].map((c) => c.disabled));
      const count = await until(() => p.evaluate(() => document.documentElement.dataset.counted));
      check(`browser: when the API ${label} the page says the guest book is not running here and the form is switched off`, !!says && controls.length >= 8 && controls.every(Boolean) && (await p.locator('#dev-open [data-mount="guestbook"]').getAttribute('data-state')) === 'off', `${controls.filter(Boolean).length} of ${controls.length} controls off`);
      check(`browser: when the API ${label} countVisit() gives null and nothing throws`, count === 'null' && (await p.evaluate(() => sessionStorage.getItem('rp-visit'))) === null && errors.length === 0, `${count} ${errors.join()}`);
      await lonely.close();
    }

    /* ---- the two notes for visitors whose browser runs no script, and the one rule a stylesheet needs for them */
    {
      const bare = await newContext({ userAgent: UA });
      const p = await bare.newPage();
      await p.route('**/*', (route) => (route.request().resourceType() === 'script' ? route.abort() : route.continue()));
      const rule = '.gb-note:target { display: block }';
      await p.goto(`${pageUrl}?signed=1#gb-signed`, { waitUntil: 'load' });
      const hiddenAtFirst = !(await p.locator('#gb-signed').isVisible()) && !(await p.locator('#gb-error').isVisible());
      await p.addStyleTag({ content: rule });
      const signedShows = (await p.locator('#gb-signed').isVisible()) && (await p.locator('#gb-signed').textContent()) === SIGNED && !(await p.locator('#gb-error').isVisible());
      await p.goto(`${pageUrl}?error=name#gb-error`, { waitUntil: 'load' });
      await p.addStyleTag({ content: rule });
      const errorShows = (await p.locator('#gb-error').isVisible()) && !(await p.locator('#gb-signed').isVisible());
      check(`no script: with the rule ${rule} the note the address points at shows, and only that one`, hiddenAtFirst && signedShows && errorShows && !(await p.locator('#dev-open .gb-trap').isVisible()), `hidden at first: ${hiddenAtFirst}, #gb-signed: ${signedShows}, #gb-error: ${errorShows}`);
      await bare.close();
    }

    /* ---- a visitor without JavaScript */
    {
      const plain = await newContext({ userAgent: UA, javaScriptEnabled: false, extraHTTPHeaders: { 'CF-Connecting-IP': ip4() } });
      const np = await plain.newPage();
      await np.goto(`${pageUrl}#gb-signed`, { waitUntil: 'load' });
      check(
        'no JavaScript: the trap stays hidden, the token field stays switched off, the two notes stay hidden',
        !(await np.locator('#dev-open .gb-trap').isVisible()) && (await np.locator('#dev-admin [data-gba="token"]').isDisabled()) && !(await np.locator('#gb-signed').isVisible()) && !(await np.locator('#gb-error').isVisible()),
      );
      const marker = `Signed without JavaScript. ${run} b5`;
      await np.getByLabel('Name', { exact: true }).fill('apitest plain');
      await np.getByLabel('Message', { exact: true }).fill(`${marker}\nwith a second line`);
      await Promise.all([np.waitForURL((u) => u.pathname === '/heaven/guestbook/'), np.locator('#dev-open button[type="submit"]').click()]);
      const landed = new URL(np.url());
      const stored = sql(`SELECT status, message FROM guestbook WHERE message LIKE ${q(`${marker}%`)}`)[0][0];
      check('no JavaScript: the form posts by itself and the browser lands on /heaven/guestbook/?signed=1', landed.search === '?signed=1' && landed.hash === '#gb-signed' && stored?.status === 'pending' && stored?.message === `${marker}\nwith a second line`, `${np.url()} ${JSON.stringify(stored)}`);
      if ((await np.locator('#gb-signed').count()) === 1) check('no JavaScript: the blog\'s own guest book page then shows the note "Your entry is waiting for approval."', (await np.locator('#gb-signed').isVisible()) && (await np.locator('#gb-signed').textContent()) === SIGNED);
      else skip('no JavaScript: the blog\'s own guest book page then shows the note', 'that page has no #gb-signed right now (no page there yet, or the guest book is closed)');
      await np.goto(pageUrl, { waitUntil: 'load' });
      await np.getByLabel('Name', { exact: true }).fill('   ');
      await np.getByLabel('Message', { exact: true }).fill(`A name made of spaces. ${run} b6`);
      await Promise.all([np.waitForURL((u) => u.pathname === '/heaven/guestbook/'), np.locator('#dev-open button[type="submit"]').click()]);
      const sentBack = new URL(np.url());
      check('no JavaScript: a refused form lands on /heaven/guestbook/?error=<code>, and nothing is stored', sentBack.search === '?error=name' && sentBack.hash === '#gb-error' && sql(`SELECT COUNT(*) AS n FROM guestbook WHERE message LIKE ${q(`%${run} b6%`)}`)[0][0].n === 0, np.url());
      await plain.close();
    }

    /* ---- the editing server, which has no API */
    if (editUrl) {
      const editing = await newContext({ userAgent: UA });
      const ep = await editing.newPage();
      const noise = [];
      ep.on('console', (m) => m.type() === 'error' && noise.push(`console: ${m.text()}`));
      ep.on('pageerror', (e) => noise.push(`pageerror: ${e.message}`));
      ep.on('requestfailed', (r) => noise.push(`failed: ${r.url()}`));
      ep.on('response', (r) => r.status() >= 400 && noise.push(`${r.status()}: ${r.url()}`));
      await ep.goto(new URL('/dev/guestbook/', editUrl).href, { waitUntil: 'load' });
      const says = await until(async () => (await ep.locator('#dev-open [data-gb="list-status"]').textContent()) === NOT_HERE);
      const count = await until(() => ep.evaluate(() => document.documentElement.dataset.counted));
      const off = await ep.locator('#dev-open form').evaluate((form) => [...form.querySelectorAll('input, textarea, button')].every((c) => c.disabled));
      check('editing server: the page says the guest book is not running here, the form is off, countVisit() gives null', !!says && off && count === 'null', `${count}`);
      await ep.locator('#dev-admin [data-gba="token"]').fill('a-token-typed-on-the-editing-server');
      await ep.locator('#dev-admin').getByRole('button', { name: 'Open' }).click();
      const deskSays = await until(async () => (await ep.locator('#dev-admin [data-gba="status"]').textContent()) === NOT_HERE);
      check('editing server: the admin view says the same and keeps no token', !!deskSays && (await ep.evaluate(() => sessionStorage.getItem('rp-gb-admin'))) === null);
      check('editing server: all of that happens quietly (no console error, no failed request, no exception)', noise.length === 0, noise.join(' | '));
      await editing.close();
    }
  } finally {
    await browser.close();
  }
}

/* ================================================================== run */
let stopping = false;
async function main() {
  try {
    const hello = await req('GET', '/api/visits/').catch((err) => ({ status: 0, text: err.message, json: null }));
    if (hello.status !== 200 || typeof hello.json?.count !== 'number') {
      check(`a server with the API answers at ${origin}`, false, brief(hello));
      return;
    }
    before = snapshot();
    await apiChecks();
    if (!flag('no-browser')) {
      let timer;
      const late = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('the browser checks did not finish within 5 minutes')), 300000);
      });
      try {
        await Promise.race([browserChecks(), late]);
      } finally {
        clearTimeout(timer);
      }
    }
  } catch (err) {
    check('the run finished without an unexpected error', false, err?.stack ?? String(err));
  } finally {
    try {
      restore();
    } catch (err) {
      check('clean-up: the database is as it was found', false, err?.message ?? String(err));
    }
  }
}
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    try {
      restore();
    } finally {
      process.exit(130);
    }
  });
}
await main();
console.log(`\n${passed + failed} checks: ${passed} pass, ${failed} fail${skipped ? `, and ${skipped} skipped` : ''}`);
process.exit(failed ? 1 : 0);
