// Il Mazzo sync API — a Cloudflare Worker with a D1 database.
//
// The app does all the merging (see "Sync, part 1" in app.js); this server keeps
// the latest agreed copy of each progress store and a version number for the whole
// set. A save names the version it was based on, and is refused (409) if another
// device saved in between — that device then fetches, merges again and retries, so
// two devices saving at once can never overwrite each other's practice.
//
// Sign-in: the app gets a Google ID token ("Sign in with Google") and exchanges it
// here for a long-lived session. The token's RS256 signature is checked against
// Google's public keys; it must come from Google, be issued for this app
// (GOOGLE_CLIENT_ID), be unexpired, and carry a verified email on the allow-list
// (ALLOWED_EMAILS, a Worker secret — with none set, nobody can sign in). Sessions are
// random 32-byte tokens, sent as "Authorization: Bearer <token>"; only their SHA-256
// hash is stored. Each Google account has its own space. The allow-list is asked again on
// every request (Dec 2026), so taking an email off it ends that account's sessions at once;
// a session lasts a year at most, however much it's used, and an account has 20 at most.
//
// Account types (Dec 2026): 'dev' for an email in DEV_EMAILS (a Worker secret, like the
// allow-list), 'user' for everyone else. Worked out from the session's verified email on
// every request, never stored, so a change to the list counts at once. The app is told
// the type to decide what to show; anything that must really be kept from someone is
// refused here, by the session's accountType.
//
//   GET    /v1/config     → { googleClientId }
//   POST   /v1/session    ← { credential } → { token, email, accountType, expiresAt }
//   DELETE /v1/session    → sign this device out
//   GET    /v1/progress   → { version, accountType, items: { key: { v, e } } }
//   PUT    /v1/progress   ← { baseVersion, items: { key: { v, e } } } → { version }
//   DELETE /v1/sessions   → sign out everywhere: every device's session for this account
//   DELETE /v1/space      → delete everything stored for this account
//   POST   /v1/speech     ← { lang: 'it' | 'en', text, rate } → the line spoken, as MP3
//
// Speech (Dec 2026): A spasso plays real recordings, which phones keep playing with the
// screen locked (the browser's own voice stops). Each line is made once by Google Cloud
// Text-to-Speech with the GOOGLE_TTS_KEY secret (an API key for that service alone; with
// none set, 503 and the app uses the phone's voice) and kept in the speech table. The
// voices are TTS_VOICE_IT / TTS_VOICE_EN; one Google doesn't know falls back to its default.
// New lines cost money, so an account may have SPEECH_DAY characters of them made a day
// (Dec 2026); past that, 503 as with no key, and the app turns to the phone's voice.
//
// Limits (Dec 2026, the security review): https only; a body is read no further than its route
// allows; a save's JSON may only nest so deep; an account keeps MAX_KEPT stores and MAX_SPACE
// characters at most. tests/sync-security.test.js attacks each of these.

