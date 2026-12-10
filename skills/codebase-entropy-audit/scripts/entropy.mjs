#!/usr/bin/env node
// entropy.mjs — principle 叶子发现/校验 + 熵台账 merge/validate/report。零依赖，Node >= 18。
// 用法: node entropy.mjs <plan|baseline|snapshot|where|save|principles|show|doctor|merge|validate|report|next|set|verdict|dismiss> ...
// 约定: 带值的参数一律写成 --k=v；--root 可重复。
// 默认不写仓库：台账放在系统临时目录；仅当仓库里已有 .entropy/ 或 docs/entropy/ 的 ledger.json，或显式 save 时才落盘到仓库。
// 读取回执（reads.jsonl）永远写系统临时目录，不写仓库。baseline/snapshot 的产物同样只写系统临时目录（snapshot 另在 .git 里加一个 refs/entropy/ 引用）。
// 环境变量: ENTROPY_PRINCIPLES_ROOT（叶子目录，按系统路径分隔符可多值）、ENTROPY_PRINCIPLES_LOCK（principles.lock.json）、CODEX_HOME。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execSync, spawnSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.resolve(HERE, '..');


// 本脚本是「原则分类」的唯一权威表。
// code    = 描述仓库的状态，可以被判 violated / at-risk。
// process = 约束 Agent 怎么做事，只能用来指导流程，不能当作仓库违规上报。
const CLASSES = {
  code: ['laziness-protocol', 'foundational-thinking', 'subtract-before-you-add', 'minimize-reader-load',
    'model-the-domain', 'boundary-discipline', 'type-system-discipline', 'make-operations-idempotent',
    'migrate-callers-then-delete-legacy-apis', 'separate-before-serializing-shared-state',
    'test-behavior-not-implementation', 'fix-root-causes', 'encode-lessons-in-structure'],
  process: ['build-the-lever', 'guard-the-context-window', 'never-block-on-the-human', 'sequence-verifiable-units', 'prove-it-works',
    'outcome-oriented-execution', 'redesign-from-first-principles', 'exhaust-the-design-space',
    'attack-the-premise', 'explain-the-number', 'experience-first'],
};
const CLASS_OF = {};
for (const [c, ids] of Object.entries(CLASSES)) for (const i of ids) CLASS_OF[`principle-${i}`] = c;

const SEVERITY = ['P0', 'P1', 'P2', 'P3'];
const STATUS = ['open', 'in-progress', 'blocked', 'accepted', 'resolved'];
const LIVE = ['open', 'in-progress', 'blocked', 'accepted'];
const VERDICT = ['violated', 'at-risk', 'suspected', 'aligned', 'n/a'];
const BAD = ['violated', 'at-risk'];

// ---------- cli ----------
const [cmd, ...rest] = process.argv.slice(2);
const flags = {};
const pos = [];
for (const a of rest) {
  if (a.startsWith('--')) {
    const eq = a.indexOf('=');
    const k = eq < 0 ? a.slice(2) : a.slice(2, eq);
    (flags[k] ??= []).push(eq < 0 ? true : a.slice(eq + 1));
  } else pos.push(a);
}
const flag = (k, d) => flags[k]?.at(-1) ?? d;
const die = (m) => { console.error(`error: ${m}`); process.exit(1); };
const today = () => new Date().toISOString().slice(0, 10);
const readJSON = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { die(`failed to read ${p}: ${e.message}`); } };
const writeJSON = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n'); };
const pid = (s) => (s.startsWith('principle-') ? s : `principle-${s}`);

// ---------- 工作目录：默认临时目录，不污染仓库 ----------
function repoRoot() {
  try { return execSync('git rev-parse --show-toplevel', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return process.cwd(); }
}
function tmpDir() {
  const root = repoRoot();
  const h = crypto.createHash('sha1').update(root).digest('hex').slice(0, 8);
  return path.join(os.tmpdir(), 'codebase-entropy', `${h}-${path.basename(root)}`);
}
function workDir() {
  const root = repoRoot();
  for (const d of ['.entropy', 'docs/entropy']) {
    if (fs.existsSync(path.join(root, d, 'ledger.json'))) return { dir: path.join(root, d), persistent: true };
  }
  return { dir: tmpDir(), persistent: false };
}
const LEDGER = () => flag('ledger') ?? path.join(workDir().dir, 'ledger.json');

// ---------- principle discovery ----------
const sha = (file) => crypto.createHash('sha256')
  .update(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 10);

function roots() {
  const home = os.homedir(), cwd = process.cwd();
  const dirs = ['.claude', '.cursor', '.agents', '.codex'];
  const envRoots = (process.env.ENTROPY_PRINCIPLES_ROOT ?? '').split(path.delimiter).filter(Boolean);
  // WSL：宿主装在 Windows 侧时，叶子在 /mnt/c/Users/<name>/ 下，WSL 的 homedir 看不到
  const winHomes = [];
  try {
    for (const u of fs.readdirSync('/mnt/c/Users')) if (!['Public', 'Default', 'Default User', 'All Users'].includes(u)) winHomes.push(path.join('/mnt/c/Users', u));
  } catch { /* 非 WSL */ }
  const bases = [cwd, home, ...winHomes];
  return [...(flags.root ?? []), ...envRoots, path.join(SKILL_DIR, '..'),
    ...bases.flatMap((b) => dirs.map((d) => path.join(b, d))),
    ...(process.env.CODEX_HOME ? [path.join(process.env.CODEX_HOME, 'skills')] : []),
    ...bases.map((b) => path.join(b, '.zcode', 'skills'))];
}
function loadLock() {
  const cands = [flag('lock'), process.env.ENTROPY_PRINCIPLES_LOCK,
    ...roots().flatMap((r) => [path.join(r, 'principles.lock.json'), path.join(r, 'skills', 'principles.lock.json')])].filter(Boolean);
  for (const c of cands) {
    if (!fs.existsSync(c)) continue;
    try { return { path: c, ...JSON.parse(fs.readFileSync(c, 'utf8')) }; } catch { /* 坏 lock 当作没有 */ }
  }
  return null;
}
const SKIP = new Set(['node_modules', '.git', 'projects', 'todos', 'shell-snapshots', 'statsig', 'sessions', 'history', 'logs', 'sqlite']);
function walk(dir, depth, out) {
  if (depth < 0) return;
  let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    let isDir = e.isDirectory();
    if (!isDir && e.isSymbolicLink()) { try { isDir = fs.statSync(p).isDirectory(); } catch { /* broken link */ } }
    if (!isDir || SKIP.has(e.name)) continue;
    if (e.name.startsWith('principle-') && fs.existsSync(path.join(p, 'SKILL.md'))) out.push(p);
    else walk(p, depth - 1, out);
  }
}
function discover() {
  const found = new Map(); // id -> [{path, sha}]
  const seen = new Set();
  for (const r of roots()) {
    const dirs = []; walk(r, 9, dirs);
    for (const d of dirs) {
      const file = path.join(d, 'SKILL.md');
      let real; try { real = fs.realpathSync(file); } catch { continue; }
      if (seen.has(real)) continue; seen.add(real);
      const id = path.basename(d);
      if (!found.has(id)) found.set(id, []);
      found.get(id).push({ path: file, sha: sha(file) });
    }
  }
  const lock = loadLock(); // 有 lock 时，与 lock 一致的副本排在最前面，作为权威副本
  if (lock?.leaves) for (const [id, copies] of found) {
    const want = lock.leaves[id]?.sha;
    if (want) copies.sort((a, b) => (b.sha === want) - (a.sha === want));
  }
  return found;
}

