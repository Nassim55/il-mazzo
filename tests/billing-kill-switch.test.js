// The billing kill switch (tools/billing-kill-switch, Dec 2026): a Cloud Run function that unlinks the Google
// Cloud project's billing once the budget's Pub/Sub message says the month's cost has reached the budget.
// Google's metadata server and the Cloud Billing API are stood in for here; nothing leaves the machine.
const fs = require('fs'), path = require('path');
const { ok, done } = require('./harness');
const dir = path.join(__dirname, '..', 'tools', 'billing-kill-switch');
const ks = require(path.join(dir, 'index.js'));

const msg = n => ({ message: { data: Buffer.from(JSON.stringify(n)).toString('base64'), attributes: { budgetId: 'b' } }, subscription: 's' });
const over = { budgetDisplayName: 'Il Mazzo', costAmount: 1.01, budgetAmount: 1, currencyCode: 'GBP' };
const under = { ...over, costAmount: 0.42 };

// A stand-in Google: the metadata server, Cloud Billing, Resource Manager's permission check
function google({ billingEnabled = true, canUnlink = true, getStatus = 200, putStatus = 200 } = {}) {
  const calls = [];
  const fetch = async (url, opts = {}) => {
    const call = { url, method: opts.method || 'GET', headers: opts.headers || {}, body: opts.body ? JSON.parse(opts.body) : null };
    calls.push(call);
    if (url.endsWith('/project/project-id')) return new Response('mazzo-tts');
    if (url.endsWith('/service-accounts/default/token')) return new Response(JSON.stringify({ access_token: 'tok' }));
    if (url.endsWith(':testIamPermissions')) return new Response(JSON.stringify(canUnlink ? { permissions: call.body.permissions } : {}));
    if (url.endsWith('/billingInfo') && call.method === 'GET') return new Response(JSON.stringify({ billingEnabled }), { status: getStatus });
    if (url.endsWith('/billingInfo') && call.method === 'PUT') return new Response(putStatus === 200 ? '{"billingEnabled":false}' : '{"error":"denied"}', { status: putStatus });
    return new Response('?', { status: 404 });
  };
  return { calls, fetch };
}
const run = async (input, env = {}, g = google()) => {
  const logs = [];
  let result, error;
  try { result = await ks.killSwitch(input, { fetch: g.fetch, env, log: e => logs.push(e) }); } catch (e) { error = e; }
  return { result, error, logs, calls: g.calls, text: logs.map(l => l.message).join('\n') };
};
const unlinks = calls => calls.filter(c => c.method === 'PUT');