const ALLOWED_ORIGINS = ['https://nassim55.github.io'];
const LOCAL_HOST = /^(localhost|127\.0\.0\.1)$/;   // wrangler dev
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{24,128}$/;
const STORE_RE = /^[a-z0-9][a-z0-9:_-]{0,79}$/;   // so never __proto__
const MAX_BODY = 1_500_000;   // bytes; all of a heavy user's progress is far smaller
const MAX_SMALL_BODY = 16_384;   // bytes: a sign-in (a Google token is about 1 KB) or a line to speak
const MAX_STORES = 200;   // in one save
const MAX_KEPT = 1000;   // stores an account may have in all: Il Mazzo has about 170, and Bo Bai keeps its own here too
const MAX_SPACE = 12_000_000;   // characters of progress in all
const MAX_DEPTH = 40;   // how deep a store's JSON may nest (the deepest, the stories written back, is under 10)
const MAX_EPOCH = 1e9;   // resets of one store: a wild number would win every merge for good
const SESSION_DAYS = 90;   // and renewed while in use (Nov 2026): a device you stop using lets itself go
const SESSION_MAX_DAYS = 365;   // but no longer than this from the sign-in, so a stolen one can't be kept alive for ever
const MAX_SESSIONS = 20;   // devices signed in at once: the one closest to lapsing gives way
const DAY = 86400000;
const CLOCK_SKEW = 300;   // seconds a token's own times may be ahead of ours
const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
const TTS_URL = 'https://texttospeech.googleapis.com/v1/text:synthesize';
const TTS_VOICES = { it: ['it-IT', 'it-IT-Neural2-A'], en: ['en-GB', 'en-GB-Neural2-B'] };   // [language, default voice]
const TTS_MAX_TEXT = 400;   // characters: a card's line is far shorter
const SPEECH_DAY = 60_000;   // characters of new lines an account may have made in a day: over three hours' worth at Google's 20 lines a minute
const TTS_RATE = 24000;   // Hz, every line alike, so the app can join them into one track

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  if (!ALLOWED_ORIGINS.includes(origin) && !LOCAL_ORIGIN.test(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
}
// On every answer: https from now on, no guessing at types, and nothing here is a page or part of one
const SAFE_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Referrer-Policy': 'no-referrer'
};
const json = (request, status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SAFE_HEADERS, ...corsHeaders(request) }
});