// ---------- 读取回执：show 写、merge/verdict 查。永远写系统临时目录，不写仓库 ----------
const receiptsPath = () => path.join(tmpDir(), 'reads.jsonl');
function recordRead(id, sha_) {
  try {
    fs.mkdirSync(path.dirname(receiptsPath()), { recursive: true });
    fs.appendFileSync(receiptsPath(), JSON.stringify({ id, sha: sha_, ts: new Date().toISOString() }) + '\n');
    return true;
  } catch { return false; }
}
function readReceipts() { // null = 没有回执存储（沙箱只读等），此时 read 只能是自报
  try { return fs.readFileSync(receiptsPath(), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return null; }
}
const receiptFor = (rec, disc, id) => rec?.find((r) => r.id === id && (disc.get(id) ?? []).some((c) => c.sha === r.sha));

function cmdPrinciples() {
  const found = discover();
  const rows = [...found.entries()].sort().map(([id, c]) => ({
    id, class: CLASS_OF[id] ?? 'UNCLASSIFIED', sha: c[0].sha, path: c[0].path,
    copies: c.length, variants: new Set(c.map((x) => x.sha)).size,
  }));
  if (flag('json')) return console.log(JSON.stringify(rows, null, 2));
  for (const r of rows) {
    console.log(`${r.id.padEnd(52)} ${r.class.padEnd(12)} ${r.sha}  ${r.path}${r.variants > 1 ? `  (!${r.copies} copies differ in content, likely harness variants)` : ''}`);
  }
  const missing = Object.keys(CLASS_OF).filter((i) => !found.has(i));
  const extra = [...found.keys()].filter((i) => !CLASS_OF[i]);
  console.log(`\ninstalled ${found.size}; classification table ${Object.keys(CLASS_OF).length}.`);
  if (missing.length && found.size) console.log(`not found: ${missing.join(', ')}`);
  if (extra.length) console.log(`unclassified (new upstream leaf? read it, decide code/process, then update CLASSES here): ${extra.join(', ')}`);
  if (!found.size) console.log('no principle-* leaves found. Pass --root=<dir> (repeatable); without leaves every principle verdict stays `suspected`.');
}

function cmdShow() {
  if (!pos.length) die('show <principle-id...>');
  const found = discover();
  for (const raw of pos) {
    const id = pid(raw), c = found.get(id);
    if (!c) { console.log(`# ${id}: not installed\n`); continue; }
    console.log(`# ${id}  class=${CLASS_OF[id] ?? 'UNCLASSIFIED'}  sha=${c[0].sha}\n# ${c[0].path}\n`);
    console.log(fs.readFileSync(c[0].path, 'utf8'));
    if (!recordRead(id, c[0].sha)) console.error(`note: read receipt for ${id} not recorded (temp dir not writable); the read flag will stay self-reported`);
  }
}

function cmdDoctor() {
  let bad = 0;
  console.log(`node ${process.version}`);
  const found = discover();
  console.log(`principle leaves: ${found.size} installed`);
  if (!found.size) { console.log('  ✗ none found — every principle verdict degrades to suspected (set ENTROPY_PRINCIPLES_ROOT or pass --root=<dir>)'); bad++; }
  console.log(`searched roots that exist: ${roots().filter((r) => fs.existsSync(r)).join(', ') || '(none)'}`);
  const lock = loadLock();
  if (lock) {
    console.log(`lock: ${lock.path} (upstream ${lock.upstream ?? '?'} @ ${String(lock.commit ?? '?').slice(0, 10)})`);
    for (const [id, v] of Object.entries(lock.leaves ?? {})) {
      const copies = found.get(id);
      if (!copies) console.log(`  ! ${id}: in lock but not installed`);
      else if (!copies.some((c) => c.sha === v.sha)) { console.log(`  ✗ ${id}: installed content differs from lock (drift; run sync-principles --check)`); bad++; }
    }
  } else console.log('lock: none found (leaves are not pinned; run sync-principles to pin them)');
  const missing = Object.keys(CLASS_OF).filter((i) => !found.has(i));
  const extra = [...found.keys()].filter((i) => !CLASS_OF[i]);
  if (missing.length && found.size) console.log(`  ! in the classification table but not installed: ${missing.join(', ')}`);
  if (extra.length) { console.log(`  ✗ installed but unclassified: ${extra.join(', ')}`); bad++; }
  // 自查：本技能与相邻 reduce 技能的文档里引用的原则名必须真实存在于分类表
  const files = [];
  const scan = (d) => {
    for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) {
      const p = path.join(d, e.name);
      if (e.isDirectory() && !['evals', 'node_modules'].includes(e.name)) scan(p);
      else if (e.name.endsWith('.md')) files.push(p);
    }
  };
  scan(SKILL_DIR);
  for (const f of files) {
    const txt = fs.readFileSync(f, 'utf8');
    for (const m of txt.matchAll(/principle-[a-z][a-z-]*[a-z]/g)) {
      if (!CLASS_OF[m[0]] && !['principle-xxx', 'principle-id'].includes(m[0])) {
        console.log(`  ✗ ${path.relative(path.dirname(SKILL_DIR), f)} references unknown principle ${m[0]}`); bad++;
      }
    }
  }
  console.log(bad ? `\n${bad} problem(s)` : '\nok');
  process.exit(bad ? 1 : 0);
}

// ---------- ledger ----------
const ledgerPath = () => LEDGER();
const emptyLedger = () => ({ version: 1, audits: [], findings: [], dismissed: [] });
const hasObserved = (f) => (f.evidence ?? []).some((e) => e.kind === 'observed');

function normalizePrinciples(f, disc, warn, rec) {
  const out = [];
  for (const p of f.principles ?? []) {
    const id = pid(String(p.id ?? ''));
    if (!CLASS_OF[id]) { warn.push(`${f.key}: unknown principle ${id}, dropped (never invent a principle name)`); continue; }
    let verdict = VERDICT.includes(p.verdict) ? p.verdict : 'suspected';
    if (BAD.includes(verdict) && CLASS_OF[id] === 'process') { warn.push(`${f.key}: ${id} is a process principle and cannot be reported as a repo violation, dropped`); continue; }
    const installed = disc.get(id)?.[0];
    let read = p.read === true && !!installed, source = 'self-reported';
    const hit = receiptFor(rec, disc, id);
    if (read && rec) { // 有回执存储：必须真的 show 过
      if (hit) source = 'receipt'; else { read = false; warn.push(`${f.key}: ${id} claims read=true but no read receipt exists (run \`show ${id}\` first)`); }
    }
    if (BAD.includes(verdict) && !read) {
      warn.push(`${f.key}: ${id} judged ${verdict} without a verified read of the leaf / leaf not installed, downgraded to suspected`);
      verdict = 'suspected';
    }
    out.push({ id, verdict, why: p.why ?? '', read, ...(read ? { sha: (hit ?? installed).sha, read_source: source } : {}) });
  }
  return out;
}

// 证据核对：observed 必须能在仓库里对上（文件存在、行号不越界、符号在文件里），否则自动降为 inferred
function checkEvidence(repo, e) {
  if (!e.path) return null; // 命令输出类证据没有 path，跳过
  const abs = path.isAbsolute(e.path) ? e.path : path.join(repo, e.path);
  let txt; try { txt = fs.readFileSync(abs, 'utf8'); } catch { return 'file not found'; }
  if (Number.isInteger(e.line) && e.line > txt.split('\n').length) return `line ${e.line} is beyond end of file`;
  if (e.symbol) { const tail = String(e.symbol).split('.').pop(); if (tail && !txt.includes(tail)) return `symbol ${e.symbol} not found in file`; }
  return null;
}

