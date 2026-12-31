// Sync, part 3: the app signed in with Google, recording automatically. Devices talk
// to the real Worker (and real SQLite) through a network that can be cut, raced or
// interrupted; a stand-in Google signs the ID tokens the Worker checks.
const { boot, ok, done } = require('./harness');
const path = require('path');
const crypto = require('crypto');
const { makeD1 } = require('./d1-fixture');
const { makeGoogle, CLIENT_ID, ME } = require('./google-fixture');

(async () => {
  const google = await makeGoogle();
  google.install();
  const worker = (await import(path.join(__dirname, '..', 'worker', 'src', 'index.js'))).default;
  const env = { DB: makeD1(), GOOGLE_CLIENT_ID: CLIENT_ID, ALLOWED_EMAILS: ME };
  const raw = env.DB.raw;
  const net = { online: true, paths: [], statuses: [], beforePut: null };
  const device = storage => boot(storage, w => {
    w.confirm = () => true; w.alert = () => {};
    w.google = { accounts: { id: {   // stands in for Google's sign-in button
      initialize(cfg) { w.__gis = cfg; },
      renderButton(el) { el.innerHTML = '<button type="button" id="gis-button">Sign in with Google</button>'; },
      prompt() {}
    } } };
    w.fetch = async (url, opts = {}) => {
      if (!net.online) throw new TypeError('Failed to fetch');
      if (opts.method === 'PUT' && net.beforePut) { const f = net.beforePut; net.beforePut = null; await f(); }
      net.paths.push(`${opts.method || 'GET'} ${new URL(url).pathname}`);
      const res = await worker.fetch(new Request(url, { method: opts.method || 'GET', headers: { ...(opts.headers || {}), Origin: 'https://nassim55.github.io' }, body: opts.body }), env);
      net.statuses.push(res.status);
      return res;
    };
  });
  const settle = async dev => {   // let the sync start, then wait until it's been idle for four looks in a row (robust on a busy CPU, with suites running side by side)
    for (let i = 0; i < 8; i++) await new Promise(r => setTimeout(r, 5));
    for (let i = 0, idle = 0; i < 400 && idle < 4; i++) { await new Promise(r => setTimeout(r, 5)); idle = dev.ev('syncState.busy') ? 0 : idle + 1; }
    dev.ev('clearTimeout(syncState.timer)');
  };
  const signIn = async (dev, claims = {}, opts = {}) => { const r = await dev.ev(`__gis.callback({ credential: ${JSON.stringify(await google.token(claims, opts))} })`); await settle(dev); return r; };
  const practise = (dev, word, seen, wrong = 0) => dev.ev(`(() => { const o = readStats('nouns', 'en-it'); const s = o[${JSON.stringify(word)}] || { seen: 0, wrong: 0 };
    localStorage.setItem('sostantivi-stats-v1', JSON.stringify({ ...o, [${JSON.stringify(word)}]: { seen: s.seen + ${seen}, wrong: s.wrong + ${wrong} } })); syncDirty = true; })()`);
  const seen = (dev, word) => (dev.ev("readStats('nouns', 'en-it')")[word] || {}).seen || 0;
  const serverSeen = word => { const r = raw.prepare("SELECT value FROM items WHERE key = 'sostantivi-stats-v1'").get(); return r ? (JSON.parse(r.value)[word] || {}).seen || 0 : 0; };
  const gate = dev => dev.d.getElementById('signin-gate');
  const gateMsg = dev => (dev.d.getElementById('signin-msg') || {}).textContent || '';
  const visibleText = dev => { const c = dev.d.body.cloneNode(true); c.querySelectorAll('script, style').forEach(e => e.remove()); return c.textContent; };
  const invisible = dev => !dev.d.querySelector('[id*="sync"], [class*="sync"]') && !/\b(sync|synced|syncing|offline)\b/i.test(visibleText(dev));

  // ---- First visit on a device: the sign-in screen ----
  const A = device({ 'sostantivi-stats-v1': JSON.stringify({ casa: { seen: 4, wrong: 1 } }), 'flipcards-subject': 'nouns' });
  await settle(A);
  ok(A.errors.length === 0 && A.warns.length === 0, 'loads cleanly');
  ok(gate(A) && A.d.getElementById('gis-button') && A.ev('__gis.client_id') === CLIENT_ID, 'a device that has never signed in shows the sign-in screen, with Google\'s button for this app');
  ok(net.paths.length === 1 && net.paths[0] === 'GET /v1/config' && invisible(A), 'until then, no progress is sent anywhere, and nothing mentions syncing');

  // ---- Who gets in ----
  const S = device({ 'flipcards-subject': 'nouns' });
  await settle(S);
  ok(await signIn(S, { email: 'stranger@example.com', sub: '900000000000000000009' }) === false && gate(S) && /private/.test(gateMsg(S)) && !S.ev('syncKey()'), "someone else's Google account is turned away: \"Memento Vocabula is private\"");
  ok(await signIn(S, {}, { impostor: true }) === false && gate(S) && !S.ev('syncKey()'), 'a forged token is turned away too');
  ok(await signIn(A) === true && !gate(A) && /^[A-Za-z0-9_-]{43}$/.test(A.ev('syncKey()')), 'your Google account gets in, and the screen goes');
  ok(serverSeen('casa') === 4, "this device's progress merges into your account");
  ok(invisible(A) && A.ev('syncState.status') === 'ok', 'once signed in, recording is automatic and nothing about it is shown');
  ok(!JSON.stringify(A.ev('buildBackup()')).includes(A.ev('syncKey()')), 'the sign-in never goes into backups');

  // ---- A second device ----
  const B = device({ 'sostantivi-stats-v1': JSON.stringify({ casa: { seen: 4, wrong: 1 }, gatto: { seen: 2, wrong: 0 } }), 'mazzo-sync-meta-v1': JSON.stringify({ epochs: { 'sostantivi-stats-v1': 3 } }), 'flipcards-subject': 'nouns' });
  await settle(B);
  await signIn(B);
  ok(seen(B, 'casa') === 4 && seen(B, 'gatto') === 2 && serverSeen('gatto') === 2 && serverSeen('casa') === 4,
     "signing in on another device merges it in: a shared backup isn't counted twice, and an old reset doesn't wipe anything");
  await A.ev('syncNow()');
  ok(seen(A, 'gatto') === 2, 'the first device picks that up at its next sync');

  // ---- Both practise, then sync at the same instant ----
  practise(A, 'casa', 3); practise(B, 'casa', 2); practise(B, 'cane', 1, 1);
  net.statuses = [];
  // The first device to save waits until the other has fetched too, so the two syncs
  // really overlap — under load, one could otherwise finish before the other starts
  const fetched = () => net.paths.filter(p => p === 'GET /v1/progress').length, fetched0 = fetched();
  net.beforePut = async () => { for (let i = 0; i < 500 && fetched() < fetched0 + 2; i++) await new Promise(r => setTimeout(r, 2)); };
  const both = await Promise.all([A.ev('syncNow()'), B.ev('syncNow()')]);
  await A.ev('syncNow()'); await B.ev('syncNow()');   // the one that saved first hears of the other's at its next sync, and either may be first
  ok(both.every(r => r === 'ok') && net.statuses.includes(409), 'syncing at the same instant: one device is told to merge again, and both succeed');
  ok(seen(A, 'casa') === 9 && seen(B, 'casa') === 9 && seen(A, 'cane') === 1 && serverSeen('casa') === 9, 'every answer from both devices is kept (casa 4 + 3 + 2 = 9)');
  practise(A, 'luna', 3); practise(B, 'luna', 2);
  net.statuses = [];
  net.beforePut = async () => { for (let i = 0; i < 500 && net.statuses.length < 3; i++) await new Promise(r => setTimeout(r, 2)); };   // two fetches and the other device's save
  await Promise.all([A.ev('syncNow()'), B.ev('syncNow()')]);
  ok(net.statuses[2] === 200 && net.statuses.includes(409) && serverSeen('luna') === 5, 'the first to save held up until the other has: the server has every answer all the same');
  await A.ev('syncNow()'); await B.ev('syncNow()');
  ok(seen(A, 'luna') === 5 && seen(B, 'luna') === 5, '…and so do both devices, once each has synced again');

  // ---- Never mid-round; an answer saved mid-sync; offline ----
  const before = net.paths.length;
  A.d.getElementById('container').dataset.view = 'game';
  ok(await A.ev('syncNow()') === 'later' && net.paths.length === before, 'in the middle of a round, nothing syncs');
  A.d.getElementById('container').dataset.view = 'setup';
  A.ev('showSetup()');
  ok(A.ev('syncState.timer') !== null, 'back on the setup screen, a sync is on its way');
  await settle(A);
  practise(A, 'casa', 1);
  net.beforePut = async () => practise(A, 'casa', 1);
  ok(await A.ev('syncNow()') === 'ok' && seen(A, 'casa') === 11 && serverSeen('casa') === 10 && A.ev('syncDirty') === true, 'progress saved during a sync is kept here and flagged to send');
  await A.ev('syncNow()'); await B.ev('syncNow()');
  ok(serverSeen('casa') === 11 && seen(B, 'casa') === 11, '…and arrives at the next sync, counted once');
  practise(A, 'casa', 1);
  net.online = false;
  ok(await A.ev('syncNow()') === 'offline' && invisible(A) && seen(A, 'casa') === 12, 'offline: nothing is shown, and nothing here is lost');
  net.online = true;
  ok(await A.ev('syncNow()') === 'ok' && serverSeen('casa') === 12, 'back online, it catches up');

  // ---- Staying signed in, and being asked again ----
  const C = device({ 'mazzo-sync-meta-v1': JSON.stringify({ session: A.ev('syncKey()'), epochs: {} }), 'flipcards-subject': 'nouns' });
  await settle(C);
  ok(!gate(C) && seen(C, 'casa') === 12, 'a signed-in device stays signed in: no screen on opening, and its progress arrives');
  raw.prepare('DELETE FROM sessions WHERE token_hash = ?').run(crypto.createHash('sha256').update(B.ev('syncKey()')).digest('hex'));
  ok(await B.ev('syncNow()') === 'signed-out', '(a revoked session)');
  await settle(B);
  ok(gate(B) && /sign in again/.test(gateMsg(B)) && !B.ev('syncKey()') && seen(B, 'casa') === 11, 'if a session ends, the sign-in screen comes back, and nothing on the device is lost');
  net.online = false;
  const D = device({ 'flipcards-subject': 'nouns' });
  await settle(D);
  ok(!gate(D), 'opened offline without having signed in, the app just works');
  net.online = true;
  D.w.dispatchEvent(new D.w.Event('online'));
  await settle(D);
  ok(gate(D), '…and offers sign-in once it can reach the server');

  // ---- Your account, and signing out (Nov 2026) ----
{
  net.online = true;
  const P = device({ 'sostantivi-stats-v1': JSON.stringify({ pane: { seen: 3, wrong: 0 } }), 'flipcards-subject': 'nouns' });
  const Q = device({ 'flipcards-subject': 'nouns' });
  await settle(P); await settle(Q);
  await signIn(P); await signIn(Q);
  P.d.getElementById('gear').click();
  const on = (D, what) => D.d.querySelector(`#settings [data-do="${what}"]`);
  ok(P.d.querySelector('#settings .ph-who').textContent === `Signed in as ${ME}` && on(P, 'signout').textContent === 'Sign out' && on(P, 'signout-all').textContent === 'Sign out everywhere' && invisible(P),
     'Settings, under the gear, ends with who is signed in, Sign out and Sign out everywhere (and still no word of syncing)');
  P.ev('appReload = () => { window.__reloaded = true; }');
  net.paths.length = 0;
  on(P, 'signout').click();
  await settle(P);
  ok(net.paths.includes('DELETE /v1/session') && P.ev('window.__reloaded === true'), "Sign out: the session ends on the server, and the page starts afresh");
  ok(P.ev("localStorage.getItem('sostantivi-stats-v1')") === null, "…this device's progress is cleared");
  ok(P.ev("localStorage.getItem('mazzo-sync-meta-v1')") === null, '…and its sign-in with it');
  ok(serverSeen('pane') >= 3, `…while your progress is safe in your account (the server has pane seen ${serverSeen('pane')})`);
  // Dec 2026: Google signed the same account straight back in as the page reloaded
  ok(P.ev("localStorage.getItem('mazzo-signin-ask')") === '1', '…and this device will wait for the button next time');
  const R = device({ 'flipcards-subject': 'nouns', 'mazzo-signin-ask': '1' }), N = device({ 'flipcards-subject': 'nouns' });
  await settle(R); await settle(N);
  ok(gate(R) && R.ev('__gis.auto_select') === false && N.ev('__gis.auto_select') === true, 'after a sign-out nobody is signed back in without pressing it; a device that never signed out may be');
  await signIn(R);
  ok(!gate(R) && R.ev("localStorage.getItem('mazzo-signin-ask')") === null && !R.ev('storageKeys()').includes('mazzo-signin-ask') && !R.ev("syncedKeys().has('mazzo-signin-ask')"), 'once it is pressed that is over (and it is never in backups or synced)');
  R.ev('appReload = () => { window.__reloaded = true; }');
  net.paths.length = 0;
  R.d.getElementById('gear').click();
  on(R, 'signout-all').click();
  await settle(R);
  ok(net.paths.includes('DELETE /v1/sessions'), 'Sign out everywhere: every session for your account ends');
  practise(Q, 'gatto', 1); await Q.ev('syncNow()'); await settle(Q);
  ok(gate(Q) && !Q.ev('syncKey()'), 'and your other device is asked to sign in again');
}
  // ---- A session that ends under a device in use (Dec 2026, the security review: sessions now end) ----
{
  const revoke = dev => raw.prepare('DELETE FROM sessions WHERE token_hash = ?').run(crypto.createHash('sha256').update(dev.ev('syncKey()')).digest('hex'));
  const U = device({ 'flipcards-subject': 'nouns' }), OTHER = { email: 'other@example.com', sub: '300000000000000000003' };
  await settle(U); await signIn(U);
  U.ev("syncMarkReset(['sostantivi-stats-v1'])"); practise(U, 'mela', 5);   // a section once reset: its epoch is raised
  await U.ev('syncNow()');
  practise(U, 'mela', 3); revoke(U);
  ok(await U.ev('syncNow()') === 'signed-out' && serverSeen('mela') === 5, '(practice not yet sent when the session ends)');
  await settle(U); await signIn(U);
  ok(seen(U, 'mela') === 8 && serverSeen('mela') === 8, 'the same account signed in again goes on from where it was: nothing unsent is lost, even in a section once reset');
  practise(U, 'mela', 1); revoke(U); await U.ev('syncNow()'); await settle(U);
  env.ALLOWED_EMAILS = `${ME},${OTHER.email}`;
  await signIn(U, OTHER);
  ok(U.ev('syncMeta().last') === undefined && U.ev('syncMeta().email') === OTHER.email && JSON.stringify(U.ev('syncMeta().epochs')) === '{}', 'another account signed in there begins afresh');
  env.ALLOWED_EMAILS = ME;
}
  // ---- A record damaged on a device (Dec 2026) ----
{
  const V = device({ 'flipcards-subject': 'nouns' });
  await settle(V); await signIn(V);
  V.ev("localStorage.setItem('sostantivi-assoc-v1', JSON.stringify({ casa: 'my house', cane: 'my dog' })); syncDirty = true");
  await V.ev('syncNow()'); await settle(V);
  const kept = Object.fromEntries(Array.from({ length: V.w.localStorage.length }, (_, i) => V.w.localStorage.key(i)).map(k => [k, V.w.localStorage.getItem(k)]));
  const assoc = () => raw.prepare("SELECT value FROM items WHERE key = 'sostantivi-assoc-v1' AND value LIKE '%my dog%'").get();
  for (const [what, text] of [['one record', '{"casa":null,"cane":"my dog"}'], ['the whole store', '[]'], ['unreadable', '{"casa":']]) {
    const X = device({ ...kept, 'sostantivi-assoc-v1': text });
    await settle(X); await X.ev('syncNow()'); await settle(X);
    const now = JSON.parse(X.w.localStorage.getItem('sostantivi-assoc-v1') || '{}');
    ok(now.casa === 'my house' && now.cane === 'my dog' && /my house/.test(assoc().value), `damaged on a device (${what}): the account's good copy comes back, and isn't deleted as if you had`);
  }
}
  // ---- Account types: dev and user (Dec 2026) ----
{
  const D = device({ 'flipcards-subject': 'nouns' });
  await settle(D);
  D.ev("FEATURE_ACCESS['for-all'] = ['dev', 'user']; FEATURE_ACCESS['for-devs'] = ['dev'];");
  const may = () => ['for-all', 'for-devs', 'not-listed', 'toString'].map(f => +D.ev(`canUse('${f}')`)).join('');
  ok(D.ev('accountType()') === 'user' && may() === '1000', 'signed out: treated as a user');
  await signIn(D);
  ok(D.ev('accountType()') === 'user' && may() === '1000', "a user account gets what's open to users; a feature that's for devs, or not listed, stays shut");
  env.DEV_EMAILS = ME;
  await D.ev('syncNow()'); await settle(D);
  ok(D.ev('accountType()') === 'dev' && may() === '1111', 'made a dev account, it is one from its next sync, with no new sign-in');
  net.online = false;
  await D.ev('syncNow()'); await settle(D);
  ok(D.ev('accountType()') === 'dev', '…and stays one with no connection');
  net.online = true;
  ok(!/accountType/.test(JSON.stringify(D.ev('buildBackup()'))), 'the type never goes into backups');
  const E = device({ 'flipcards-subject': 'nouns' });
  await settle(E); await signIn(E);
  ok(E.ev('accountType()') === 'dev', 'a dev account is one from the moment it signs in');
  E.ev("syncSaveMeta({ ...syncMeta(), accountType: 'king' })");
  ok(E.ev('accountType()') === 'user', "a type this version doesn't know counts as a user");
  await E.ev('syncNow()'); await settle(E);
  raw.prepare('DELETE FROM sessions').run();
  await E.ev('syncNow()'); await settle(E);
  ok(gate(E) && E.ev('accountType()') === 'user' && E.ev('syncMeta().accountType') === undefined, 'once the session ends, the type goes with it');
  delete env.DEV_EMAILS;
}
done();
})().catch(e => { console.error(e); process.exit(1); });