(async () => {
  // ---- Nothing to do ----
  let r = await run(msg(under));
  ok(r.result.action === 'under' && r.calls.length === 0 && r.logs[0].severity === 'INFO' && /0\.42 GBP of the 1\.00 GBP budget "Il Mazzo": under budget/.test(r.text),
     'under budget: logged, and Google not asked anything');
  r = await run(msg({ ...over, costAmount: 0, budgetAmount: 0 }), { SIMULATE: 'false' });
  ok(r.result.action === 'under' && r.calls.length === 0, 'a budget of 0 with nothing spent never trips it');
  const junk = [null, {}, { message: {} }, { message: { data: 'not base64 json' } }, msg({ costAmount: '5', budgetAmount: 1 }), msg({ budgetAmount: 1 })];
  const ignored = await Promise.all(junk.map(j => run(j, { SIMULATE: 'false' })));
  ok(ignored.every(x => x.result.action === 'ignored' && x.calls.length === 0 && x.logs[0].severity === 'WARNING'), 'anything that isn\'t a budget message (no numbers, bad data, no data) is ignored with a warning');

  // ---- Simulate: on unless SIMULATE is exactly "false" ----
  r = await run(msg(over));
  ok(r.result.action === 'simulated' && r.result.canUnlink === true && unlinks(r.calls).length === 0, 'over budget with no SIMULATE set: simulated, billing left alone');
  ok(/^SIMULATED: spent 1\.01 GBP of the 1\.00 GBP budget "Il Mazzo", so this would unlink billing from projects\/mazzo-tts\. Permission to unlink: yes\./.test(r.text) && r.logs[r.logs.length - 1].severity === 'WARNING',
     'the log says what it would do, to which project (from the metadata server), and that it has the permission');
  const perm = r.calls.find(c => c.url.endsWith(':testIamPermissions'));
  ok(perm && perm.method === 'POST' && perm.url === 'https://cloudresourcemanager.googleapis.com/v1/projects/mazzo-tts:testIamPermissions'
     && perm.body.permissions.join() === 'resourcemanager.projects.deleteBillingAssignment' && perm.headers.Authorization === 'Bearer tok',
     'the permission it checks is the one unlinking needs, asked with the function\'s own token');
  const meta = r.calls.filter(c => c.url.startsWith('http://metadata.google.internal/'));
  ok(meta.length === 2 && meta.every(c => c.headers['Metadata-Flavor'] === 'Google'), 'project and token come from the metadata server, with its header');
  const live = [];
  for (const v of ['true', 'TRUE', 'no', '0', '', 'flase']) if ((await run(msg(over), { SIMULATE: v })).result.action !== 'simulated') live.push(v);
  ok(live.length === 0, `SIMULATE set to anything but "false" (true, no, 0, empty, a typo) still simulates${live.length ? ` — not: ${live.join(', ')}` : ''}`);
  r = await run(msg(over), {}, google({ canUnlink: false }));
  ok(r.result.canUnlink === false && /Permission to unlink: NO/.test(r.text) && r.logs[r.logs.length - 1].severity === 'ERROR' && unlinks(r.calls).length === 0,
     'simulated without the permission: an ERROR saying so, so the test shows the role is missing');

  // ---- For real ----
  r = await run(msg(over), { SIMULATE: 'false' });
  const put = unlinks(r.calls)[0];
  ok(r.result.action === 'unlinked' && put && put.url === 'https://cloudbilling.googleapis.com/v1/projects/mazzo-tts/billingInfo'
     && JSON.stringify(put.body) === '{"billingAccountName":""}' && put.headers.Authorization === 'Bearer tok',
     'SIMULATE=false and over budget: billing unlinked (billingAccountName set empty, the Billing API\'s PUT)');
  ok(r.logs[r.logs.length - 1].severity === 'CRITICAL' && /billing unlinked from projects\/mazzo-tts/.test(r.text) && !r.calls.some(c => c.url.endsWith(':testIamPermissions')),
     'logged as CRITICAL; no permission check when it does it for real');
  r = await run(msg({ ...over, costAmount: 1 }), { SIMULATE: ' False ' });
  ok(r.result.action === 'unlinked', 'exactly at the budget counts (cost ≥ budget); SIMULATE is read without case or spaces');
  r = await run(msg(over), { SIMULATE: 'false', PROJECT_ID: 'other-project' });
  ok(unlinks(r.calls)[0].url.includes('/projects/other-project/') && !r.calls.some(c => c.url.endsWith('/project/project-id')), 'PROJECT_ID, when set, names the project instead of the metadata server');
  r = await run(msg(over), { SIMULATE: 'false' }, google({ billingEnabled: false }));
  ok(r.result.action === 'off' && unlinks(r.calls).length === 0, 'billing already off: nothing changed (budget messages keep coming several times a day)');
  r = await run(msg(over), { SIMULATE: 'false' }, google({ getStatus: 403 }));
  ok(r.result.action === 'unlinked' && /assuming it's on/.test(r.text), 'billing state unreadable: it unlinks anyway, as Google\'s sample does');
  r = await run(msg(over), { SIMULATE: 'false' }, google({ putStatus: 403 }));
  ok(r.error && /unlink failed: 403/.test(r.error.message) && r.logs.some(l => l.severity === 'ERROR' && /failed \(403\): \{"error":"denied"\}/.test(l.message)),
     'unlinking refused: an ERROR with Google\'s reason, and the run fails');

  // ---- The entry point, as Cloud Run calls it ----
  const saved = { ...ks.deps };
  const logs = [];
  Object.assign(ks.deps, { fetch: google().fetch, env: {}, log: e => logs.push(e) });
  const reply = () => { const res = { code: 0, status(c) { res.code = c; return res; }, end() { return res; }, send() { return res; } }; return res; };
  let res = reply();
  await ks.stopBilling({ body: msg(over) }, res);
  ok(res.code === 204 && logs.some(l => /^SIMULATED/.test(l.message)), 'HTTP (Pub/Sub push, or Eventarc posting the event): 204 once handled');
  await ks.stopBilling({ data: msg(under) });
  ok(/under budget/.test(logs[logs.length - 1].message), 'a CloudEvent (the event alone): the same message read from its data');
  ok(ks.stopBilling.length === 1, 'one named parameter, so the Functions Framework never takes it for a callback-style CloudEvent function (it would wait forever)');
  Object.assign(ks.deps, { fetch: google({ putStatus: 500 }).fetch, env: { SIMULATE: 'false' } });
  res = reply();
  await ks.stopBilling({ body: msg(over) }, res);
  ok(res.code === 500, 'a failed unlink answers 500, so Pub/Sub delivers the message again');
  let threw = false;
  try { await ks.stopBilling({ data: msg(over) }); } catch (e) { threw = true; }
  ok(threw, '…and a CloudEvent run fails too');
  Object.assign(ks.deps, saved);

  // ---- The files Nassim pastes, and the README's test message ----
  const src = fs.readFileSync(path.join(dir, 'index.js'), 'utf8');
  ok(!/\brequire\(/.test(src) && !/SIMULATE\s*=\s*['"]?false/i.test(src), 'index.js needs no library and never turns simulate off itself');
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  ok(pkg.main === 'index.js' && Object.keys(pkg.dependencies).join() === '@google-cloud/functions-framework', 'package.json: the Functions Framework, nothing else');
  const readme = fs.readFileSync(path.join(dir, 'README.md'), 'utf8');
  const sample = (readme.match(/```json\n([\s\S]*?)\n```/) || [])[1];
  let parsed = null;
  try { parsed = JSON.parse(sample); } catch (e) { /* reported below */ }
  r = parsed && await run(msg(parsed));
  ok(r && r.result.action === 'simulated', 'the README\'s test message, published as is, trips the switch in simulate');
  ok(/stopBilling/.test(readme) && /SIMULATE/.test(readme) && /Require authentication/.test(readme), 'the README names the entry point, SIMULATE, and Require authentication');
  done();
})().catch(e => { console.error(e); process.exit(1); });