function cmdMerge() {
  const lp = LEDGER(), ip = pos[0];
  if (!ip) die('merge <findings.json> [--ledger=...]   (findings.json = { meta, findings[] })');
  const L = fs.existsSync(lp) ? readJSON(lp) : emptyLedger();
  const inc = readJSON(ip), meta = inc.meta ?? {};
  const date = flag('date', meta.date ?? today());
  const disc = discover(), warn = [];
  const rec = readReceipts();
  if (!rec) warn.push('no read-receipt store available: principle `read` flags are self-reported (shown as read_source=self-reported)');
  const repo = path.resolve(flag('repo') ?? repoRoot()), verifyEv = !flag('no-verify-evidence');
  let evDowngraded = 0;
  const delta = { new: [], still_open: [], regressed: [], skipped_dismissed: [], refuted: [], rejected: [], unmatched: [] };
  const alias = Object.fromEntries((flags.same ?? []).map((s) => s.split('>').reverse())); // --same=OLD>NEW → NEW:OLD
  const byKey = new Map(L.findings.map((f) => [f.key, f]));
  const dismissed = new Map((L.dismissed ??= []).map((d) => [d.key, d]));
  const seen = new Set();
  let n = Math.max(0, ...L.findings.map((f) => +f.id.slice(4)));

  for (const f of inc.findings ?? []) {
    const miss = ['key', 'signal', 'title'].filter((k) => !f[k]);
    if (miss.length || !SEVERITY.includes(f.severity) || !Array.isArray(f.evidence) || !f.evidence.length) {
      delta.rejected.push(f.key ?? f.title ?? '(no key)');
      warn.push(`rejected ${f.key ?? f.title}: missing ${miss.join('/') || 'severity or evidence'}`); continue;
    }
    if (f.verified === false) {
      dismissed.set(f.key, { key: f.key, reason: f.verify_reason ?? 'refuted by verifier', date });
      delta.refuted.push(f.key); continue;
    }
    if (dismissed.has(f.key)) { delta.skipped_dismissed.push(f.key); continue; }
    if (verifyEv) for (const e of f.evidence) {
      if (e.kind !== 'observed') continue;
      const why = checkEvidence(repo, e);
      if (why) { e.kind = 'inferred'; e.note = `${e.note ? e.note + ' ' : ''}[auto-downgraded to inferred: ${why}]`; evDowngraded++; warn.push(`${f.key}: evidence ${e.path}${e.line ? ':' + e.line : ''} ${why}, downgraded to inferred`); }
    }
    if (!hasObserved(f) && ['P0', 'P1'].includes(f.severity)) { warn.push(`${f.key}: inferred evidence only, ${f.severity} capped at P2`); f.severity = 'P2'; }
    const principles = normalizePrinciples(f, disc, warn, rec);
    const key = alias[f.key] ?? f.key;
    const old = byKey.get(key);
    const common = {
      signal: f.signal, title: f.title, severity: f.severity, confidence: f.confidence ?? 'medium',
      evidence: f.evidence, affects: f.affects ?? {}, root_cause: f.root_cause ?? '', principles,
      brief: f.brief ?? {}, last_seen: date,
    };
    if (old) {
      if (old.key !== f.key) { // --same 命中：把台账里的键迁移到新键，下一轮不用再带 --same
        byKey.delete(old.key); (old.history ??= []).push({ date, event: `rekey ${old.key} -> ${f.key}` }); old.key = f.key; byKey.set(f.key, old);
      }
      seen.add(old.key);
      const regress = old.status === 'resolved';
      Object.assign(old, common, { verified: f.verified ?? old.verified ?? null });
      if (regress) { old.status = 'open'; delete old.resolved_at; (old.history ??= []).push({ date, event: 'regressed' }); delta.regressed.push(old.id); }
      else delta.still_open.push(old.id);
    } else {
      const id = `ENT-${String(++n).padStart(3, '0')}`;
      const nf = { id, key, status: 'open', verified: f.verified ?? null, first_seen: date, ...common, history: [{ date, event: 'new' }] };
      L.findings.push(nf); byKey.set(key, nf); seen.add(key); delta.new.push(id);
    }
  }
  L.dismissed = [...dismissed.values()];
  const failed = Object.entries(meta.hunters ?? {}).filter(([, v]) => v !== 'ok').map(([k]) => k);
  const wholeScope = !meta.scope || /^(全仓|whole|\.)/i.test(String(meta.scope));
  const partial_reasons = [
    ...(failed.length ? [`hunters not completed: ${failed.join(', ')}`] : []),
    ...(['quick', 'scoped'].includes(meta.mode) ? [`mode=${meta.mode}`] : []),
    ...(meta.tier === 'S' ? ['tier S: inline, subset of signals only'] : []),
    ...(!wholeScope ? [`scope: ${meta.scope}`] : []),
    ...((meta.not_inspected ?? []).length ? ['not_inspected is non-empty'] : []),
  ];
  const partial = partial_reasons.length > 0;
  for (const f of L.findings) if (LIVE.includes(f.status) && !seen.has(f.key)) delta.unmatched.push(f.id);
  const refs = new Set(L.findings.flatMap((f) => f.principles.map((p) => p.id)));
  L.audits.push({
    date, mode: meta.mode ?? 'full', head: meta.head ?? null, dirty: meta.dirty ?? null, scope: meta.scope ?? null,
    tier: meta.tier ?? null, lens: meta.lens ?? [], hunters: meta.hunters ?? {}, probes: meta.probes ?? [], not_inspected: meta.not_inspected ?? [], partial, partial_reasons, host_degraded: meta.host_degraded ?? [], evidence_downgraded: evDowngraded,
    principles_sha: Object.fromEntries([...refs].filter((i) => disc.get(i)).map((i) => [i, disc.get(i)[0].sha])),
    delta,
  });
  writeJSON(lp, L);
  console.log(JSON.stringify({ ledger: lp, ...delta, partial, partial_reasons, failed_hunters: failed, evidence_downgraded: evDowngraded }, null, 2));
  if (delta.unmatched.length) console.log(`\n! ${delta.unmatched.length} earlier finding(s) not matched this round: they are never auto-resolved. Open each file, spot-check, then run set ENT-xxx status=resolved; if only the key changed, re-run merge with --same=oldkey>newkey.`);
  for (const w of warn) console.log(`warn: ${w}`);
}

function cmdValidate() {
  const L = readJSON(ledgerPath()), disc = discover();
  const errs = [], warns = [], ids = new Set(), keys = new Set();
  if (L.version !== 1) errs.push('version must be 1');
  for (const f of L.findings ?? []) {
    const t = f.id ?? f.key;
    if (!/^ENT-\d{3,}$/.test(f.id ?? '')) errs.push(`${t}: malformed id`);
    if (ids.has(f.id)) errs.push(`${t}: duplicate id`);
    ids.add(f.id);
    if (keys.has(f.key)) errs.push(`${t}: duplicate key`);
    keys.add(f.key);
    if (/:\d+(\b|$)|line\d+/i.test(f.key ?? '')) warns.push(`${t}: key looks like it carries a line number; use a stable root-cause slug`);
    if (!SEVERITY.includes(f.severity)) errs.push(`${t}: invalid severity`);
    if (!STATUS.includes(f.status)) errs.push(`${t}: invalid status`);
    if (['P0', 'P1'].includes(f.severity) && !hasObserved(f)) errs.push(`${t}: ${f.severity} needs at least one observed evidence entry`);
    if (['P0', 'P1'].includes(f.severity) && f.status !== 'resolved' && f.verified == null) warns.push(`${t}: ${f.severity} not independently verified (verified=null); the report must mark it unverified`);
    if (!/^B/.test(f.signal) && ['open', 'in-progress'].includes(f.status) && ['P0', 'P1', 'P2'].includes(f.severity) && !f.brief?.canonical_owner) warns.push(`${t}: missing brief.canonical_owner, so reduce cannot pick it up`);
    if (!/^B/.test(f.signal) && ['open', 'in-progress'].includes(f.status) && ['P0', 'P1', 'P2'].includes(f.severity) && !f.brief?.benefit) warns.push(`${t}: missing brief.benefit (UX/DX/AX: what the reader no longer has to know, with a checkable fact); without it the change cannot be justified or reverted by the reader-load check`);
    if (['blocked', 'accepted'].includes(f.status) && !f.note) errs.push(`${t}: ${f.status} requires a note (reason / owner / exit condition)`);
    if (f.status === 'resolved' && !f.commit) warns.push(`${t}: resolved but no commit recorded`);
    const bad = (f.principles ?? []).filter((p) => BAD.includes(p.verdict));
    if (bad.length > 3) warns.push(`${t}: ${bad.length} violated principles; keep only the ≤3 that actually change the decision`);
    for (const p of f.principles ?? []) {
      if (!CLASS_OF[p.id]) { errs.push(`${t}: unknown principle ${p.id}`); continue; }
      if (!VERDICT.includes(p.verdict)) errs.push(`${t}: ${p.id} invalid verdict`);
      if (BAD.includes(p.verdict)) {
        if (CLASS_OF[p.id] === 'process') errs.push(`${t}: ${p.id} is a process principle and cannot be judged ${p.verdict}`);
        if (p.read_source === 'self-reported') warns.push(`${t}: ${p.id} read flag is self-reported (no read receipt at merge time)`);
        if (!p.read || !p.sha) errs.push(`${t}: ${p.id} judged ${p.verdict} without read/sha (a violation needs the leaf read)`);
        if (f.status === 'resolved') errs.push(`${t}: resolved but ${p.id} is still ${p.verdict} — flip it with the verdict command and give new evidence`);
      }
      const inst = disc.get(p.id);
      if (p.sha && inst && !inst.some((c) => c.sha === p.sha)) warns.push(`${t}: ${p.id} leaf content changed since the audit; re-check this verdict`);
    }
  }
  for (const e of errs) console.log(`✗ ${e}`);
  for (const w of warns) console.log(`! ${w}`);
  console.log(`\n${(L.findings ?? []).length} finding(s); ${errs.length} error(s), ${warns.length} warning(s)`);
  process.exit(errs.length ? 1 : 0);
}

