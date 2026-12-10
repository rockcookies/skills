# 台账（ledger）

权威状态只有一个 `ledger.json`。**默认放在系统临时目录**（`E where` 查看），不碰仓库；`save` 才复制到 `.entropy/`（也认已有的 `docs/entropy/`），此后脚本自动改用它。`report.md` 由脚本渲染，不手改；`map.md` 是可选的系统地图，供增量审计复用。
所有写台账的动作都走 `scripts/entropy.mjs`（merge/set/verdict/dismiss），不要手改 JSON，不要自己编 ENT 编号。`E` = `node <skill>/scripts/entropy.mjs`。

## hunter 交给 merge 的输入
`findings.json`（放在 `E where` 给出的目录下；`--ledger=<path>` 可覆盖台账位置）：
```json
{
  "meta": { "date": "2026-12-02", "mode": "full", "head": "<git sha>", "dirty": false,
            "scope": "全仓", "tier": "M", "lens": [], "hunters": { "H1": "ok", "H2": "ok", "H3": "ok", "H4": "failed:timeout" },
            "probes": ["jscpd: 4 组重复，见 map.md", "staticcheck: 跳过(未安装)"], "not_inspected": ["vendor/", "legacy/ 未读"],
            "host_degraded": ["no-subagents: sequential self-review"] },
  "findings": [{
    "key": "S02:section-registry:builders-vs-meta",
    "signal": "S02",
    "title": "SECTION_BUILDERS 与 SECTION_META 键集不一致，faq/testimonials 被静默丢弃",
    "severity": "P1",
    "confidence": "high",
    "evidence": [ { "path": "app/registry.py", "line": 21, "symbol": "SECTION_BUILDERS", "kind": "observed", "note": "5 个键" } ],
    "affects": { "concept": "页面区块注册", "callers": ["app/main.py:build_page"], "contracts": "internal" },
    "root_cause": "两张表手工同步，没有单一来源",
    "principles": [ { "id": "principle-model-the-domain", "verdict": "violated", "read": true, "why": "键空间散在两张表，应是一张表" } ],
    "brief": { "canonical_owner": "registry.py 内单一 SECTION_SPECS", "migrate": ["render_section"], "delete": ["SECTION_META"],
               "pin": "build_page 对 5 种区块都有输出的行为测试", "enforce": "types", "route": ["architect"], "risk": "低",
               "benefit": "DX/AX: 区块键集由两张表收敛为一张；7 个键对 5 个渲染器的静默丢弃消失" },
    "verified": true, "verify_reason": "验证者复核了 render_section 与调用方"
  }]
}
```
- `key` = `<信号>:<范围>:<根因 slug>`，**不含行号**，跨轮次要稳定；它是匹配新旧 finding 的唯一依据。
- 不要写 `id`：ENT 编号由 `merge` 分配。
- `verified`：`true` 通过独立验证；`false` 被驳回（merge 会记入 dismissed，之后不再重复上报）；缺省 = 未验证。
- `evidence[].kind`：`observed`（读到/跑到的事实）｜`inferred`（推断）。`merge` 会在仓库里核对 observed 的 `path`/`line`/`symbol`，对不上就自动降为 inferred（P0/P1 随之封顶 P2）；命令输出类证据不写 `path`，不参与核对。
- `meta.scope`/`tier`/`not_inspected`/hunter 状态决定 `partial`，原因写入 `partial_reasons`，不再靠 `meta.mode` 自填。

## 严重度
- **P0**：安全、数据正确性、严重生产故障、关键契约风险。必须 observed + 已验证。
- **P1**：反复变更、跨模块漂移、核心重复实现、边界混乱；显著拖慢开发或让 Agent 易犯错。已验证，否则报告标 unverified。
- **P2**：收益明确但影响范围/频率有限。
- **P3**：低频低风险或收益不确定；不打断高价值任务。
- 只有 inferred 证据 → 封顶 P2（merge 自动执行）。优先级是可解释的判断（影响范围、频率、根因置信度、改动成本、迁移风险、回滚难度），**不造熵值总分**。

## 状态与流转
`open → in-progress → resolved`；`blocked`（需要决策/外部契约/证据不足，必须写 note）；`accepted`（有意保留，必须写 note：owner + 退出条件 + 到期）。
- `merge` 永不自动 resolved。旧条目本轮没命中 → 列入 `unmatched`，打开源码抽查后再 `set ENT-xxx status=resolved commit=<sha>`（上一轮没找到 ≠ 已解决）。
- 命中已 resolved 的条目 → 自动 `regressed` 并重新 open。
- resolved 的条目不得残留 `violated/at-risk` 判定：先用 `verdict` 命令翻转并给出新证据（validate 会拦）。

## 简报（brief）
P0–P2 的 open 条目必须有，reduce 靠它接手：
- `canonical_owner` 唯一权威（模块/类型/文件）；`migrate` 要迁的调用方；`delete` 要删的旧路径；
- `benefit` 收益一句话：UX/DX/AX 哪一面、读者/用户/Agent 少知道或少做了什么，**附一个可核对的事实**（删了多少行、收敛了几处权威、消除了几种非法状态、依赖增减）。缺它 `validate` 会警告；写不出来就说明这条不值得做；
- `pin` 修改前要固定的可观察行为；`enforce` 最强防回归层（architecture/types/lint/test/ci/docs）；
- `route` 需要先走的 playbook（shape / blast-radius / adversarial / pin / lock-in，见 `playbooks.md`）；`risk`。
`affects.contracts`：`none | internal | external | unknown`。`external`/`unknown` 不会被 `next` 自动选中。

## 命令速查
```
node scripts/entropy.mjs plan [dir] [--scope=dir|changed|branch|auto] [--base=<ref>] [--json]   # 量规模、出分档计划（只读）
node scripts/entropy.mjs baseline [detect|run|compare] [--cmd="名::命令"]… [--timeout=900]  # 改前记录、改后对比项目自己的检查（会执行它们）
node scripts/entropy.mjs snapshot                                # 就地改未提交代码前冻结现场（不 stash、不改工作区）
node scripts/entropy.mjs where | save [--dir=.entropy]           # 台账位置 / 落盘到仓库
node scripts/entropy.mjs doctor
node scripts/entropy.mjs principles | show <id…>
node scripts/entropy.mjs merge   findings.json [--same=旧key>新key] [--repo=<仓库根>] [--no-verify-evidence]
node scripts/entropy.mjs validate
node scripts/entropy.mjs report   [--out=report.md]
node scripts/entropy.mjs next
node scripts/entropy.mjs set ENT-003 status=resolved commit=abc123 [note=…]
node scripts/entropy.mjs verdict ENT-003 principle-model-the-domain aligned --why=… [--read]
node scripts/entropy.mjs dismiss <key> --reason=…
```
