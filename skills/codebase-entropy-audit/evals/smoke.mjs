#!/usr/bin/env node
// smoke.mjs — 不需要 Agent 的流水线冒烟测试。隔离 HOME/TMPDIR，用桩叶子，不读真实环境。
// 用法: node evals/smoke.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawnSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const E = path.join(HERE, '..', 'scripts', 'entropy.mjs');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'entropy-smoke-'));
const repo = path.join(T, 'repo'), leaves = path.join(T, 'leaves'), tmp = path.join(T, 'tmp'), home = path.join(T, 'home');
for (const d of [tmp, home, leaves]) fs.mkdirSync(d, { recursive: true });
fs.cpSync(path.join(HERE, 'fixture'), repo, { recursive: true });
execSync('git init -q && git add -A && git -c user.email=a@b -c user.name=t commit -qm init', { cwd: repo });

// 上游 24 个原则 id（硬编码：分类表与上游不一致时 doctor 会失败）
const IDS = `laziness-protocol foundational-thinking redesign-from-first-principles attack-the-premise subtract-before-you-add minimize-reader-load outcome-oriented-execution experience-first exhaust-the-design-space build-the-lever model-the-domain boundary-discipline type-system-discipline make-operations-idempotent migrate-callers-then-delete-legacy-apis separate-before-serializing-shared-state prove-it-works fix-root-causes sequence-verifiable-units test-behavior-not-implementation explain-the-number guard-the-context-window never-block-on-the-human encode-lessons-in-structure`.split(' ');
for (const i of IDS) { fs.mkdirSync(path.join(leaves, `principle-${i}`)); fs.writeFileSync(path.join(leaves, `principle-${i}`, 'SKILL.md'), `---\nname: principle-${i}\n---\nstub for smoke test ${i}\n`); }

const env = { ...process.env, HOME: home, USERPROFILE: home, TMPDIR: tmp, TEMP: tmp, TMP: tmp, ENTROPY_PRINCIPLES_ROOT: leaves };
const run = (args, o = {}) => spawnSync('node', [E, ...args], { cwd: repo, env, encoding: 'utf8', ...o });
const out = (r) => r.stdout + r.stderr;
let passed = 0; const fails = [];
const t = (name, fn) => { try { fn(); passed++; console.log(`  ok   ${name}`); } catch (e) { fails.push(name); console.log(`  FAIL ${name}\n       ${String(e.message).split('\n').slice(0, 3).join('\n       ')}`); } };
const L = path.join(T, 'ledger.json');
const ev = (p, line, symbol, kind = 'observed') => ({ path: p, line, symbol, kind });
const mk = (key, o = {}) => ({ key, signal: 'S02', title: key, severity: 'P2', evidence: [ev('app/registry.py', 21, 'SECTION_BUILDERS')], principles: [], ...o });
const write = (name, meta, findings) => { const f = path.join(T, name); fs.writeFileSync(f, JSON.stringify({ meta, findings })); return f; };
const merge = (f, extra = []) => run(['merge', f, `--ledger=${L}`, ...extra]);
const ledger = () => JSON.parse(fs.readFileSync(L, 'utf8'));
const WHOLE = { date: '2026-12-04', mode: 'full', tier: 'M', scope: '全仓', hunters: { H1: 'ok' } };

console.log('classification / discovery');
t('doctor ok: 24 leaves, table matches upstream list', () => { const r = run(['doctor']); assert.equal(r.status, 0, out(r)); assert.match(r.stdout, /24 installed/); });
t('build-the-lever is a process principle', () => { assert.match(run(['principles']).stdout, /principle-build-the-lever\s+process/); });
t('lock drift is reported', () => {
  const lock = { version: 1, upstream: 'x', commit: 'c', leaves: { 'principle-fix-root-causes': { sha: 'deadbeef00', sha256: 'x' } } };
  fs.writeFileSync(path.join(leaves, 'principles.lock.json'), JSON.stringify(lock));
  const r = run(['doctor']); fs.rmSync(path.join(leaves, 'principles.lock.json'));
  assert.equal(r.status, 1); assert.match(r.stdout, /differs from lock/);
});

