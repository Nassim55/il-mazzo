# Billing kill switch

Unlinks billing from the Google Cloud project behind A spasso's recordings once the month's **actual** cost reaches the £1 budget. It follows Google's [Disable billing usage with notifications](https://docs.cloud.google.com/billing/docs/how-to/disable-billing-with-notifications). **Simulate is on** until you set `SIMULATE` to `false` (step 7): until then it only logs what it would do.

| File | What it is |
|---|---|
| `index.js` | The function, entry point `stopBilling`. No libraries: the metadata server and the Cloud Billing REST API |
| `package.json` | Its one dependency, the Functions Framework |

Tests: `tests/billing-kill-switch.test.js`.

## What it covers, and what it doesn't

| | |
|---|---|
| Not a hard cap | Google's cost figures lag use by hours, so spend in that gap is still billed. |
| What bounds the gap | The Text-to-Speech quotas: 20 requests a minute, every voice but Neural2 at 0. At most 20 × 5,000 characters a minute, about 6M an hour, roughly $100 an hour at Neural2's list price ($16 per million). |
| What stops | Every paid service on the project, free-tier use too, and this function. Google warns that resources left without billing may be deleted. |
| A spasso meanwhile | Nothing changes: its lines are recorded beforehand and published with the site (since Dec 23 2026). Only recording new ones (`tools/narrate/cards.js`) needs billing. |
| Turning it back on | Relink billing (step 8). Raise the budget first, or the next budget message unlinks it again within hours. |

## Set it up

Everything happens in the project that holds the Text-to-Speech key: pick it in the project picker at the top of the console first. If the console offers to enable an API on the way, accept.

**1. Turn on two APIs**
1. ☰ → **APIs & Services** → **Library**.
2. Search `Cloud Billing API` → open it → **Enable**.
3. Back to **Library**, search `Cloud Resource Manager API` → **Enable**. (It lets the test check the permission. "API enabled" means it's on already.)

**2. Make the topic**
1. Search bar: `Pub/Sub` → **Topics** → **Create topic**.
2. Topic ID: `billing-kill-switch`. Untick **Add a default subscription**. **Create**.

**3. Connect it to the £1 budget**
1. ☰ → **Billing** → **Budgets & alerts** → click the £1 budget's name.
2. Under **Actions** → **Manage notifications**, tick **Connect a Pub/Sub topic to this budget**.
3. Project: this one. Topic: `billing-kill-switch`. **Save**.

Budget messages then come several times a day; the first can take a few hours.

**4. Make the function's account**
1. ☰ → **IAM & Admin** → **Service accounts** → **Create service account**.
2. Name: `billing-kill-switch` → **Create and continue**.
3. Roles: `Project Billing Manager`, then **Add another role** `Browser`, then **Add another role** `Cloud Run Invoker`. **Continue** → **Done**.

Project Billing Manager unlinks billing, Browser reads whether it's on, Cloud Run Invoker lets the trigger call the function.

**5. Deploy the function**
1. Search bar: `Cloud Run` → **Write a function**.
2. Service name `billing-kill-switch`. Region `europe-west2 (London)`. Runtime: the newest **Node.js**.
3. **Trigger** → **Add trigger** → **Pub/Sub trigger**. Topic: `billing-kill-switch`. Service account: `billing-kill-switch`. **Save trigger**.
4. **Authentication**: **Require authentication** (so nobody else can call it).
5. Expand **Container(s), Volumes, Networking, Security** → **Security** tab → Service account: `billing-kill-switch`.
6. **Create**.
7. On the **Source** tab: **Function entry point** `stopBilling`. Replace `index.js` with this folder's `index.js`, and `package.json` with this folder's `package.json`. **Save and redeploy**.

**6. Test it, simulate on**
1. Pub/Sub → **Topics** → `billing-kill-switch` → **Messages** tab → **Publish message**.
2. Message body: paste the message below → **Publish**.
3. Cloud Run → `billing-kill-switch` → **Logs**. Within a minute or two you should see:
   `SIMULATED: spent 1.01 GBP of the 1.00 GBP budget "Kill switch test", so this would unlink billing from projects/… Permission to unlink: yes. Nothing was changed`

```json
{
  "budgetDisplayName": "Kill switch test",
  "costAmount": 1.01,
  "budgetAmount": 1.00,
  "currencyCode": "GBP",
  "costIntervalStart": "2026-12-01T00:00:00Z",
  "budgetAmountType": "SPECIFIED_AMOUNT",
  "alertThresholdExceeded": 1.0
}
```

| The log says | Fix |
|---|---|
| `Permission to unlink: NO` | Step 4's roles are missing: IAM & Admin → **IAM** → the account → add them. |
| `Permission to unlink: unknown` | Step 1's Cloud Resource Manager API is off. |
| Nothing after 2 minutes | The trigger isn't reaching it: check the function's **Triggers** tab and step 4's Cloud Run Invoker. |

Real budget messages show up too, as `… under budget, nothing to do.` That proves step 3.

**7. Arm it** (once step 6 says `yes`)
1. Cloud Run → `billing-kill-switch` → **Edit & deploy new revision**.
2. **Container(s)** → **Variables & Secrets** → **Add variable**: name `SIMULATE`, value `false`.
3. **Deploy**.

From now on the test message unlinks billing for real. That makes it the full test, if you want one: publish it once, see Billing say the project has no billing account, then relink at once (step 8). Real messages are under budget, so it won't trip again.

**8. Relink billing after it fires**
1. Raise the budget first (Billing → **Budgets & alerts** → the budget → **Amount**), or wait for the 1st of the month: the month's cost is still over the old budget.
2. ☰ → **Billing** (this project selected) → **Link a billing account** → choose the account → **Set account**.

If a real unlink ever logs an ERROR about permission, Google's own sample gives the account **Billing Account Administrator** on the billing account instead (Billing → **Account management** → **Add principal**).
