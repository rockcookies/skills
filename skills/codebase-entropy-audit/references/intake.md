# 提示词收编（intake）

用途：你后续收集的提示词/审计清单/Agent 规则，先当**待评估素材**，不是自动追加的指令。目标是不让主技能越堆越长。
触发：`/codebase-entropy-audit intake`，然后粘贴素材。这是维护技能本身的流程，不是审计目标仓库的流程。

## 评估（逐条原子规则，不是整段提示词）
1. **意图**：它想阻止哪类真实失败或复杂度？一句话。
2. **查重**：对照 `signals.md`、`verdicts.md`、SKILL.md、已装 `principle-*` 叶子、`playbooks.md` 里已内置的流程要点。语义已存在 → 不新增。
3. **触发条件与反例**：何时适用？何时是有意取舍（"不算熵"）？
4. **证据**：如何确认问题确实存在？能用命令回答吗？
5. **决策是否改变**：不改变 Agent 决策、只多了一段措辞 → 拒绝。
6. **验证**：给一个真实或构造的反例，说明这条规则能让 Agent 做出不同且更好的结果（落进 `evals/`）。

## 去向（唯一归属）
| 去向 | 条件 |
|---|---|
| `signal` | 一类新的可观察症状 → 在 `signals.md` 新增 S-编号（含看到/证明/不算熵/原则/锁定），并挂到某个 hunter |
| `signal-edit` | 补强已有信号的证明方式/反例/阈值 |
| `verdict-rule` | 关于如何下原则判定、如何防滥报 → `verdicts.md` |
| `probe` | 能由命令稳定回答 → `probes.md`，必要时写进 `entropy.mjs` |
| `workflow` | 属于全仓流程 → SKILL.md 对应阶段（极少） |
| `reduce` | 属于执行/迁移/锁定 → `reduce.md` / `playbooks.md` |
| `upstream` | 本质是一条跨项目的工程原则 → 不放这里，提给 `principle-*` 叶子 |
| `project-only` | 依赖某个仓库的业务/架构 → 写进该仓库 ADR/AGENTS.md |
| `automate` | 可机械判定 → 做成 lint/AST/CI，不写成提示 |
| `reject` | 与目标冲突、不可验证、过度规定实现、只增加流程成本 |
| `needs-validation` | 缺上下文/证据/例外条件，等真实案例 |

**不保留整段原文。** 只保留归一后的规则 + 来源标识 + 取舍理由。同义的并入最接近的位置，不按来源各建一节。

