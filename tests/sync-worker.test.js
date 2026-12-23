// Sync, part 2: the Worker (worker/src/index.js) against real SQLite — D1 is SQLite —
// with a stand-in Google. Covers sign-in (and every way a token can be wrong), sessions,
// the version check (including two saves at the same instant), validation and deleting.
// Attacks on it are in sync-security.test.js.
const { ok, done } = require('./harness');
const path = require('path');
const { makeD1 } = require('./d1-fixture');
const { makeGoogle, CLIENT_ID, ME } = require('./google-fixture');

(async () => {
  const google = await makeGoogle();
  google.install();
  const worker = (await import(path.join(__dirname, '..', 'worker', 'src', 'index.js'))).default;
  const env = { DB: makeD1(), GOOGLE_CLIENT_ID: CLIENT_ID, ALLOWED_EMAILS: ` ${ME.toUpperCase()} ` };
  const ORIGIN = 'https://nassim55.github.io';
  const call = async (method, p, { auth, body, origin = ORIGIN, e = env } = {}) => {
    const h = { Origin: origin };
    if (auth) h.Authorization = `Bearer ${auth}`;
    if (body !== undefined) h['Content-Type'] = 'application/json';
    const res = await worker.fetch(new Request(`https://il-mazzo-sync.il-mazzo.workers.dev${p}`, { method, headers: h, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) }), e);
    let data = null;
    try { data = await res.json(); } catch (err) { /* empty */ }
    return { status: res.status, data, headers: res.headers };
  };
  const signIn = async (claims, opts, extra = {}) => call('POST', '/v1/session', { body: { credential: await google.token(claims, opts), ...extra } });
  const raw = env.DB.raw;

  // ---- Browser access and config ----
  let r = await call('OPTIONS', '/v1/progress');
  ok(r.status === 204 && r.headers.get('Access-Control-Allow-Origin') === ORIGIN && /Authorization/.test(r.headers.get('Access-Control-Allow-Headers')), 'the GitHub Pages site may call the API');
  r = await call('OPTIONS', '/v1/progress', { origin: 'https://evil.example' });
  ok(!r.headers.get('Access-Control-Allow-Origin'), 'other websites may not');
  r = await call('GET', '/v1/config');
  ok(r.status === 200 && r.data.googleClientId === CLIENT_ID, "the app can ask which Google client to sign in with");

  // ---- Every way a sign-in can be wrong ----
  const LEGACY = 'lRdadfl9fkeJDf3Jz5LUlmAhwmSFphz6';
  const bad = {
    'signed by an impostor': [{}, { impostor: true }], 'unsigned (alg none)': [{}, { unsigned: true, alg: 'none' }],
    'an unknown signing key': [{}, { kid: 'kid-404' }], 'issued for another app': [{ aud: 'someone-else.apps.googleusercontent.com' }],
    'not from Google': [{ iss: 'https://evil.example' }], 'expired': [{ exp: Math.floor(Date.now() / 1000) - 600 }],
    'an unverified email': [{ email_verified: false }]
  };
  const refused = [];
  for (const [label, [claims, opts]] of Object.entries(bad)) { const x = await signIn(claims, opts); if (x.status !== 401) refused.push(`${label}: ${x.status}`); }
  ok(refused.length === 0, `tokens that are forged, unsigned, from an unknown key, for another app, not from Google, expired or unverified are all refused${refused.length ? ' — ' + refused.join('; ') : ''}`);
  ok((await call('POST', '/v1/session', { body: { credential: 'not.a.token' } })).status === 401 && (await call('POST', '/v1/session', { body: '{}' })).status === 401, 'malformed or missing tokens are refused');
  r = await signIn({ email: 'someone.else@example.com', sub: '200000000000000000002' });
  ok(r.status === 403 && r.data.error === 'not-allowed', "a genuine Google account that isn't on the allow-list is refused");
  ok((await signIn({}, {}, {})).status === 200 && (await call('POST', '/v1/session', { body: { credential: await google.token() }, e: { ...env, ALLOWED_EMAILS: '' } })).status === 403,
     'with no allow-list set, nobody can sign in');
  ok(raw.prepare('SELECT COUNT(*) AS n FROM sessions').get().n === 1, '(only the allowed sign-in made a session)');
  ok((await call('GET', '/v1/progress', { auth: LEGACY })).status === 401, 'the old built-in key no longer opens anything');

  // ---- Signing in ----
  r = await signIn();
  const T1 = r.data && r.data.token;
  ok(r.status === 200 && /^[A-Za-z0-9_-]{43}$/.test(T1) && r.data.email === ME && Math.round((r.data.expiresAt - Date.now()) / 86400000) === 90, 'your Google account gets a session, good for 90 days (renewed while in use)');
  ok(!JSON.stringify(raw.prepare('SELECT * FROM sessions').all()).includes(T1), 'only the session\'s hash is stored, never the token');
  r = await call('GET', '/v1/progress', { auth: T1 });
  ok(r.status === 200 && r.data.version === 0 && JSON.stringify(r.data.items) === '{}', 'a first sign-in opens an empty space for the account');
  ok((await call('GET', '/v1/progress')).status === 401 && (await call('GET', '/v1/progress', { auth: 'x'.repeat(43) })).status === 401, 'no session, or a made-up one: refused');

  // ---- Saving and fetching ----
  r = await call('PUT', '/v1/progress', { auth: T1, body: { baseVersion: 0, items: { 'sostantivi-stats-v1': { v: { casa: { seen: 4, wrong: 1 } }, e: 0 }, 'frasi-stats-v1': { v: null, e: 1 } } } });
  ok(r.status === 200 && r.data.version === 1, 'a save based on the current version is accepted');
  const T2 = (await signIn()).data.token;
  r = await call('GET', '/v1/progress', { auth: T2 });
  ok(r.data.items['sostantivi-stats-v1'].v.casa.seen === 4 && r.data.items['frasi-stats-v1'].v === null && r.data.items['frasi-stats-v1'].e === 1, 'signing in on another device opens the same progress');
  r = await call('PUT', '/v1/progress', { auth: T2, body: { baseVersion: 0, items: { 'sostantivi-stats-v1': { v: { casa: { seen: 99, wrong: 0 } }, e: 0 } } } });
  ok(r.status === 409 && r.data.version === 1, 'a save based on an out-of-date version is refused, and changes nothing');
  env.DB.hooks.beforeBatch = db => db.prepare('UPDATE spaces SET version = version + 1').run();
  r = await call('PUT', '/v1/progress', { auth: T2, body: { baseVersion: 1, items: { 'sostantivi-stats-v1': { v: { casa: { seen: 77, wrong: 0 } }, e: 0 } } } });
  ok(r.status === 409 && (await call('GET', '/v1/progress', { auth: T1 })).data.items['sostantivi-stats-v1'].v.casa.seen === 4, 'two saves at the same instant: the second writes nothing and is told to merge again');
  const statuses = [];
  for (const b of [{ baseVersion: 2, items: { 'Bad Key!': { v: {}, e: 0 } } }, { baseVersion: 2, items: { 'sostantivi-stats-v1': { v: [1], e: 0 } } }, { items: {} }, 'not json']) statuses.push((await call('PUT', '/v1/progress', { auth: T1, body: b })).status);
  ok(statuses.every(s => s === 400) && (await call('PUT', '/v1/progress', { auth: T1, body: { baseVersion: 2, items: { x: { v: { s: 'a'.repeat(1_600_000) }, e: 0 } } } })).status === 413, 'malformed and oversized saves are refused');

  // ---- Sessions end ----
  ok((await call('DELETE', '/v1/session', { auth: T2 })).status === 200 && (await call('GET', '/v1/progress', { auth: T2 })).status === 401 && (await call('GET', '/v1/progress', { auth: T1 })).status === 200,
     'signing a device out ends only that device\'s session');
  raw.prepare('UPDATE sessions SET expires_at = ?').run(Date.now() - 1000);
  ok((await call('GET', '/v1/progress', { auth: T1 })).status === 401, 'an expired session is refused');

  // ---- A second account, and deleting ----
  const env2 = { ...env, ALLOWED_EMAILS: `${ME},other@example.com` };
  const T3 = (await call('POST', '/v1/session', { body: { credential: await google.token({ email: 'other@example.com', sub: '300000000000000000003' }) }, e: env2 })).data.token;
  ok(JSON.stringify((await call('GET', '/v1/progress', { auth: T3, e: env2 })).data.items) === '{}', "another allowed account has its own space, and can't see yours");
  const T4 = (await signIn()).data.token;
  ok((await call('DELETE', '/v1/space', { auth: T4 })).status === 200 && (await call('GET', '/v1/progress', { auth: T4 })).status === 401
     && raw.prepare("SELECT COUNT(*) AS n FROM items WHERE value LIKE '%casa%'").get().n === 0, 'deleting an account\'s space removes its progress and signs it out everywhere');

  // ---- The old built-in key (its one-time move ended in Dec 2026: the key is in this public repository) ----
  const legacyId = require('crypto').createHash('sha256').update(LEGACY).digest('hex');
  raw.prepare('INSERT INTO spaces (id, version, created_at, updated_at) VALUES (?, 5, 1, 1)').run(legacyId);
  raw.prepare('INSERT INTO items (space_id, key, value, epoch, updated_at) VALUES (?, ?, ?, 0, 1)').run(legacyId, 'sostantivi-stats-v1', JSON.stringify({ sole: { seen: 5, wrong: 0 } }));
  const T5 = (await signIn({}, {}, { legacyKey: LEGACY })).data.token;
  r = await call('GET', '/v1/progress', { auth: T5 });
  ok(r.status === 200 && !r.data.items['sostantivi-stats-v1'] && raw.prepare('SELECT COUNT(*) AS n FROM items WHERE space_id = ?').get(legacyId).n === 1,
     'a sign-in that names the old built-in key still works (Bo Bai sends it), and neither reads nor deletes the copy it once opened');
  // ---- Sessions: 90 days, renewed while in use; sign out everywhere (Nov 2026) ----
{
  const DAY = 86400000;
  const s1 = (await signIn({})).data, s2 = (await signIn({})).data;
  ok(s1 && s1.token && Math.abs(s1.expiresAt - Date.now() - 90 * DAY) < 60000, 'a session lasts 90 days');
  const h1 = require('crypto').createHash('sha256').update(s1.token).digest('hex');
  raw.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?').run(Date.now() + 10 * DAY, h1);
  const used = await call('GET', '/v1/progress', { auth: s1.token });
  const renewed = raw.prepare('SELECT expires_at FROM sessions WHERE token_hash = ?').get(h1).expires_at;
  ok(used.status === 200 && Math.abs(renewed - Date.now() - 90 * DAY) < 60000, 'used with 10 days left, it runs another 90 days from today');
  const out = await call('DELETE', '/v1/sessions', { auth: s1.token });
  ok(out.status === 200 && (await call('GET', '/v1/progress', { auth: s1.token })).status === 401 && (await call('GET', '/v1/progress', { auth: s2.token })).status === 401,
     "sign out everywhere: every device's session for the account ends");
}
  // ---- Account types: dev and user (Dec 2026) ----
{
  const OTHER = 'other@example.com', both = { ...env, ALLOWED_EMAILS: `${ME},${OTHER}` }, devs = { ...both, DEV_EMAILS: ` ${ME.toUpperCase()} ` };
  const enter = async (claims, e) => (await call('POST', '/v1/session', { body: { credential: await google.token(claims) }, e })).data;
  const typeNow = async (auth, e) => (await call('GET', '/v1/progress', { auth, e })).data.accountType;
  const dev = await enter({}, devs), user = await enter({ email: OTHER, sub: '300000000000000000003' }, devs);
  ok(dev.accountType === 'dev' && await typeNow(dev.token, devs) === 'dev', 'an email in DEV_EMAILS is a dev account, at sign-in and at every sync');
  ok(user.accountType === 'user' && await typeNow(user.token, devs) === 'user', 'any other allowed account is a user account');
  ok(await typeNow(dev.token, both) === 'user' && await typeNow(dev.token, { ...both, DEV_EMAILS: 'none' }) === 'user', 'with DEV_EMAILS unset (or "none", as the deploy sends it), everyone is a user');
  ok(await typeNow(user.token, { ...both, DEV_EMAILS: `${ME}, ${OTHER}` }) === 'dev', 'a change to the list counts at once, with no new sign-in');
  ok((await call('POST', '/v1/session', { body: { credential: await google.token(), accountType: 'dev' }, e: both })).data.accountType === 'user', "an account can't name its own type");
  ok((await call('POST', '/v1/session', { body: { credential: await google.token({ email: OTHER, sub: '300000000000000000003' }) }, e: { ...env, DEV_EMAILS: OTHER } })).status === 403, 'being in DEV_EMAILS alone lets nobody in: the allow-list still decides that');
}
done();
})().catch(e => { console.error(e); process.exit(1); });
