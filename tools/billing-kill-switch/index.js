// Il Mazzo's billing kill switch: a Cloud Run function on the Google Cloud project behind A spasso's
// recordings. The project's budget publishes its spend to a Pub/Sub topic several times a day; once the
// month's actual cost reaches the budget, this unlinks the project's billing account, which stops every
// paid service on the project (Text-to-Speech among them). Google's guide, "Disable billing usage with
// notifications", does the same; see README.md here for the set-up and what it doesn't cover.
//
// SIMULATE is on unless the function's SIMULATE variable is exactly "false": until then it only logs what
// it would do, and whether it has the permission to do it.
//
// No libraries: Cloud Run's metadata server gives the project and a token, and the Cloud Billing REST
// API does the rest. Logs are JSON lines, which Cloud Logging reads as entries with a severity.

const META = 'http://metadata.google.internal/computeMetadata/v1';
const BILLING = 'https://cloudbilling.googleapis.com/v1';
const RESOURCE_MANAGER = 'https://cloudresourcemanager.googleapis.com/v1';
const UNLINK_PERMISSION = 'resourcemanager.projects.deleteBillingAssignment';

// What the handler uses from the outside world; the tests swap these
const deps = {
  fetch: (...a) => fetch(...a),
  env: process.env,
  log: entry => console.log(JSON.stringify(entry))
};

// The budget's notification: base64 JSON in message.data. Pub/Sub's push and Eventarc's HTTP delivery both
// post { message: { data, attributes }, subscription }; a CloudEvent carries the same as its data.
function budgetOf(input) {
  const message = input && input.message;
  if (!message || typeof message.data !== 'string') return null;
  let n;
  try { n = JSON.parse(Buffer.from(message.data, 'base64').toString('utf8')); } catch (e) { return null; }
  if (!n || !Number.isFinite(n.costAmount) || !Number.isFinite(n.budgetAmount)) return null;
  return n;
}

const simulating = env => String(env.SIMULATE ?? '').trim().toLowerCase() !== 'false';
const money = (amount, n) => `${amount.toFixed(2)} ${n.currencyCode || ''}`.trim();

async function metadata(path, { fetch }) {
  let res;
  try { res = await fetch(`${META}/${path}`, { headers: { 'Metadata-Flavor': 'Google' } }); } catch (e) { throw new Error(`metadata ${path}: ${e.message}`); }
  if (!res.ok) throw new Error(`metadata ${path}: ${res.status}`);
  return res;
}

// One budget notification in; what it did out ({ action: 'ignored' | 'under' | 'off' | 'simulated' | 'unlinked' })
async function killSwitch(input, d = deps) {
  const { fetch, env, log } = d;
  const n = budgetOf(input);
  if (!n) {
    log({ severity: 'WARNING', message: 'Not a budget notification (no costAmount and budgetAmount): ignored.' });
    return { action: 'ignored' };
  }
  const spend = `${money(n.costAmount, n)} of the ${money(n.budgetAmount, n)} budget${n.budgetDisplayName ? ` "${n.budgetDisplayName}"` : ''}`;
  // Reached the budget: at or over it, and something actually spent (a 0 budget never trips on 0 spend)
  if (!(n.costAmount >= n.budgetAmount && n.costAmount > 0)) {
    log({ severity: 'INFO', message: `Spent ${spend}: under budget, nothing to do.` });
    return { action: 'under' };
  }

  const project = env.PROJECT_ID || env.GOOGLE_CLOUD_PROJECT || (await (await metadata('project/project-id', d)).text()).trim();
  const name = `projects/${project}`;
  const { access_token: token } = await (await metadata('instance/service-accounts/default/token', d)).json();
  const auth = { Authorization: `Bearer ${token}` };

  // Already unlinked: nothing to do. If billing can't be read, carry on as if it's on (as Google's sample does).
  try {
    const res = await fetch(`${BILLING}/${name}/billingInfo`, { headers: auth });
    if (res.ok) {
      const info = await res.json();
      if (info.billingEnabled === false) {
        log({ severity: 'NOTICE', message: `Spent ${spend}, but billing is already off for ${name}.` });
        return { action: 'off' };
      }
    } else log({ severity: 'WARNING', message: `Couldn't read ${name}'s billing (${res.status}): assuming it's on.` });
  } catch (e) { log({ severity: 'WARNING', message: `Couldn't read ${name}'s billing (${e.message}): assuming it's on.` }); }

  if (simulating(env)) {
    let can = 'unknown';
    try {
      const res = await fetch(`${RESOURCE_MANAGER}/${name}:testIamPermissions`, {
        method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ permissions: [UNLINK_PERMISSION] })
      });
      if (res.ok) can = ((await res.json()).permissions || []).includes(UNLINK_PERMISSION) ? 'yes' : 'NO';
      else can = `unknown (${res.status}: is the Cloud Resource Manager API enabled?)`;
    } catch (e) { can = `unknown (${e.message})`; }
    log({ severity: can === 'yes' ? 'WARNING' : 'ERROR',
          message: `SIMULATED: spent ${spend}, so this would unlink billing from ${name}. Permission to unlink: ${can}. Nothing was changed (SIMULATE is on).` });
    return { action: 'simulated', canUnlink: can === 'yes' };
  }

  const res = await fetch(`${BILLING}/${name}/billingInfo`, {
    method: 'PUT', headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ billingAccountName: '' })
  });
  if (!res.ok) {
    const why = (await res.text()).slice(0, 500);
    log({ severity: 'ERROR', message: `Spent ${spend}, but unlinking billing from ${name} failed (${res.status}): ${why}` });
    throw new Error(`unlink failed: ${res.status}`);   // a 500: Pub/Sub delivers it again later
  }
  log({ severity: 'CRITICAL', message: `Spent ${spend}: billing unlinked from ${name}. Every paid service on it has stopped; relink billing to restart them.` });
  return { action: 'unlinked' };
}

// The entry point, stopBilling. As an HTTP function (Pub/Sub push, or Eventarc posting the event): (req, res).
// As a CloudEvent function: (event), its promise awaited. Either way the budget's message is inside. (One
// named parameter: the Functions Framework would take a CloudEvent function with two as waiting on a callback.)
exports.stopBilling = async (req, ...rest) => {
  const res = rest[0] && typeof rest[0].status === 'function' ? rest[0] : null;
  const input = res ? req.body : req && req.data;
  try {
    await killSwitch(typeof input === 'string' ? JSON.parse(input) : input);
    if (res) res.status(204).end();
  } catch (e) {
    deps.log({ severity: 'ERROR', message: `Kill switch failed: ${e.message}` });
    if (res) res.status(500).send('failed');
    else throw e;
  }
};
exports.killSwitch = killSwitch;
exports.deps = deps;