## 记录表（追加在此）
| ID | 来源 | 意图 | 去向 | 落点 | 状态 |
|---|---|---|---|---|---|
| P-001 | thermo-nuclear-code-quality-review | 文件越过 1k 行、散落特判、薄包装、类型强转、重复 helper | signal + 处方偏好 | S07 S09 S13 S14；signals.md 处方偏好；S14 锁定为 ratchet | merged |
| P-002 | 同上 · "code judo / 删除优于搬运" | 偏向让整类分支消失 | signal-edit | S13 处方；signals.md 处方偏好 | merged |
| P-003 | thermo-nuclear-review · Over-reporting | 不夸大优先级，追到端到端再报 | verdict-rule | SKILL.md 硬规则 6；verdicts.md 防滥报 | merged |
| P-004 | thermo-nuclear-review · 范围 | 只报本次 diff 引入的问题 | reject（本技能审全仓；diff 级审查用 thermos） | — | rejected；**由 P-019 修订**：不按"谁引入"归咎，但允许把改动范围收窄到用户正在做的变更 |
| P-005 | codebase-audit · 注册表键集/声明-执行落差 | 静默跳过部分键 | signal | S02 S11 | merged |
| P-006 | codebase-audit · 对抗验证、失败维度不等于零发现、台账按 root cause 匹配 | 减少误报与漂移 | workflow/script | workers.md、ledger.md、entropy.mjs merge | merged |
| P-007 | codebase-audit · 缓存 key 完整性、序列化静默丢字段 | 派生状态/掩盖 | signal | S05 S16 | merged |
| P-008 | codebase-audit · 安全/依赖漏洞审计 | 安全缺陷不是熵 | reject（用 codebase-audit / thermos） | — | rejected |
| P-009 | repo-entropy · 7 个核心结果、DoD、worktree/契约安全、证据等级 | 治理闭环 | reduce | reduce.md | merged |
| P-010 | repo-entropy · principle 判定（leaf_read/read_path） | 不虚构原则 | verdict-rule + automate | verdicts.md；entropy.mjs 的 sha 与降级 | merged |
| P-011 | repo-entropy · 24 条原则触发映射表 | 把原则要点复制进路由表 | reject（会与叶子漂移）；改为信号→原则 ID | signals.md 只列 ID | rejected |
| P-012 | codebase-audit · 7 个维度 agent（契约/数据流与注册表/异常与安全/架构/配置与持久化/测试/并发） | 全仓盘点的维度 | signal + workers | S01 S02 S03 S05 S06 S11 S13–S18 S20 与 H1–H4；安全/依赖/并发 bug → B01–B04（`--lens=bugs`） | merged |
| P-013 | codebase-audit · quick 模式、台账 diff、refuted 附录、技术栈模式表 | 分档与可信度 | workflow + stacks | tiers.md 的 S 档；ledger.md；dismissed；stacks.md | merged |
| P-014 | how / why / architect / arena / blast-radius / interrogate / tdd / correct | 只依赖 principle-*，需自包含 | workflow | playbooks.md（内置要点，以原文为准） | merged |
| P-015 | tokei | 用代码行而不是文件数来量规模与分档 | probe + automate | entropy.mjs `plan`（含无 tokei 的回退） | merged |
| P-016 | pstack · principle-* 叶子（24 个，上游 `pstack/skills`） | 只导入 principle，原样引用 | automate | `dependencies.ts` 声明这 24 个叶子（`content/cursor-plugins/skills/`），安装时一并装上；`entropy.mjs` 的 lock 对照与回执 | merged |
| P-017 | pstack · poteto-mode 的 Harness 做法（按宿主映射能力、缺能力就跳过并留一行说明） | 工具无关 | workflow | `references/hosts.md`；`meta.host_degraded` | merged |
| P-018 | 对本技能的审计（2026-12-04） | read 自报、`--same` 不迁键、partial 自填、证据自报、build-the-lever 分类 | automate + verdict-rule | 读取回执、rekey、`partial_reasons`、证据核对、`build-the-lever` → process；`evals/smoke.mjs` 覆盖 | merged |
| P-019 | 简化重构提示词 · 范围三选一（未提交/当前分支/整个项目） | 把改动收窄到用户正在做的变更；整项目不一把梭 | workflow + automate | `plan --scope=changed\|branch\|auto`、`Tidy` 判定；SKILL.md `tidy`；tiers.md 范围；修订 P-004 | merged |
| P-020 | 同上 · 零回归 | 区分既有失败与回归；原提示词没有"改前基线" | automate + reduce | `E baseline detect/run/compare`；硬规则 8；reduce 前置/证明 | merged |
| P-021 | 同上 · 未提交范围的安全网 | 范围就是用户未提交修改时仍不丢改动，不替用户定提交边界 | automate + reduce | `E snapshot`；reduce "就地模式"；`tidy changed` 不自动提交 | merged（与"绝不碰用户未提交修改"冲突，改为显式就地模式） |
| P-022 | 同上 · 消融实验 | "删掉会坏吗"要证据而不是想象 | signal-edit + verdict-rule | S07/S11 证明补消融；硬规则 8；reduce 步骤 2 | merged（Deletion Test 与引用搜索已有，新增的是"基线无回归"这一可核对证据） |
| P-023 | 同上 · 生态复用，先查依赖再造轮子 | 手写重造；新依赖本身增长 | signal + reduce | 新增 S21；硬规则 10；reduce 步骤 3；probes/stacks；`TIERS` 含 S21；夹具埋点（`first_or_none` 真、`join_path` 反例） | merged；**库名清单不进技能**（会与生态漂移，且含笔误/歧义项），改为"依赖清单现查 + 顺序规则"，反例含有意零依赖的库与 polyfill |
| P-024 | 同上 · 类型复用 | 手写类型镜像依赖导出/推导类型 | signal-edit | S01 看到/不算熵 | merged |
| P-025 | 同上 · 隐式状态机（散落布尔标志） | 消除非法状态组合 | signal-edit | S13 证明（n 个标志 vs 合法状态数，列可达非法组合）与不算熵（正交布尔）；reduce 步骤 1；stacks React | merged（S13 已含"两个必须同步的布尔"，不新增信号） |
| P-026 | 同上 · 精简错误处理（冗余 try-catch、重复判空、Go `%w`、Rust unwrap） | 症状掩盖与噪声 | signal-edit + stacks | S16 看到/不算熵（信任边界必要处理）；stacks Go/TS/Rust | merged |
| P-027 | 同上 · 拆长文件、删过度封装 | 两条要求互相拉扯，易越拆越多层 | signal-edit + reduce | S14 处方（按职责不按行数）；S07 证明（拆出的层也适用）；reduce 步骤 1 | merged |
| P-028 | 同上 · 命名清晰 | 误导/晦涩命名 | signal-edit + reduce | S01（同概念多名、同名异义，grep 可证）；reduce 步骤 4（只改内部标识符、单独成单元） | merged；纯风格命名 rejected（不可由命令证明） |
| P-029 | 同上 · UI 与逻辑分离 | 视图层混入请求/业务 | stacks | stacks React 的 S06 行 | merged |
| P-030 | 同上 · 冗余深层 DOM / 对齐 DESIGN.md | 视觉结构与设计规范 | reject + project-only | DOM 嵌套仅作 S06 行内线索，不单独立项；`DESIGN.md` 进 Preflight 读取清单，冲突归 S12 | rejected / merged |
| P-031 | 同上 · 用户文案简洁、不暴露内部术语 | UX | reduce + reject（作信号） | 不是结构熵、命令无法证明；文案属用户可见行为变化：单独成单元、措辞让人确认、i18n key 不动（reduce 的 blocked 清单） | merged（流程）/ rejected（信号） |
| P-032 | 同上 · UX/DX/AX 收益 | 说不出读者少知道什么的改动不做 | workflow + automate | 硬规则 9；`brief.benefit`；`validate` 缺失即警告；汇报 ③④ | merged（reduce 步骤 7 的减负核对已有，新增的是可核对事实与机器警告） |
| P-033 | 同上 · 一次性执行流程（扫描→分步重构→验证） | 小范围不必多轮确认 | workflow | SKILL.md `tidy`（整仓/L 档仍停在 plan） | merged |
| P-034 | 同上 · 内网/镜像受限 | 装不了依赖时不要硬装 | hosts + reduce | `hosts.md` 的 `baseline-unavailable`；硬规则 10；reduce blocked 清单 | merged（用户环境，只留一条通用降级） |