console.log('plan is read-only');
t('plan recommends S and writes nothing into the repo', () => {
  const r = run(['plan', '.']); assert.equal(r.status, 0, out(r)); assert.match(r.stdout, /Recommended: S/);
  assert.equal(execSync('git status --porcelain', { cwd: repo }).toString().trim(), '');
});

console.log('read receipts');
t('without a receipt store, read stays self-reported (with a warning)', () => {
  const r = merge(write('a.json', WHOLE, [mk('S02:a:one', { principles: [{ id: 'principle-model-the-domain', verdict: 'violated', read: true, why: 'x' }] })]));
  assert.match(r.stdout, /self-reported/); assert.equal(ledger().findings[0].principles[0].read_source, 'self-reported');
});
t('show writes a receipt outside the repo', () => {
  run(['show', 'principle-model-the-domain']);
  assert.equal(execSync('git status --porcelain', { cwd: repo }).toString().trim(), '');
  assert.ok(fs.readdirSync(tmp, { recursive: true }).some((f) => String(f).endsWith('reads.jsonl')));
});
t('with a receipt store: read=true without a receipt is downgraded; with a receipt it is kept', () => {
  const r = merge(write('b.json', WHOLE, [mk('S16:b:two', { signal: 'S16', principles: [
    { id: 'principle-fix-root-causes', verdict: 'violated', read: true, why: 'never shown' },
    { id: 'principle-model-the-domain', verdict: 'violated', read: true, why: 'shown' }] })]));
  assert.match(out(r), /no read receipt exists/);
  const f = ledger().findings.find((x) => x.key === 'S16:b:two');
  assert.equal(f.principles.find((p) => p.id.endsWith('fix-root-causes')).verdict, 'suspected');
  const ok = f.principles.find((p) => p.id.endsWith('model-the-domain'));
  assert.equal(ok.verdict, 'violated'); assert.equal(ok.read_source, 'receipt');
});
t('process and unknown principles are dropped', () => {
  const r = merge(write('c.json', WHOLE, [mk('S10:c:three', { signal: 'S10', principles: [
    { id: 'principle-never-block-on-the-human', verdict: 'violated', read: true, why: 'x' },
    { id: 'principle-build-the-lever', verdict: 'violated', read: true, why: 'x' },
    { id: 'principle-made-up', verdict: 'violated', read: true, why: 'x' }] })]));
  assert.match(out(r), /process principle/); assert.match(out(r), /unknown principle/);
  assert.equal(ledger().findings.find((x) => x.key === 'S10:c:three').principles.length, 0);
});

console.log('evidence verification');
t('observed evidence that cannot be matched is downgraded; P1 is capped to P2', () => {
  merge(write('d.json', WHOLE, [mk('S11:d:four', { signal: 'S11', severity: 'P1', evidence: [ev('app/registry.py', 9999, 'X'), ev('app/nope.py', 1)] })]));
  const f = ledger().findings.find((x) => x.key === 'S11:d:four');
  assert.equal(f.severity, 'P2'); assert.ok(f.evidence.every((e) => e.kind === 'inferred'));
});
t('valid observed evidence survives (symbol matched by its last segment)', () => {
  merge(write('e.json', WHOLE, [mk('S11:e:five', { signal: 'S11', severity: 'P1', evidence: [ev('app/storage.py', 13, 'JobStore.persist')] })]));
  const f = ledger().findings.find((x) => x.key === 'S11:e:five'); assert.equal(f.severity, 'P1'); assert.equal(f.evidence[0].kind, 'observed');
});