const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
function cmdReport() {
  const L = readJSON(ledgerPath());
  const A = L.audits.at(-1) ?? {}, F = L.findings;
  const live = F.filter((f) => LIVE.includes(f.status));
  const adj = live.filter((f) => /^B/.test(f.signal));
  const ent = live.filter((f) => !/^B/.test(f.signal));
  const wd = workDir();
  const out = [];
  out.push('# Codebase Entropy Audit Report', '', '> Generated by `entropy.mjs report` from ledger.json; do not edit by hand — change the ledger, then regenerate.', '',
    `- Last audit: ${A.date ?? '-'} · tier ${A.tier ?? A.mode ?? '-'} · HEAD \`${A.head ?? '-'}\`${A.dirty ? ' (uncommitted changes in the working tree)' : ''}`,
    `- Scope: ${A.scope ?? 'whole repo'}${A.partial ? ' · **partial coverage** (quick / scoped / a hunter failed; unmatched earlier findings are not resolved)' : ''}`, '');
  out.push('## Summary', '', '| Severity | open | in-progress | blocked | accepted | resolved |', '|---|---|---|---|---|---|');
  for (const s of SEVERITY) out.push(`| ${s} | ${STATUS.map((st) => F.filter((f) => f.severity === s && f.status === st).length).join(' | ')} |`);
  out.push('', '## Principle verdict matrix (unresolved only)', '', 'Only verdicts that changed a decision; `suspected` = on topic but the leaf was not read, not a confirmed violation.', '',
    '| Principle | violated | at-risk | suspected | ENT |', '|---|---|---|---|---|');
  const m = new Map();
  for (const f of ent) for (const p of f.principles ?? []) {
    if (!['violated', 'at-risk', 'suspected'].includes(p.verdict)) continue;
    const r = m.get(p.id) ?? { violated: 0, 'at-risk': 0, suspected: 0, ids: [] };
    r[p.verdict]++; r.ids.push(f.id); m.set(p.id, r);
  }
  for (const [id, r] of [...m].sort((a, b) => (b[1].violated - a[1].violated) || (b[1]['at-risk'] - a[1]['at-risk']))) {
    out.push(`| ${id} | ${r.violated} | ${r['at-risk']} | ${r.suspected} | ${[...new Set(r.ids)].join(', ')} |`);
  }
  if (!m.size) out.push('| (none) | | | | |');
  out.push('', '## Open items', '', '| ID | Sev | Signal | Title | violated principles | Verified | Contract risk | Status |', '|---|---|---|---|---|---|---|---|');
  const order = (f) => SEVERITY.indexOf(f.severity) * 10 + (f.status === 'blocked' ? 5 : 0);
  for (const f of [...ent].sort((a, b) => order(a) - order(b) || a.id.localeCompare(b.id))) {
    const v = (f.principles ?? []).filter((p) => p.verdict === 'violated').map((p) => p.id.replace('principle-', '')).join(', ');
    out.push(`| ${f.id} | ${f.severity} | ${f.signal} | ${esc(f.title)} | ${esc(v) || '—'} | ${f.verified === true ? 'verified' : f.verified === false ? 'refuted' : 'unverified'} | ${f.affects?.contracts ?? 'unknown'} | ${f.status} |`);
  }
  if (!ent.length) out.push('| (none) | | | | | | | |');
  if (adj.length) {
    out.push('', '## Adjacent issues (not entropy; from --lens=bugs, reduce never picks them up)', '', '| ID | Sev | Signal | Title | Verified | Status |', '|---|---|---|---|---|---|');
    for (const f of adj) out.push(`| ${f.id} | ${f.severity} | ${f.signal} | ${esc(f.title)} | ${f.verified === true ? 'verified' : 'unverified'} | ${f.status} |`);
  }
  const d = A.delta ?? {};
  out.push('', '## Changes this round', '', `new ${d.new?.length ?? 0} · still open ${d.still_open?.length ?? 0} · regressed ${d.regressed?.length ?? 0} · refuted ${d.refuted?.length ?? 0} · skipped (already dismissed) ${d.skipped_dismissed?.length ?? 0} · rejected ${d.rejected?.length ?? 0}`);
  if (d.regressed?.length) out.push('', `**Regressed**: ${d.regressed.join(', ')}`);
  if (d.unmatched?.length) out.push('', `**Earlier findings not matched (spot-check them; never auto-resolved)**: ${d.unmatched.join(', ')}`);
  out.push('', '## Coverage and degradation', '');
  if (A.partial_reasons?.length) out.push(`- Partial coverage because: ${A.partial_reasons.join('; ')}`);
  if (A.host_degraded?.length) out.push(`- Host capability degradation: ${A.host_degraded.join('; ')}`);
  if (A.evidence_downgraded) out.push(`- ${A.evidence_downgraded} evidence item(s) could not be matched in the repo and were downgraded to inferred`);
  const hs = Object.entries(A.hunters ?? {});
  out.push(hs.length ? hs.map(([k, v]) => `- ${k}: ${v === 'ok' ? 'ok' : `**not completed (${v}) — not the same as zero findings**`}`).join('\n') : '- inline, no parallel hunters');
  if (A.probes?.length) out.push('', `Deterministic probes: ${A.probes.join('; ')}`);
  if (A.not_inspected?.length) out.push('', `Not inspected: ${A.not_inspected.join('; ')}`);
  const un = live.filter((f) => ['P0', 'P1'].includes(f.severity) && f.verified == null);
  if (un.length) out.push('', `**P0/P1 not independently verified**: ${un.map((f) => f.id).join(', ')}`);
  const bl = live.filter((f) => ['blocked', 'accepted'].includes(f.status));
  if (bl.length) { out.push('', '## Blocked / accepted', ''); for (const f of bl) out.push(`- ${f.id} [${f.status}] ${esc(f.title)} — ${esc(f.note)}`); }
  if (L.dismissed?.length) out.push('', `Dismissed (never re-reported in later audits): ${L.dismissed.length}`);
  const text = out.join('\n') + '\n';
  const o = flag('out');
  if (o) { fs.mkdirSync(path.dirname(o), { recursive: true }); fs.writeFileSync(o, text); console.log(`written ${o}`); } else process.stdout.write(text);
}

function cmdNext() {
  const L = readJSON(ledgerPath());
  const ok = L.findings.filter((f) => f.status === 'open' && !/^B/.test(f.signal) && f.verified !== false
    && (!['P0', 'P1'].includes(f.severity) || f.verified === true)
    && ['none', 'internal'].includes(f.affects?.contracts) && f.brief?.canonical_owner);
  ok.sort((a, b) => SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity)
    || ['high', 'medium', 'low'].indexOf(a.confidence) - ['high', 'medium', 'low'].indexOf(b.confidence) || a.id.localeCompare(b.id));
  if (!ok.length) return console.log('nothing can be picked up automatically (needs: open, P0/P1 verified, contract risk none/internal, canonical_owner present).');
  console.log(JSON.stringify(ok[0], null, 2));
}