const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async text => hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
const b64urlBytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
const b64urlJSON = s => JSON.parse(new TextDecoder().decode(b64urlBytes(s)));
function newToken() {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Google's signing keys, cached for as long as Google says they're good (max a day)
let jwksCache = { keys: null, until: 0 };
async function googleKeys() {
  if (jwksCache.keys && Date.now() < jwksCache.until) return jwksCache.keys;
  const res = await fetch(GOOGLE_JWKS_URL);
  if (!res.ok) throw new Error(`google keys ${res.status}`);
  const body = await res.json();
  const age = /max-age=(\d+)/.exec(res.headers.get('Cache-Control') || '');
  jwksCache = { keys: Array.isArray(body.keys) ? body.keys : [], until: Date.now() + Math.min(age ? +age[1] : 3600, 86400) * 1000 };
  return jwksCache.keys;
}
// The claims of a genuine, current Google ID token issued for this app — or null
async function verifyGoogleCredential(credential, env) {
  if (typeof credential !== 'string' || credential.length > 4096 || !env.GOOGLE_CLIENT_ID) return null;
  const parts = credential.split('.');
  if (parts.length !== 3) return null;
  let header, claims;
  try { header = b64urlJSON(parts[0]); claims = b64urlJSON(parts[1]); } catch (e) { return null; }
  if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string') return null;
  const jwk = (await googleKeys()).find(k => k && k.kid === header.kid && k.kty === 'RSA');
  if (!jwk) return null;
  let valid = false;
  try {
    const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlBytes(parts[2]), enc.encode(`${parts[0]}.${parts[1]}`));
  } catch (e) { return null; }
  if (!valid || !claims || typeof claims !== 'object') return null;
  const now = Math.floor(Date.now() / 1000);
  if (!GOOGLE_ISSUERS.has(claims.iss) || claims.aud !== env.GOOGLE_CLIENT_ID) return null;
  if (typeof claims.exp !== 'number' || claims.exp < now - 30) return null;
  if (typeof claims.iat !== 'number' || claims.iat > now + CLOCK_SKEW || (claims.nbf !== undefined && !(claims.nbf <= now + CLOCK_SKEW))) return null;   // from the future
  if (typeof claims.sub !== 'string' || !claims.sub || typeof claims.email !== 'string') return null;
  if (claims.email_verified !== true && claims.email_verified !== 'true') return null;
  return claims;
}
const listsEmail = (list, email) => String(list || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
const accountTypeOf = (env, email) => listsEmail(env.DEV_EMAILS, email) ? 'dev' : 'user';

// The body as JSON, read no further than `max` bytes: Content-Length may be missing or untrue,
// so the bytes are counted as they come and the rest is never read into memory
async function readBody(request, max) {
  if (+(request.headers.get('Content-Length') || 0) > max) return { tooLarge: true };
  if (!request.body) return { body: null };
  const reader = request.body.getReader(), decoder = new TextDecoder();
  let size = 0, text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { try { await reader.cancel(); } catch (e) { /* closed already */ } return { tooLarge: true }; }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  try { return { body: JSON.parse(text) }; } catch (e) { return { body: null }; }
}
async function session(request, env) {
  const m = /^Bearer (.+)$/.exec(request.headers.get('Authorization') || '');
  if (!m || !TOKEN_RE.test(m[1])) return null;
  const hash = await sha256(m[1]);
  const row = await env.DB.prepare('SELECT space_id, email, created_at, expires_at FROM sessions WHERE token_hash = ?').bind(hash).first();
  const now = Date.now();
  if (!row || row.expires_at < now) return null;
  const last = row.created_at + SESSION_MAX_DAYS * DAY;
  if (last < now || !listsEmail(env.ALLOWED_EMAILS, row.email)) {   // a year old, or its email is off the allow-list since
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(hash).run();
    return null;
  }
  const renewed = Math.min(now + SESSION_DAYS * DAY, last);
  if (renewed - row.expires_at > DAY) {   // in use: another SESSION_DAYS from today — at most one write a day
    await env.DB.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?').bind(renewed, hash).run();
  }
  return { spaceId: row.space_id, hash, accountType: accountTypeOf(env, row.email) };
}

// Whether a value nests deeper than `max`, without recursing into it (it may be 200,000 deep)
function deeperThan(value, max) {
  let level = [value];
  for (let depth = 0; level.length; depth++) {
    if (depth > max) return true;
    const next = [];
    for (const v of level) if (v && typeof v === 'object') for (const x of Object.values(v)) if (x && typeof x === 'object') next.push(x);
    level = next;
  }
  return false;
}
// A save's items: known-shaped keys, JSON values (or null), whole-number epochs
function validItems(items) {
  if (!items || typeof items !== 'object' || Array.isArray(items)) return null;
  const entries = Object.entries(items);
  if (entries.length > MAX_STORES) return null;
  const out = [];
  for (const [key, item] of entries) {
    if (!STORE_RE.test(key) || key === 'constructor' || !item || typeof item !== 'object') return null;
    const e = item.e === undefined ? 0 : item.e;
    if (!Number.isInteger(e) || e < 0 || e > MAX_EPOCH) return null;
    if (item.v !== null && (typeof item.v !== 'object' || Array.isArray(item.v) || deeperThan(item.v, MAX_DEPTH))) return null;
    out.push([key, item.v === null ? null : JSON.stringify(item.v), e]);
  }
  return out;
}

async function signIn(request, env) {
  const { body, tooLarge } = await readBody(request, MAX_SMALL_BODY);
  if (tooLarge) return json(request, 413, { error: 'too-large' });
  const claims = await verifyGoogleCredential(body && body.credential, env);
  if (!claims) return json(request, 401, { error: 'bad-credential' });
  if (!listsEmail(env.ALLOWED_EMAILS, claims.email)) return json(request, 403, { error: 'not-allowed' });
  const db = env.DB, now = Date.now(), token = newToken(), expiresAt = now + SESSION_DAYS * DAY;
  const spaceId = await sha256(`google:${claims.sub}`), hash = await sha256(token);
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    db.prepare('DELETE FROM speech_use WHERE day < ?').bind(Math.floor(now / DAY) - 7),
    db.prepare('INSERT OR IGNORE INTO spaces (id, version, created_at, updated_at) VALUES (?, 0, ?, ?)').bind(spaceId, now, now),
    db.prepare('INSERT INTO sessions (token_hash, space_id, email, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').bind(hash, spaceId, claims.email, now, expiresAt),
    db.prepare('DELETE FROM sessions WHERE space_id = ? AND token_hash <> ? AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE space_id = ? AND token_hash <> ? ORDER BY expires_at DESC, created_at DESC, rowid DESC LIMIT ?)').bind(spaceId, hash, spaceId, hash, MAX_SESSIONS - 1)   // never the one just made
  ]);
  return json(request, 200, { token, email: claims.email, accountType: accountTypeOf(env, claims.email), expiresAt });
}