console.log('rekey (--same)');
t('alias match migrates the key, so the next round needs no --same', () => {
  merge(write('f1.json', WHOLE, [mk('S02:reg:old-key')]));
  const f2 = write('f2.json', WHOLE, [mk('S02:reg:new-key')]);
  merge(f2, ['--same=S02:reg:old-key>S02:reg:new-key']);
  assert.ok(ledger().findings.some((x) => x.key === 'S02:reg:new-key') && !ledger().findings.some((x) => x.key === 'S02:reg:old-key'));
  const n = ledger().findings.length; const r = merge(f2);
  assert.equal(ledger().findings.length, n, 'no duplicate created'); assert.doesNotMatch(r.stdout, /"new": \[\s*"ENT/);
});

console.log('partial is derived, not self-declared');
t('tier S, scoped runs, and not_inspected all mark partial with reasons', () => {
  merge(write('g1.json', { ...WHOLE, tier: 'S' }, [mk('S02:g:s')]));
  assert.ok(ledger().audits.at(-1).partial_reasons.some((x) => /tier S/.test(x)));
  merge(write('g2.json', { ...WHOLE, scope: 'packages/web' }, [mk('S02:g:s')]));
  assert.ok(ledger().audits.at(-1).partial_reasons.some((x) => /scope/.test(x)));
});
t('a whole-repo run with all hunters ok and nothing uninspected is not partial', () => {
  merge(write('g3.json', WHOLE, [mk('S02:g:s')])); assert.equal(ledger().audits.at(-1).partial, false);
});

console.log('adjacent-issue lens');
t('B-signals are never picked up by next', () => {
  merge(write('h.json', WHOLE, [mk('B03:tasks:blocking-sleep', { signal: 'B03', severity: 'P0', evidence: [ev('app/tasks.py', 13, 'run_job')], brief: { canonical_owner: 'x' }, affects: { contracts: 'none' }, verified: true })]));
  const r = run(['next', `--ledger=${L}`]); assert.ok(!/B03/.test(r.stdout));
});
t('validate passes on the resulting ledger', () => { const r = run(['validate', `--ledger=${L}`]); assert.equal(r.status, 0, out(r)); });


// ---------- v1.2：范围解析 / 快照 / 基线 / benefit ----------
const G = (a) => execSync(`git -c user.email=a@b -c user.name=t ${a}`, { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const porcelain = () => G('status --porcelain');
const baseBranch = G('rev-parse --abbrev-ref HEAD').trim();

console.log('scope resolution (changed / branch / auto)');
t('--scope=changed on a clean tree has nothing in scope and tidy refuses', () => {
  const r = run(['plan', '--scope=changed']); assert.equal(r.status, 0, out(r));
  assert.match(r.stdout, /0 file\(s\)/); assert.match(r.stdout, /Tidy[^\n]*not here/);
});
t('--scope=changed sees tracked edits and untracked files, and plan writes nothing', () => {
  fs.appendFileSync(path.join(repo, 'app', 'main.py'), '\n# touched\n'); fs.writeFileSync(path.join(repo, 'app', 'extra.py'), 'x = 1\n');
  const before = porcelain();
  const r = run(['plan', '--scope=changed']); assert.equal(r.status, 0, out(r));
  assert.match(r.stdout, /uncommitted changes/); assert.match(r.stdout, /2 file\(s\)/); assert.match(r.stdout, /app\/main\.py/); assert.match(r.stdout, /app\/extra\.py/);
  assert.match(r.stdout, /Tidy[^\n]*OK/); assert.equal(porcelain(), before);
});
t('auto prefers uncommitted changes over the branch', () => { assert.match(run(['plan', '--scope=auto']).stdout, /uncommitted changes\*\* \(auto-picked\)/); });

console.log('snapshot (safety net for in-place edits)');
t('snapshot freezes tracked edits under refs/entropy, copies untracked files, and leaves the tree and stash alone', () => {
  const before = porcelain();
  const r = run(['snapshot']); assert.equal(r.status, 0, out(r));
  assert.equal(porcelain(), before, 'working tree must be untouched');
  assert.equal(G('stash list').trim(), '', 'nothing may be stashed');
  assert.match(G('for-each-ref refs/entropy'), /refs\/entropy\/pre-/);
  const snaps = fs.readdirSync(tmp, { recursive: true }).map(String);
  assert.ok(snaps.some((f) => /snapshot-\d+[\\/]untracked[\\/]app[\\/]extra\.py$/.test(f)), 'untracked copy missing');
  const ref = G('for-each-ref --format="%(refname)" refs/entropy').trim().split('\n')[0];
  assert.match(G(`show ${ref}:app/main.py`), /# touched/);
});
t('snapshot on a clean tree says so and creates nothing', () => {
  G('checkout -q -- .'); fs.rmSync(path.join(repo, 'app', 'extra.py'));
  G('for-each-ref --format="%(refname)" refs/entropy').trim().split('\n').filter(Boolean).forEach((x) => G(`update-ref -d ${x}`));
  const r = run(['snapshot']); assert.match(r.stdout, /clean/); assert.equal(G('for-each-ref refs/entropy').trim(), '');
});

console.log('branch scope');
t('--scope=branch lists files changed on the branch; auto falls back to it; a whole-repo auto refuses tidy', () => {
  assert.match(run(['plan', '--scope=auto']).stdout, /Tidy[^\n]*not here[^\n]*whole project/);
  G('checkout -q -b feat'); fs.appendFileSync(path.join(repo, 'app', 'tasks.py'), '\n# feat\n'); G('commit -qam feat');
  const b = run(['plan', '--scope=branch']); assert.match(b.stdout, /current branch vs/); assert.match(b.stdout, /1 file\(s\)/); assert.match(b.stdout, /app\/tasks\.py/);
  assert.match(run(['plan', '--scope=auto']).stdout, /current branch vs[^\n]*\(auto-picked\)/);
  G(`checkout -q ${baseBranch}`); G('branch -q -D feat');
});

console.log('baseline (zero regression needs a before)');
const mark = path.join(T, 'marker');
const CHK = [`--cmd=gate::node -e "const fs=require('fs');const f=process.argv[1];if(fs.existsSync(f)){console.error(fs.readFileSync(f,'utf8'));process.exit(1)}" "${mark}"`, '--cmd=always::node -e "process.exit(0)"'];
t('detect lists the fixture’s pytest and runs nothing', () => { const r = run(['baseline', 'detect']); assert.equal(r.status, 0, out(r)); assert.match(r.stdout, /pytest/); });
t('run records a passing baseline; compare reports no regression', () => {
  assert.equal(run(['baseline', 'run', ...CHK]).status, 0);
  const r = run(['baseline', 'compare', ...CHK]); assert.equal(r.status, 0, out(r)); assert.match(r.stdout, /no regression/);
});
t('pass → fail is a regression (exit 1)', () => {
  fs.writeFileSync(mark, 'Error: A\n');
  const r = run(['baseline', 'compare', ...CHK]); assert.equal(r.status, 1, out(r)); assert.match(r.stdout, /REGRESSED \(pass → fail\)/);
});
t('a failure that already existed is not a regression, but a new failure line is', () => {
  assert.equal(run(['baseline', 'run', ...CHK]).status, 0);                    // 基线里 gate 已经失败（Error: A）
  assert.equal(run(['baseline', 'compare', ...CHK]).status, 0);                 // 同样的失败 → 既有失败
  fs.writeFileSync(mark, 'Error: A\nError: B something new\n');
  const r = run(['baseline', 'compare', ...CHK]); assert.equal(r.status, 1, out(r)); assert.match(r.stdout, /new failure line/);
  fs.rmSync(mark);
});

console.log('benefit is required to justify a unit');
const L2 = path.join(T, 'ledger2.json');
t('validate warns when an open P0–P2 brief has no benefit, and not when it does', () => {
  const f = (k, brief) => write(`${k}.json`, WHOLE, [mk(k, { brief, affects: { contracts: 'none' } })]);
  run(['merge', f('S02:z:nobenefit', { canonical_owner: 'x' }), `--ledger=${L2}`]);
  assert.match(run(['validate', `--ledger=${L2}`]).stdout, /missing brief\.benefit/);
  run(['merge', f('S02:z:nobenefit', { canonical_owner: 'x', benefit: 'DX: one registry instead of two; 2 tables → 1' }), `--ledger=${L2}`]);
  assert.ok(!/missing brief\.benefit/.test(run(['validate', `--ledger=${L2}`]).stdout));
});

fs.rmSync(T, { recursive: true, force: true });
console.log(`\n${passed} passed, ${fails.length} failed`);
process.exit(fails.length ? 1 : 0);