function findOne(L, id) { const f = L.findings.find((x) => x.id === id); if (!f) die(`no such finding ${id}`); return f; }
function cmdSet() {
  const lp = LEDGER(); const L = readJSON(lp);
  const f = findOne(L, pos[0]);
  const date = flag('date', today());
  for (const kv of pos.slice(1)) {
    const i = kv.indexOf('='); if (i < 0) die(`arguments must be k=v: ${kv}`);
    const k = kv.slice(0, i), v = kv.slice(i + 1);
    if (!['status', 'note', 'commit', 'severity', 'verified', 'worktree'].includes(k)) die(`field ${k} cannot be set here`);
    if (k === 'status' && !STATUS.includes(v)) die(`invalid status: ${v}`);
    if (k === 'severity' && !SEVERITY.includes(v)) die(`invalid severity: ${v}`);
    f[k] = k === 'verified' ? (v === 'null' ? null : v === 'true') : v;
    (f.history ??= []).push({ date, event: `${k}=${v}` });
  }
  if (f.status === 'resolved') f.resolved_at = date;
  writeJSON(lp, L); console.log(`${f.id} updated`);
}
function cmdVerdict() {
  const lp = LEDGER(); const L = readJSON(lp);
  const f = findOne(L, pos[0]); const id = pid(pos[1] ?? ''), v = pos[2];
  if (!VERDICT.includes(v)) die(`verdict must be one of ${VERDICT.join('|')}`);
  if (!CLASS_OF[id]) die(`unknown principle ${id}`);
  if (!flag('why')) die('--why=<new evidence / reason> is required');
  const inst = discover().get(id)?.[0];
  if (BAD.includes(v) && (!flag('read') || !inst || CLASS_OF[id] === 'process')) die('violated/at-risk requires --read, an installed leaf, and a code-class principle');
  const rec = readReceipts(), hit = receiptFor(rec, discover(), id);
  if (BAD.includes(v) && rec && !hit) die(`no read receipt for ${id}: run \`show ${id}\` first`);
  let p = f.principles.find((x) => x.id === id);
  if (!p) f.principles.push((p = { id }));
  Object.assign(p, { verdict: v, why: flag('why'), read: !!inst, ...(inst ? { sha: (hit ?? inst).sha, read_source: hit ? 'receipt' : 'self-reported' } : {}) });
  (f.history ??= []).push({ date: flag('date', today()), event: `${id}→${v}` });
  writeJSON(lp, L); console.log(`${f.id} ${id} → ${v}`);
}
function cmdDismiss() {
  const lp = LEDGER(); const L = fs.existsSync(lp) ? readJSON(lp) : emptyLedger();
  if (!pos[0] || !flag('reason')) die('dismiss <key> --reason=<why this is not entropy> [--ledger=...]');
  (L.dismissed ??= []).push({ key: pos[0], reason: flag('reason'), date: today() });
  writeJSON(lp, L); console.log('dismissal recorded');
}

// ---------- where / save ----------
function cmdWhere() {
  const w = workDir();
  console.log(JSON.stringify({ root: repoRoot(), dir: w.dir, ledger: LEDGER(), persistent: w.persistent }, null, 2));
}
function cmdSave() {
  const src = LEDGER();
  if (!fs.existsSync(src)) die('no ledger to save yet (run an audit first)');
  const w = workDir();
  const out = path.resolve(flag('dir', w.persistent ? w.dir : path.join(repoRoot(), '.entropy')));
  fs.mkdirSync(out, { recursive: true });
  const dst = path.join(out, 'ledger.json');
  if (path.resolve(src) !== path.resolve(dst)) fs.copyFileSync(src, dst);
  flags.ledger = [dst]; flags.out = [path.join(out, 'report.md')];
  cmdReport();
  console.log(`saved to ${out}. The ledger holds evidence locations and verdict notes only; committing it is your call (gitignore it if you do not want it tracked). This directory becomes the default ledger from now on.`);
}

// ---------- plan：用 tokei 量规模，出分档审查计划（只读，不写任何文件） ----------
// 档位阈值是默认启发式，不是测量结果；改这里就是改档位（tiers.md 只描述语义，不写数字）。
const TIERS = {
  S: { name: 'quick', max: 15000, workers: 'none (inline in the main thread)', signals: 'S01–S05, S10, S11, S16–S18, S21', verify: 'none, everything stays unverified', cover: 'largest modules by code size + probe leads, no full coverage', out: '≤10 items in the conversation' },
  M: { name: 'standard', max: 150000, workers: '4 read-only hunters in parallel + 1 verifier per P0/P1 candidate', signals: 'S01–S21', verify: 'P0/P1 independently verified', cover: 'repo-wide search + close reading of the modules the probes point at', out: 'conversation + temporary ledger' },
  L: { name: 'deep', max: Infinity, workers: '≤6 scouts mapping slices + 4 hunters (plus H5 on request) + verifiers', signals: 'S01–S21 (plus the B lens on request)', verify: 'P0–P2 independently verified', cover: 'close reading by slice, plus an inspected / not-inspected coverage list', out: 'conversation + temporary ledger + coverage list' },
};
const DATA_LANGS = new Set(['Markdown', 'Plain Text', 'JSON', 'YAML', 'TOML', 'SVG', 'CSV', 'XML', 'INI', 'Properties', 'Lockfile', 'Ignore', 'Autoconf']);
const TOKEI_EXCLUDES = ['node_modules', 'vendor', 'dist', 'build', 'target', '.next', 'coverage', '*.min.js', '*.lock', 'package-lock.json',
  'pnpm-lock.yaml', '*.pb.go', '*.pb.ts', '*_gen.go', '*.gen.ts', '*.generated.*', '*.d.ts', '*.snap'];
const EXT_LANG = { go: 'Go', ts: 'TypeScript', tsx: 'TSX', js: 'JavaScript', jsx: 'JSX', mjs: 'JavaScript', cjs: 'JavaScript', py: 'Python',
  java: 'Java', kt: 'Kotlin', rs: 'Rust', c: 'C', h: 'C Header', cpp: 'C++', cs: 'C#', rb: 'Ruby', php: 'PHP', swift: 'Swift', vue: 'Vue',
  svelte: 'Svelte', sh: 'Shell', sql: 'SQL', css: 'CSS', scss: 'Sass', html: 'HTML', dart: 'Dart', lua: 'Lua' };
const have = (cmd) => { const r = spawnSync(cmd === 'tokei' ? (flag('tokei') ?? process.env.TOKEI ?? 'tokei') : cmd, ['--version'], { stdio: 'ignore' }); return !r.error && r.status === 0; };

function listFiles(dir) {
  try {
    return execSync('git ls-files -z', { cwd: dir, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).toString().split('\0').filter(Boolean);
  } catch { /* 非 git 目录 */ }
  const out = [];
  const go = (d, rel, depth) => {
    if (depth > 12) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (['node_modules', '.git', 'vendor', 'dist', 'build', 'target'].includes(e.name)) continue;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) go(path.join(d, e.name), r, depth + 1); else out.push(r);
    }
  };
  go(dir, '', 0);
  return out;
}

function measure(scopeAbs, paths) { // paths: 只量这些文件（diff 范围）；缺省量整个目录
  const bin = flag('tokei') ?? process.env.TOKEI ?? 'tokei';
  const args = ['-o', 'json', ...TOKEI_EXCLUDES.flatMap((e) => ['-e', e]), ...(paths ? (paths.length ? paths : ['__no_such_path__']) : ['.'])];
  const r = spawnSync(bin, args, { cwd: scopeAbs, maxBuffer: 1 << 29 });
  if (!r.error && r.status === 0) {
    try {
      const d = JSON.parse(r.stdout.toString());
      const files = [];
      for (const [lang, v] of Object.entries(d)) {
        if (lang === 'Total') continue;
        for (const x of v.reports ?? []) files.push({ path: String(x.name).replace(/^\.[\\/]/, '').replace(/\\/g, '/'), lang, code: x.stats?.code ?? x.code ?? 0 });
      }
      const ver = (spawnSync(bin, ['--version']).stdout?.toString().trim() ?? 'tokei').split(' compiled')[0];
      return { source: ver, files };
    } catch { /* 落到 fallback */ }
  }
  const files = [];
  for (const f of (paths ?? listFiles(scopeAbs))) {
    const lang = EXT_LANG[path.extname(f).slice(1).toLowerCase()];
    if (!lang || /(\.min\.|\.d\.ts$|\.pb\.|_gen\.go$|\.generated\.)/.test(f)) continue;
    try { files.push({ path: f, lang, code: fs.readFileSync(path.join(scopeAbs, f), 'utf8').split('\n').filter((l) => l.trim()).length }); } catch { /* 跳过 */ }
  }
  return { source: 'fallback (tokei not found: counts non-empty lines per extension, comments included, so it is an upper bound; install tokei for a tighter number)', files };
}

