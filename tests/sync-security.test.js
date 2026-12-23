// Attacks on the sync server (Dec 2026, the security review). Each of these worked, or was worth trying, before
// the Worker was hardened: a session that outlives its welcome, bodies without end, the speech key run up, stores
// with names of their own, JSON nested without end, plain http, tokens from the future.
const { ok, done } = require('./harness');
const path = require('path'), crypto = require('crypto');
const { makeD1 } = require('./d1-fixture');
const { makeGoogle, CLIENT_ID, ME } = require('./google-fixture');

(async () => {
  const google = await makeGoogle();
  google.install();
  const worker = (await import(path.join(__dirname, '..', 'worker', 'src', 'index.js'))).default;
  const env = { DB: makeD1(), GOOGLE_CLIENT_ID: CLIENT_ID, ALLOWED_EMAILS: ME, GOOGLE_TTS_KEY: 'a-key' }, raw = env.DB.raw;
  const API = 'https://il-mazzo-sync.il-mazzo.workers.dev', DAY = 86400000, S = Math.floor(Date.now() / 1000);
  const hash = t => crypto.createHash('sha256').update(t).digest('hex');
  const call = async (method, p, { auth, body, e = env, base = API, more = {} } = {}) => {
    const res = await worker.fetch(new Request(base + p, { method, headers: { Origin: 'https://nassim55.github.io', ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
      body: body === undefined ? undefined : typeof body === 'string' || body instanceof ReadableStream ? body : JSON.stringify(body), ...more }), e);
    let data = null; try { data = await res.clone().json(); } catch (err) { /* sound, or empty */ }
    return { status: res.status, data, headers: res.headers };
  };
  const signIn = async (claims = {}, e = env) => (await call('POST', '/v1/session', { body: { credential: await google.token(claims) }, e }));
  const enter = async (claims, e) => (await signIn(claims, e)).data.token;
  let r;

  // ---- A session ends when it should ----
  const T = await enter();
  const off = { ...env, ALLOWED_EMAILS: 'someone.else@example.com' };
  ok((await call('GET', '/v1/progress', { auth: T, e: off })).status === 401 && (await call('POST', '/v1/speech', { auth: T, e: off, body: { lang: 'it', text: 'ciao', rate: 1 } })).status === 401,
     'an email taken off the allow-list: its open sessions stop at once, progress and speech alike');
  ok((await call('GET', '/v1/progress', { auth: T })).status === 401, '…for good: that session is deleted, not just refused');
  const old = await enter(), when = raw.prepare('UPDATE sessions SET created_at = ?, expires_at = ? WHERE token_hash = ?');
  when.run(Date.now() - 300 * DAY, Date.now() + DAY, hash(old));
  const still = (await call('GET', '/v1/progress', { auth: old })).status, left = (raw.prepare('SELECT expires_at FROM sessions WHERE token_hash = ?').get(hash(old)).expires_at - Date.now()) / DAY;
  ok(still === 200 && Math.round(left) === 65, `a session in use is renewed, but never past a year from its sign-in (300 days in, ${Math.round(left)} are left, not 90)`);
  const aged = await enter();
  raw.prepare('UPDATE sessions SET created_at = ? WHERE token_hash = ?').run(Date.now() - 366 * DAY, hash(aged));
  ok((await call('GET', '/v1/progress', { auth: aged })).status === 401, '…and a year after it, it ends');
  const many = [];
  for (let i = 0; i < 25; i++) many.push(await enter());
  ok(raw.prepare('SELECT COUNT(*) AS n FROM sessions').get().n === 20 && (await call('GET', '/v1/progress', { auth: many[24] })).status === 200 && (await call('GET', '/v1/progress', { auth: many[0] })).status === 401,
     'an account holds 20 sessions at most: the newest works, the oldest gave way');
  // sessions from before Nov 20 were given a year, more than any made since
  const year = () => { raw.prepare('DELETE FROM sessions').run(); for (let i = 0; i < 25; i++) raw.prepare('INSERT INTO sessions SELECT ?, id, ?, ?, ? FROM spaces').run(hash(`old ${i}`), ME, Date.now() - 40 * DAY, Date.now() + 325 * DAY); };
  year();
  ok((await call('GET', '/v1/progress', { auth: await enter() })).status === 200, 'an account full of longer sessions: a new sign-in still works, never the one to give way');
  year();
  raw.exec(/UPDATE sessions[^;]+;/.exec(require('fs').readFileSync(path.join(__dirname, '..', 'worker', 'migrations', '0004_speech_use_and_sessions.sql'), 'utf8'))[0]);
  const two = [await enter(), await enter()];
  ok((await Promise.all(two.map(t => call('GET', '/v1/progress', { auth: t })))).every(x => x.status === 200), '…and with those cut to 90 days (migration 0004), two devices stay signed in together');
  const auth = two[1];

  // ---- Tokens ----
  const statuses = [];
  for (const c of [{ iat: S + 3600 }, { iat: 'now' }, { nbf: S + 3600 }]) statuses.push((await signIn(c)).status);
  ok(statuses.every(s => s === 401), `a Google token from the future, or with no time of its own, is refused (${statuses.join(' ')})`);
  ok((await signIn({ iat: S + 60 })).status === 200, '…a clock a minute out is not');

  // ---- Bodies ----
  const endless = kb => { let sent = 0; const s = new ReadableStream({ pull(c) { if (sent >= kb) { c.close(); return; } sent++; c.enqueue(new Uint8Array(1024).fill(120)); } }); return { s, sent: () => sent }; };
  const big = endless(20000);
  r = await call('POST', '/v1/session', { body: big.s, more: { duplex: 'half' } });
  ok(r.status === 413 && big.sent() < 64, `20 MB sent to the sign-in with no length declared: refused after ${big.sent()} KB, the rest never read`);
  const bigSave = endless(20000);
  r = await call('PUT', '/v1/progress', { auth, body: bigSave.s, more: { duplex: 'half' } });
  ok(r.status === 413 && bigSave.sent() < 1600, `…and to a save: after ${bigSave.sent()} KB`);
  r = await call('PUT', '/v1/progress', { auth, body: { baseVersion: 0, items: { 'sostantivi-stats-v1': { v: { 'perché 🇮🇹': { seen: 1, wrong: 0 } }, e: 0 } } } });
  ok(r.status === 200 && (await call('GET', '/v1/progress', { auth })).data.items['sostantivi-stats-v1'].v['perché 🇮🇹'].seen === 1, 'an ordinary save, accents and all, goes through as before');

  // ---- What a save may hold ----
  const bad = {
    'a store called __proto__': '{"baseVersion":1,"items":{"__proto__":{"v":{},"e":0}}}', 'constructor': { baseVersion: 1, items: { constructor: { v: {}, e: 0 } } },
    'JSON 100,000 deep': `{"baseVersion":1,"items":{"sostantivi-stats-v1":{"v":{"a":${'['.repeat(1e5)}${']'.repeat(1e5)}},"e":0}}}`,
    'an epoch no device could reach': { baseVersion: 1, items: { 'sostantivi-stats-v1': { v: {}, e: Number.MAX_SAFE_INTEGER } } }, 'a negative version': { baseVersion: -1, items: {} }
  };
  const let_in = [];
  for (const [what, body] of Object.entries(bad)) { const x = (await call('PUT', '/v1/progress', { auth, body })).status; if (x !== 400) let_in.push(`${what}: ${x}`); }
  ok(!let_in.length, `refused: ${let_in.length ? let_in.join('; ') : Object.keys(bad).join(', ')}`);
  const junk = n => Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`junk-${n}-${i}`, { v: {}, e: 0 }]));
  let version = 1, last;
  for (let n = 0; n < 8 && (last = await call('PUT', '/v1/progress', { auth, body: { baseVersion: version, items: junk(n) } })).status === 200; n++) version++;
  ok(last.status === 413 && raw.prepare('SELECT COUNT(*) AS n FROM items').get().n <= 1000, 'an account can’t be filled with made-up stores: 1,000 at most');
  ok((await call('PUT', '/v1/progress', { auth, body: { baseVersion: version, items: { 'sostantivi-stats-v1': { v: { casa: { seen: 2, wrong: 0 } }, e: 0 } } } })).status === 200, '…and full, the ones it has still save');
  version++;
  for (let n = 0; n < 12; n++) { last = await call('PUT', '/v1/progress', { auth, body: { baseVersion: version, items: { [`junk-0-${n}`]: { v: { s: 'x'.repeat(1_400_000) }, e: 0 } } } }); if (last.status !== 200) break; version++; }
  ok(last.status === 413, 'nor past 12 million characters');

  // ---- The speech key ----
  let asked = 0, down = false;
  const real = globalThis.fetch;
  globalThis.fetch = async (url, opts) => { if (!String(url).includes('texttospeech')) return real(url, opts); if (down) return new Response('', { status: 500 }); asked += JSON.parse(opts.body).input.text.length; return new Response(JSON.stringify({ audioContent: 'SUQz' }), { status: 200 }); };
  const say = (text, lang = 'it') => call('POST', '/v1/speech', { auth, body: { lang, text, rate: 1 } });
  const line = i => `${i} `.padEnd(400, 'a');
  down = true;
  for (let i = 0; i < 160; i++) await say(line(`f${i}`));
  ok(raw.prepare('SELECT COALESCE(SUM(chars), 0) AS n FROM speech_use').get().n === 0, "lines Google couldn't make don't count towards the day");
  down = false;
  const all = await Promise.all(Array.from({ length: 200 }, (_, i) => say(line(i))));
  ok(asked === 60000 && all.filter(x => x.status === 200).length === 150 && all.filter(x => x.status === 503).length === 50, `200 long lines at once: ${asked} characters bought, a day's worth, then no more (the app uses the phone's voice)`);
  ok((await say(line(3))).status === 200 && asked === 60000, '…and a line made before still plays, bought once');
  raw.prepare('UPDATE speech_use SET day = day - 1').run();
  ok((await say('domani')).status === 200, 'the next day starts afresh');
  const odd = await Promise.all(['constructor', '__proto__', 'toString', ['it'], null].map(l => call('POST', '/v1/speech', { auth, body: { lang: l, text: 'ciao', rate: 1 } })));
  ok(odd.every(x => x.status === 400), 'a language called constructor is a bad request, not a crash');
  globalThis.fetch = real;

  // ---- On the wire ----
  ok((await call('GET', '/v1/progress', { auth, base: API.replace('https', 'http') })).status === 403 && (await call('GET', '/v1/config', { base: 'http://localhost:8787' })).status === 200, 'plain http is refused, except on your own machine');
  const answers = [await call('GET', '/v1/config'), await call('GET', '/v1/progress'), await call('GET', '/nowhere'), await call('OPTIONS', '/v1/progress'), await call('POST', '/v1/speech', { auth, body: { lang: 'it', text: 'domani', rate: 1 } })];
  ok(answers.every(x => x.headers.get('X-Content-Type-Options') === 'nosniff' && /max-age=31536000/.test(x.headers.get('Strict-Transport-Security')) && /default-src 'none'/.test(x.headers.get('Content-Security-Policy'))),
     'every answer, refusals and sound included, carries the safety headers');
  ok(answers.map(x => x.status).join() === '200,401,404,204,200', '(and they are the answers expected)');
  await call('DELETE', '/v1/space', { auth });
  ok(['items', 'sessions', 'speech_use', 'spaces'].every(t => raw.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n === 0), 'deleting an account leaves nothing of it');
done();
})().catch(e => { console.error(e); process.exit(1); });