// One spoken line: from the table if it was made before, else from Google (then kept)
const b64Bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function speech(request, env, spaceId) {
  const { body, tooLarge } = await readBody(request, MAX_SMALL_BODY);
  if (tooLarge) return json(request, 413, { error: 'too-large' });
  const lang = body && body.lang, text = body && typeof body.text === 'string' ? body.text.trim() : '';
  const rate = body && Math.round(+body.rate * 100) / 100;
  if (typeof lang !== 'string' || !Object.hasOwn(TTS_VOICES, lang) || !text || text.length > TTS_MAX_TEXT || !(rate >= 0.5 && rate <= 2)) return json(request, 400, { error: 'bad-request' });
  if (!env.GOOGLE_TTS_KEY) return json(request, 503, { error: 'no-speech' });
  const [languageCode, fallback] = TTS_VOICES[lang];
  const name = (lang === 'it' ? env.TTS_VOICE_IT : env.TTS_VOICE_EN) || fallback;
  const id = await sha256(`${name}|${rate}|${text}`);
  let audio = (await env.DB.prepare('SELECT audio FROM speech WHERE id = ?').bind(id).first() || {}).audio;
  if (!audio) {
    // The day's allowance, counted before Google is asked (so requests at once can't slip past) and given back if it says nothing
    const day = Math.floor(Date.now() / DAY);
    const count = n => env.DB.prepare('INSERT INTO speech_use (space_id, day, chars) VALUES (?, ?, ?) ON CONFLICT (space_id, day) DO UPDATE SET chars = chars + excluded.chars RETURNING chars').bind(spaceId, day, n).first();
    const refuse = async (status, error, more) => { await count(-text.length); return json(request, status, { error, ...more }); };
    if ((await count(text.length)).chars > SPEECH_DAY) return refuse(503, 'speech-limit');   // the app uses the phone's voice
    const ask = voice => fetch(TTS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': env.GOOGLE_TTS_KEY },
      body: JSON.stringify({ input: { text }, voice, audioConfig: { audioEncoding: 'MP3', sampleRateHertz: TTS_RATE, speakingRate: rate } })
    });
    let res = await ask({ languageCode, name });
    if (res.status === 400) res = await ask({ languageCode });   // a voice Google doesn't know: its default for the language
    if (res.status === 429) return refuse(429, 'speech-busy');   // over the per-minute quota: the app waits and asks again
    if (!res.ok) return refuse(502, 'speech-failed', { status: res.status });
    audio = (await res.json()).audioContent;
    if (typeof audio !== 'string' || !audio) return refuse(502, 'speech-failed');
    await env.DB.prepare('INSERT OR IGNORE INTO speech (id, audio, created_at) VALUES (?, ?, ?)').bind(id, audio, Date.now()).run();
  }
  return new Response(b64Bytes(audio), {
    status: 200, headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=31536000, immutable', ...SAFE_HEADERS, ...corsHeaders(request) }
  });
}