const MONO = new Set(['packages', 'apps', 'services', 'libs', 'lib', 'backend', 'frontend', 'internal', 'pkg', 'cmd', 'crates', 'modules', 'src', 'server', 'client', 'web', 'api']);
function groupModules(files, total) {
  const pref = new Map();
  for (const f of files) {
    const dirs = f.path.split('/').slice(0, -1);
    for (let d = 1; d <= Math.min(3, dirs.length); d++) { const k = dirs.slice(0, d).join('/'); pref.set(k, (pref.get(k) ?? 0) + f.code); }
  }
  const mods = new Map();
  for (const f of files) {
    const dirs = f.path.split('/').slice(0, -1);
    let k = '.';
    if (dirs.length) {
      let d = MONO.has(dirs[0]) ? Math.min(2, dirs.length) : 1;
      k = dirs.slice(0, d).join('/');
      while ((pref.get(k) ?? 0) > 0.4 * total && d < Math.min(3, dirs.length)) { d++; k = dirs.slice(0, d).join('/'); }
    }
    const m = mods.get(k) ?? { module: k, files: 0, code: 0, langs: {} };
    m.files++; m.code += f.code; m.langs[f.lang] = (m.langs[f.lang] ?? 0) + f.code; mods.set(k, m);
  }
  return [...mods.values()].map((m) => ({ ...m, top_lang: Object.entries(m.langs).sort((a, b) => b[1] - a[1])[0][0] })).sort((a, b) => b.code - a.code);
}

function detectStacks(scopeAbs) {
  const names = listFiles(scopeAbs);
  const by = (re) => names.filter((n) => re.test(n.split('/').pop())).slice(0, 30);
  const read = (n) => { try { return fs.readFileSync(path.join(scopeAbs, n), 'utf8'); } catch { return ''; } };
  const hit = (txt, keys) => keys.filter((k) => txt.includes(k));
  const out = [];
  const gomods = by(/^go\.mod$/);
  if (gomods.length) out.push(`go: ${[...new Set(hit(gomods.map(read).join('\n'), ['labstack/echo', 'gin-gonic', 'google.golang.org/grpc', 'gorm.io', 'hibiken/asynq', 'cloudwego/eino', 'danielgtaylor/huma', 'go-redis', 'sqlc', 'entgo.io']))].join(', ') || 'standard library'}`);
  const pkgs = by(/^package\.json$/);
  if (pkgs.length) {
    const txt = pkgs.map(read).join('\n');
    out.push(`typescript/node: ${hit(txt, ['"react"', '"vue"', '"svelte"', '"next"', '"vite"', '"fastify"', '@nestjs/core', '"express"', '"hono"', 'drizzle-orm', '"prisma"', '"zod"', '@orpc', '@tanstack', '"antd"', '"zustand"', 'tailwindcss']).map((k) => k.replace(/"/g, '')).join(', ') || '(no known framework)'}`);
  }
  const poms = [...by(/^pom\.xml$/), ...by(/^build\.gradle(\.kts)?$/)];
  if (poms.length) out.push(`java: ${hit(poms.map(read).join('\n'), ['spring-boot', 'mybatis', 'hibernate']).join(', ') || 'maven/gradle'}`);
  const pys = [...by(/^pyproject\.toml$/), ...by(/^requirements.*\.txt$/)];
  if (pys.length) out.push(`python: ${hit(pys.map(read).join('\n').toLowerCase(), ['fastapi', 'pydantic', 'django', 'flask', 'sqlalchemy']).join(', ') || '(no known framework)'}`);
  const carg = by(/^Cargo\.toml$/);
  if (carg.length) out.push(`rust: ${hit(carg.map(read).join('\n'), ['axum', 'actix', 'serde', 'tokio']).join(', ') || 'cargo'}`);
  const mono = [['pnpm-workspace.yaml', 'pnpm'], ['turbo.json', 'turborepo'], ['go.work', 'go.work'], ['mise.toml', 'mise'], ['nx.json', 'nx']].filter(([f]) => names.some((n) => n.split('/').pop() === f)).map(([, l]) => l);
  if (mono.length) out.push(`monorepo/toolchain: ${mono.join(', ')}`);
  return out;
}

// ---------- 范围解析：changed（未提交）| branch（当前分支相对基线）| auto | <目录> ----------
// 范围只限定"改哪里"，不限定"查哪里"：调用方、引用、契约仍要全仓检索。
const git = (args, cwd) => { const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }); return r.status === 0 ? r.stdout : null; };
const nul = (s_) => (s_ ?? '').split('\0').filter(Boolean);
const NOT_SOURCE = /^(\.entropy|docs\/entropy)\//;
function baseRef(root) {
  const head = git(['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD'], root)?.trim();
  for (const c of [flag('base'), head, 'origin/main', 'origin/master', 'main', 'master', 'develop']) {
    if (c && c !== true && git(['rev-parse', '--verify', '--quiet', c], root) !== null) return c;
  }
  return null;
}
function changedFiles(root) { // 已跟踪的改动（暂存+未暂存）+ 未跟踪文件；已删除的不算
  const all = [...nul(git(['diff', 'HEAD', '--name-only', '--diff-filter=d', '-z'], root)), ...nul(git(['ls-files', '--others', '--exclude-standard', '-z'], root))];
  return [...new Set(all)].filter((f) => !NOT_SOURCE.test(f) && fs.existsSync(path.join(root, f)));
}
function branchFiles(root) {
  const base = baseRef(root);
  if (!base) return { base: null, files: [] };
  const mb = git(['merge-base', 'HEAD', base], root)?.trim();
  if (!mb) return { base, files: [] };
  const files = nul(git(['diff', '--name-only', '--diff-filter=d', '-z', `${mb}..HEAD`], root)).filter((f) => !NOT_SOURCE.test(f) && fs.existsSync(path.join(root, f)));
  return { base, files };
}
function resolveScope(root) {
  const sc = pos[0] ?? flag('scope');
  if (sc === 'changed') return { kind: 'changed', files: changedFiles(root) };
  if (sc === 'branch') { const b = branchFiles(root); return { kind: 'branch', base: b.base, files: b.files }; }
  if (sc === 'auto') {
    const c = changedFiles(root);
    if (c.length) return { kind: 'changed', auto: true, files: c };
    const b = branchFiles(root);
    if (b.files.length) return { kind: 'branch', auto: true, base: b.base, files: b.files };
    return { kind: 'repo', auto: true, files: null };
  }
  return { kind: sc && sc !== true ? 'dir' : 'repo', sc: sc === true ? undefined : sc, files: null };
}

function planData() {
  const root = repoRoot();
  const R = resolveScope(root);
  const sc = R.sc;
  let scopeAbs = root, rel = '', m;
  if (R.files) m = measure(root, R.files);
  else {
    scopeAbs = !sc ? root : path.isAbsolute(sc) ? sc : pos[0] ? path.resolve(sc) : path.resolve(root, sc); // 位置参数按 cwd 解析，--scope 按仓库根解析
    rel = path.relative(root, scopeAbs).replace(/\\/g, '/');
    m = measure(scopeAbs);
  }
  const files = m.files.map((f) => ({ ...f, path: rel ? `${rel}/${f.path}` : f.path })).filter((f) => !DATA_LANGS.has(f.lang));
  const total = files.reduce((a, f) => a + f.code, 0);
  const langs = {};
  for (const f of files) langs[f.lang] = (langs[f.lang] ?? 0) + f.code;
  const mods = groupModules(files, total);
  const recommended = flag('tier') ?? (total <= TIERS.S.max ? 'S' : total <= TIERS.M.max ? 'M' : 'L');
  const slices = Array.from({ length: Math.min(6, Math.max(1, mods.length)) }, () => ({ code: 0, modules: [] }));
  for (const mo of mods) { const s = slices.reduce((a, b) => (a.code <= b.code ? a : b)); s.code += mo.code; s.modules.push(mo.module); }
  const stacks = detectStacks(scopeAbs);
  const want = ['tokei', 'rg', 'git', 'node', 'npx'];
  if (stacks.some((s) => s.startsWith('go'))) want.push('go', 'staticcheck', 'deadcode', 'golangci-lint');
  if (stacks.some((s) => s.startsWith('typescript'))) want.push('pnpm');
  if (stacks.some((s) => s.startsWith('python'))) want.push('python3', 'vulture', 'ruff');
  if (stacks.some((s) => s.startsWith('java'))) want.push('mvn');
  if (stacks.some((s) => s.startsWith('rust'))) want.push('cargo');
  const probes = Object.fromEntries(want.map((c) => [c, have(c)]));
  const diffScope = R.files ? { kind: R.kind, auto: !!R.auto, base: R.base ?? null, files: R.files.length, non_source: R.files.length - files.length, list: R.files.slice(0, 40) } : null;
  const tidy = R.kind === 'repo' ? { ok: false, reason: 'whole project: pick one module with --scope=<dir> (or choose a tier) instead of changing everything at once' }
    : R.files && !R.files.length ? { ok: false, reason: R.kind === 'branch' && !R.base ? 'no base branch found (use --base=<ref>)' : 'nothing in scope' }
    : recommended === 'L' ? { ok: false, reason: 'scope is large (tier L): choose a tier or narrow it with --scope=<dir>' }
    : { ok: true, reason: R.kind === 'changed' ? 'edit in place after `snapshot`; do not auto-commit' : 'one commit per unit' };
  return {
    root, scope: R.files ? R.kind : (rel || '.'), diff_scope: diffScope, tidy, measured_by: m.source, source_code_lines: total, files: files.length,
    languages: Object.entries(langs).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([l, c]) => ({ lang: l, code: c, pct: Math.round((c / (total || 1)) * 100) })),
    stacks, modules: mods.slice(0, 12), large_files: files.filter((f) => f.code >= 1000).sort((a, b) => b.code - a.code).slice(0, 10),
    probes, recommended, slices: recommended === 'L' ? slices : undefined,
  };
}

