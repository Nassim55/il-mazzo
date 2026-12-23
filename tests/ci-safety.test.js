// What the robots may do (Dec 2026, the security review). The tests run other people's packages and the deploy holds
// the Cloudflare and Google keys, so .github/workflows/tests.yml gives each job only what it needs and runs only
// actions pinned to a commit. And the secrets stay out of the repository, which is public.
const { ok, done } = require('./harness');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const yml = fs.readFileSync(path.join(root, '.github', 'workflows', 'tests.yml'), 'utf8');
const jobs = Object.fromEntries(yml.slice(yml.indexOf('\njobs:')).split(/\n(?=  [\w-]+:\n)/).slice(1).map(t => [/^  ([\w-]+):/.exec(t)[1], t]));
const allowed = t => (/\n    permissions:\n((?:      .*\n)+)/.exec(t) || ['', ''])[1].split('\n').map(l => l.split('#')[0].trim()).filter(Boolean).join(', ');
ok(/\npermissions:\n  contents: read\n\n/.test(yml), 'by default a job may read the repository, and nothing else');
ok(Object.keys(jobs).join() === 'test,promote,deploy,deploy-sync' && allowed(jobs.test) === '' && allowed(jobs['deploy-sync']) === '' && allowed(jobs.promote) === 'contents: write, actions: write' && allowed(jobs.deploy) === 'contents: read, pages: write, id-token: write',
   'only the job that merges may write to it, and only the one that publishes may publish');
const uses = [...yml.matchAll(/uses: (\S+)/g)].map(m => m[1]);
ok(uses.length >= 10 && uses.every(u => /^[\w-]+\/[\w-]+@[0-9a-f]{40}$/.test(u)), `every action is pinned to a commit (${uses.length} uses)`);
ok(Object.entries(jobs).every(([n, t]) => n === 'promote' || (t.match(/actions\/checkout@/g) || []).length === (t.match(/persist-credentials: false/g) || []).length), 'no other job leaves the repository token on disk');
ok(/run: npm ci --ignore-scripts\n/.test(yml) && !/npm (ci|install)(?! --ignore-scripts)/.test(yml.replace(/#.*/g, '')), "packages are installed without running their scripts");
ok(!/pull_request/.test(yml), "a stranger's pull request starts nothing");
ok(!Object.values(jobs).some(t => /run:[^\n]*(\|\n(?:\s{10,}.*\n)*)?[^\n]*\$\{\{ *(github\.(head_ref|ref_name|event)|inputs)/.test(t)), 'no branch name or input is written into a command');
ok(['test', 'promote', 'deploy'].every(n => !/secrets\./.test(jobs[n])), 'the keys are given to the one job that deploys the server');
// The repository is public: nothing in it may look like a key
const found = [], skip = new Set(['node_modules', '.git', 'audio', 'icons', 'fonts', 'fixtures', '.claude']);
const KEY = /AIza[0-9A-Za-z_-]{35}|-----BEGIN [A-Z ]*PRIVATE KEY-----|gh[pousr]_[0-9A-Za-z]{36}|github_pat_\w{40}|GOCSPX-[\w-]{20}|"private_key"\s*:/;
const walk = dir => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { if (skip.has(e.name)) continue; const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else if (e.isFile() && fs.statSync(p).size < 4e6 && KEY.test(fs.readFileSync(p, 'latin1')) && p !== __filename) found.push(path.relative(root, p)); } };
walk(root);
ok(found.length === 0, `no key in the repository${found.length ? ': ' + found.join(', ') : ''}`);
done();