async function handle(request, env) {
  const url = new URL(request.url);
  if (url.protocol !== 'https:' && !LOCAL_HOST.test(url.hostname)) return json(request, 403, { error: 'https-only' });   // workers.dev answers plain http too
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...SAFE_HEADERS, ...corsHeaders(request) } });
  const route = `${request.method} ${url.pathname}`;
  if (route === 'GET /v1/config') return json(request, 200, { googleClientId: env.GOOGLE_CLIENT_ID || null });
  if (route === 'POST /v1/session') return signIn(request, env);
  if (!['DELETE /v1/session', 'DELETE /v1/sessions', 'GET /v1/progress', 'PUT /v1/progress', 'DELETE /v1/space', 'POST /v1/speech'].includes(route)) {
    return json(request, 404, { error: 'not-found' });
  }
  const s = await session(request, env);
  if (!s) return json(request, 401, { error: 'signed-out' });
  if (route === 'POST /v1/speech') return speech(request, env, s.spaceId);
  const db = env.DB, id = s.spaceId, now = Date.now();

  if (route === 'DELETE /v1/session') {
    await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(s.hash).run();
    return json(request, 200, { signedOut: true });
  }
  if (route === 'DELETE /v1/sessions') {   // sign out everywhere: every device's session for this account
    await db.prepare('DELETE FROM sessions WHERE space_id = ?').bind(id).run();
    return json(request, 200, { signedOut: 'everywhere' });
  }
  const space = await db.prepare('SELECT version FROM spaces WHERE id = ?').bind(id).first();
  if (!space) return json(request, 404, { error: 'no-space' });

  if (route === 'GET /v1/progress') {
    const { results } = await db.prepare('SELECT key, value, epoch FROM items WHERE space_id = ?').bind(id).all();
    const items = {};
    for (const r of results) items[r.key] = { v: r.value === null ? null : JSON.parse(r.value), e: r.epoch };
    return json(request, 200, { version: space.version, accountType: s.accountType, items });
  }

  if (route === 'DELETE /v1/space') {
    await db.batch([
      db.prepare('DELETE FROM items WHERE space_id = ?').bind(id),
      db.prepare('DELETE FROM sessions WHERE space_id = ?').bind(id),
      db.prepare('DELETE FROM speech_use WHERE space_id = ?').bind(id),
      db.prepare('DELETE FROM spaces WHERE id = ?').bind(id)
    ]);
    return json(request, 200, { deleted: true });
  }

  // PUT /v1/progress
  const { body, tooLarge } = await readBody(request, MAX_BODY);
  if (tooLarge) return json(request, 413, { error: 'too-large' });
  const base = body && body.baseVersion;
  const items = body && validItems(body.items);
  if (!Number.isInteger(base) || base < 0 || !items) return json(request, 400, { error: 'bad-request' });
  if (base !== space.version) return json(request, 409, { error: 'conflict', version: space.version });
  // What the account would then hold in all
  const kept = new Map((await db.prepare('SELECT key, LENGTH(value) AS n FROM items WHERE space_id = ?').bind(id).all()).results.map(x => [x.key, x.n || 0]));
  for (const [key, value] of items) kept.set(key, value === null ? 0 : value.length);
  if (kept.size > MAX_KEPT || [...kept.values()].reduce((a, n) => a + n, 0) > MAX_SPACE) return json(request, 413, { error: 'too-large' });
  // Every write is conditional on the version still being `base`, and the version bump
  // comes last: if another save got in first, none of this batch changes anything
  const guard = 'EXISTS (SELECT 1 FROM spaces WHERE id = ? AND version = ?)';
  const statements = items.map(([key, value, epoch]) => db.prepare(
    `INSERT INTO items (space_id, key, value, epoch, updated_at) SELECT ?, ?, ?, ?, ? WHERE ${guard}
     ON CONFLICT (space_id, key) DO UPDATE SET value = excluded.value, epoch = excluded.epoch, updated_at = excluded.updated_at`
  ).bind(id, key, value, epoch, now, id, base));
  statements.push(db.prepare('UPDATE spaces SET version = version + 1, updated_at = ? WHERE id = ? AND version = ?').bind(now, id, base));
  const results = await db.batch(statements);
  if (results[results.length - 1].meta.changes !== 1) {
    const current = await db.prepare('SELECT version FROM spaces WHERE id = ?').bind(id).first();
    return json(request, 409, { error: 'conflict', version: current ? current.version : null });
  }
  return json(request, 200, { version: base + 1 });
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (e) { return json(request, 500, { error: 'server-error' }); }
  }
};