function cmdPlan() {
  const P = planData();
  if (flag('json')) return console.log(JSON.stringify({ ...P, tiers: TIERS }, null, 2));
  const n = (x) => x.toLocaleString('en-US');
  const o = [];
  o.push('# Audit plan (read-only · not started · nothing written)', '',
    `- Target: \`${P.root}\`${P.diff_scope ? '' : P.scope !== '.' ? ` · scope \`${P.scope}\`` : ''}`,
    ...(P.diff_scope ? [`- Scope: **${P.diff_scope.kind === 'changed' ? 'uncommitted changes' : `current branch vs \`${P.diff_scope.base ?? '?'}\``}**${P.diff_scope.auto ? ' (auto-picked)' : ''} — ${P.diff_scope.files} file(s)${P.diff_scope.non_source ? `, ${P.diff_scope.non_source} non-source` : ''}. Scope limits where you *change*, not where you *look*: callers and references are still searched repo-wide.`, ...P.diff_scope.list.slice(0, 15).map((f) => `  - \`${f}\``)] : []),
    `- Size: **${n(P.source_code_lines)}** source lines / ${P.files} files (docs and data files excluded; measured by: ${P.measured_by})`,
    `- Languages: ${P.languages.map((l) => `${l.lang} ${l.pct}%`).join(' · ') || '—'}`,
    `- Stacks: ${P.stacks.join(' | ') || 'none detected (audit with the generic signals)'}`,
    `- Probes: ${Object.entries(P.probes).map(([k, v]) => `${v ? '✓' : '✗'} ${k}`).join(' ')}`, '');
  o.push('## Modules (by code size)', '', '| Module | Files | Code lines | Main language |', '|---|---|---|---|');
  for (const mo of P.modules) o.push(`| ${mo.module} | ${mo.files} | ${n(mo.code)} | ${mo.top_lang} |`);
  if (P.large_files.length) {
    o.push('', '## Large-file candidates (code lines ≥1000; a proxy for S14, not a conclusion)', '');
    for (const f of P.large_files) o.push(`- \`${f.path}\` ${n(f.code)}`);
  }
  o.push('', '## Tiers', '', '| | S quick | M standard | L deep |', '|---|---|---|---|',
    `| Applies by default | ≤${n(TIERS.S.max)} lines | ≤${n(TIERS.M.max)} lines | >${n(TIERS.M.max)} lines |`,
    ...[['Execution', 'workers'], ['Signals', 'signals'], ['Verification', 'verify'], ['Coverage', 'cover'], ['Output', 'out']].map(([h, k]) => `| ${h} | ${TIERS.S[k]} | ${TIERS.M[k]} | ${TIERS.L[k]} |`));
  o.push('', `**Recommended: ${P.recommended} ${TIERS[P.recommended].name}** (${n(P.source_code_lines)} source lines; the thresholds are default heuristics, not measurements).`);
  if (P.slices) { o.push('', '### L-tier slices', ''); P.slices.forEach((s, i) => o.push(`- Slice ${i + 1} (${n(s.code)} lines): ${s.modules.join(', ')}`)); }
  if (P.modules.length >= 8 && P.source_code_lines > 60000) o.push('', `> Many modules: you can also audit one package at a time with \`--scope=<subdir>\`, which is cheaper than a repo-wide L tier and covers more for real.`);
  o.push('', `**Tidy (audit + in-place reduce in one go): ${P.tidy.ok ? 'OK' : 'not here'}** — ${P.tidy.reason}.`);
  o.push('', '## How to continue', '', 'Reply `S` / `M` / `L`, or run `run M [--lens=bugs] [--save]` directly. Nothing is written to the repo by default; `--save` is what puts it in `.entropy/`.');
  console.log(o.join('\n'));
}

// ---------- baseline：改动前后跑同一批检查，区分"既有失败"与"回归" ----------
// 会执行项目自己的检查命令（tsc/lint/test/go vet/…），可能写 dist/coverage 等；结束时列出工作区新增的变化。
const stripAnsi = (t) => t.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
function detectChecks(root) {
  const names = listFiles(root);
  const has = (n) => fs.existsSync(path.join(root, n));
  const checks = [];
  if (has('package.json')) {
    let scripts = {};
    try { scripts = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).scripts ?? {}; } catch { /* 无效 package.json */ }
    const pm = has('pnpm-lock.yaml') || has('pnpm-workspace.yaml') ? 'pnpm' : has('yarn.lock') ? 'yarn' : (has('bun.lockb') || has('bun.lock')) ? 'bun' : 'npm';
    const pick = (keys) => keys.find((k) => scripts[k]);
    const ts = pick(['typecheck', 'type-check', 'check-types', 'tsc']);
    if (ts) checks.push({ name: 'typecheck', cmd: `${pm} run ${ts}`, cwd: '.' });
    else if (has('tsconfig.json')) checks.push({ name: 'typecheck', cmd: 'npx --no-install tsc --noEmit', cwd: '.' });
    if (scripts.lint) checks.push({ name: 'lint', cmd: `${pm} run lint`, cwd: '.' });
    if (scripts.test && !/no test specified/.test(scripts.test)) checks.push({ name: 'test', cmd: `${pm} run test`, cwd: '.' });
  }
  for (const d of [...new Set(names.filter((n) => n.split('/').pop() === 'go.mod').map((n) => path.dirname(n)))].slice(0, 6)) {
    checks.push({ name: `go vet (${d})`, cmd: 'go vet ./...', cwd: d }, { name: `go test (${d})`, cmd: 'go test ./...', cwd: d });
  }
  if (has('Cargo.toml')) checks.push({ name: 'cargo clippy', cmd: 'cargo clippy --all-targets', cwd: '.' }, { name: 'cargo test', cmd: 'cargo test', cwd: '.' });
  if (has('pytest.ini') || has('conftest.py') || has('tests')) checks.push({ name: 'pytest', cmd: 'python3 -m pytest -q', cwd: '.' });
  if (has('ruff.toml') || has('.ruff.toml')) checks.push({ name: 'ruff', cmd: 'ruff check .', cwd: '.' });
  if (has('pom.xml')) checks.push({ name: 'mvn test', cmd: 'mvn -q -B test', cwd: '.' });
  return checks;
}
const wcStatus = (root) => new Set(nul(git(['status', '--porcelain', '-z'], root)));
function runChecks(root, checks) {
  const timeout = Number(flag('timeout', 900)) * 1000;
  return checks.map((c) => {
    const t0 = Date.now();
    const r = spawnSync(c.cmd, { cwd: path.join(root, c.cwd), shell: true, encoding: 'utf8', timeout, maxBuffer: 1 << 28, env: { ...process.env, CI: '1', FORCE_COLOR: '0' } });
    const text = stripAnsi(`${r.stdout ?? ''}\n${r.stderr ?? ''}`).split('\n').map((l) => l.trimEnd()).filter(Boolean);
    const timedOut = r.error?.code === 'ETIMEDOUT';
    const missing = r.error?.code === 'ENOENT' || r.status === 127;
    const status = missing ? 'skipped' : timedOut ? 'timeout' : r.status === 0 ? 'pass' : 'fail';
    // 失败特征行：去掉 file:line:col、耗时与路径噪声，便于前后比较（启发式，不是精确解析）
    const norm = (l) => l.replace(/:\d+(:\d+)?/g, '').replace(/\b\d+(\.\d+)?\s?(ms|s)\b/g, '').replace(/\s+/g, ' ').trim();
    const failures = status === 'fail' ? [...new Set(text.filter((l) => /(error|fail|panic|✗|✖|×)/i.test(l)).map(norm))].slice(0, 60) : [];
    return { ...c, status, code: r.status, ms: Date.now() - t0, failures, tail: text.slice(-12) };
  });
}
function cmdBaseline() {
  const root = repoRoot();
  const sub = pos[0] ?? 'detect';
  const custom = (flags.cmd ?? []).filter((x) => x !== true).map((x) => { const i = x.indexOf('::'); return i < 0 ? { name: x, cmd: x, cwd: '.' } : { name: x.slice(0, i), cmd: x.slice(i + 2), cwd: '.' }; });
  const checks = custom.length ? custom : detectChecks(root);
  const bp = path.join(tmpDir(), 'baseline.json');
  if (sub === 'detect') {
    if (flag('json')) return console.log(JSON.stringify(checks, null, 2));
    console.log(['# Baseline checks (detected, not run)', '', ...(checks.length ? checks.map((c) => `- ${c.name}: \`${c.cmd}\`${c.cwd !== '.' ? ` (in ${c.cwd})` : ''}`) : ['(none detected — pass --cmd="name::command" once per check, or tell the user no automated check exists and say so in the report)']),
      '', 'Run `baseline run` BEFORE changing anything, `baseline compare` after. Checks run with CI=1 (no watch mode). Only the repo-root package.json scripts are detected; monorepo packages need `--cmd`.'].join('\n'));
    return;
  }
  if (!['run', 'compare'].includes(sub)) die('usage: baseline [detect|run|compare] [--cmd="name::command"]… [--timeout=900] [--json]');
  if (!checks.length) die('no checks detected; pass --cmd="name::command"');
  const before = wcStatus(root);
  const results = runChecks(root, checks);
  const created = [...wcStatus(root)].filter((x) => !before.has(x));
  const doc = { created: new Date().toISOString(), head: git(['rev-parse', 'HEAD'], root)?.trim() ?? null, dirty: before.size > 0, results };
  if (sub === 'run') {
    writeJSON(bp, doc);
    console.log(['# Baseline recorded', '', '| Check | Status | Time |', '|---|---|---|', ...results.map((r) => `| ${r.name} | ${r.status}${r.status === 'fail' ? ` (${r.failures.length} failure lines)` : ''} | ${(r.ms / 1000).toFixed(1)}s |`),
      '', `Pre-existing failures are recorded, not blamed on later changes. Stored at \`${bp}\`.`, ...(created.length ? ['', `! Running the checks changed the working tree: ${created.slice(0, 8).join(', ')}`] : [])].join('\n'));
    return;
  }
  if (!fs.existsSync(bp)) die('no baseline.json: run `baseline run` before changing anything');
  const base = readJSON(bp);
  const rows = []; let bad = 0;
  for (const r of results) {
    const b = base.results.find((x) => x.name === r.name && x.cmd === r.cmd);
    let verdict = 'new check (no baseline)';
    if (b) {
      const fresh = r.failures.filter((l) => !b.failures.includes(l));
      if (b.status === 'pass' && r.status === 'fail') { verdict = 'REGRESSED (pass → fail)'; bad++; }
      else if (b.status === 'pass' && r.status === 'timeout') { verdict = 'REGRESSED (pass → timeout)'; bad++; }
      else if (b.status === 'fail' && r.status === 'fail' && fresh.length) { verdict = `REGRESSED? still failing with ${fresh.length} new failure line(s)`; bad++; }
      else if (b.status === 'fail' && r.status === 'fail') verdict = 'still failing (same as baseline)';
      else if (b.status === 'fail' && r.status === 'pass') verdict = 'fixed';
      else verdict = r.status === b.status ? `unchanged (${r.status})` : `${b.status} → ${r.status}`;
      if (verdict.startsWith('REGRESSED')) r.new_failures = fresh;
    }
    rows.push({ r, b, verdict });
  }
  writeJSON(path.join(tmpDir(), 'after.json'), { ...doc, compared_to: base.created });
  console.log(['# Baseline vs now', '', '| Check | Before | After | Verdict |', '|---|---|---|---|',
    ...rows.map(({ r, b, verdict }) => `| ${r.name} | ${b?.status ?? '—'} | ${r.status} | ${verdict} |`),
    ...rows.filter(({ r }) => r.new_failures?.length || (r.status === 'fail' && bad)).flatMap(({ r }) => ['', `**${r.name}** — tail of output:`, '```', ...r.tail, '```']),
    '', bad ? `✗ ${bad} regression(s). Not allowed: fix or roll back the unit.` : '✓ no regression against the baseline.',
    ...(created.length ? ['', `! Running the checks changed the working tree: ${created.slice(0, 8).join(', ')}`] : []),
    ...(base.head && base.head !== doc.head ? ['', `note: HEAD moved since the baseline (${base.head.slice(0, 8)} → ${doc.head?.slice(0, 8)}); that is expected when commits were made in between.`] : [])].join('\n'));
  process.exit(bad ? 1 : 0);
}

// ---------- snapshot：就地改用户未提交修改之前的安全网（不改工作区、不 stash、不 reset） ----------
function cmdSnapshot() {
  const root = repoRoot();
  if (git(['rev-parse', 'HEAD'], root) === null) die('needs a git repo with at least one commit');
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const hash = (git(['stash', 'create', 'entropy: pre-refactor snapshot'], root) ?? '').trim(); // 只生成提交对象，不动工作区和 stash 列表
  const untracked = nul(git(['ls-files', '--others', '--exclude-standard', '-z'], root)).filter((f) => !NOT_SOURCE.test(f));
  if (!hash && !untracked.length) return console.log('Working tree is clean: nothing to snapshot (this is the branch/whole-project case; use a dedicated branch or worktree instead).');
  const dir = path.join(tmpDir(), `snapshot-${stamp}`);
  const ref = hash ? `refs/entropy/pre-${stamp}` : null;
  if (ref && git(['update-ref', ref, hash], root) === null) die('could not create the snapshot ref');
  const skipped = [];
  for (const f of untracked) {
    const src = path.join(root, f);
    try { if (fs.statSync(src).size > 5 << 20) { skipped.push(f); continue; } fs.mkdirSync(path.dirname(path.join(dir, 'untracked', f)), { recursive: true }); fs.copyFileSync(src, path.join(dir, 'untracked', f)); } catch { skipped.push(f); }
  }
  const info = { created: new Date().toISOString(), head: git(['rev-parse', 'HEAD'], root).trim(), ref, hash: hash || null, untracked_copied: untracked.length - skipped.length, untracked_dir: untracked.length ? path.join(dir, 'untracked') : null, skipped_over_5mb_or_unreadable: skipped };
  writeJSON(path.join(dir, 'snapshot.json'), info);
  console.log(['# Snapshot taken (working tree untouched, nothing stashed)', '',
    ref ? `- Tracked changes (staged + unstaged) frozen at \`${ref}\` (${hash.slice(0, 10)})` : '- No tracked changes',
    untracked.length ? `- ${info.untracked_copied} untracked file(s) copied to \`${info.untracked_dir}\`${skipped.length ? `; skipped ${skipped.length} (too big/unreadable): ${skipped.slice(0, 5).join(', ')}` : ''}` : '- No untracked files',
    '', 'See what the refactor changed since the snapshot: ' + (ref ? `\`git diff ${ref} --stat\`` : '(none tracked)'),
    ref ? `Restore a tracked file: \`git restore --source=${ref} --worktree -- <path>\`` : '', 'Delete the ref when done: ' + (ref ? `\`git update-ref -d ${ref}\`` : '—')].filter(Boolean).join('\n'));
}

const CMDS = { plan: cmdPlan, baseline: cmdBaseline, snapshot: cmdSnapshot, where: cmdWhere, save: cmdSave, principles: cmdPrinciples, show: cmdShow, doctor: cmdDoctor, merge: cmdMerge, validate: cmdValidate,
  report: cmdReport, next: cmdNext, set: cmdSet, verdict: cmdVerdict, dismiss: cmdDismiss };
if (!CMDS[cmd]) die(`usage: entropy.mjs <${Object.keys(CMDS).join('|')}> ...`);
CMDS[cmd]();
