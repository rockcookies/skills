---
name: entropy-governance
description: >-
  整个代码库的架构降熵：摸底热点与重复实现 → 选标准实现 → 迁完所有调用方 → 删旧实现 →
  加机器防回归 → 独立复审，分批提交。支持 survey（只摸底）/ governance（默认）/ incremental。
  用户说 entropy-governance、架构降熵、熵减治理、canonical implementation、规范归一、
  codebase governance 时触发。Not for 快速试方向的原型或两个月内会整体替换的代码。
  Not for live incident 排障 (→ hunt).
when_to_use: >-
  entropy-governance, 架构降熵, 熵减治理, canonical implementation, 规范归一,
  codebase governance, survey 摸底
user-invocable: true
disable-model-invocation: true
metadata:
  author: rockcookies
  version: 1.0.0
---

# Entropy Governance

目标：以后任何人或 Agent 接需求都能找到已有标准实现、不再另写；改一个业务概念只改一处；定下的规矩由机器把关。
假设产品今天才开始、但已知全部真实需求，用它作为理想结构的参照，渐进收敛，不推倒重来。

本 skill 运行在**主线程**（这样才能并行拉起 reviewer / surveyor）。长任务建议在专门的新会话 + 隔离 worktree 里跑。

## 模式与参数

`mode`：`survey`（只摸底，不改代码）/ `governance`（默认）/ `incremental`（只看上次治理后的新增热点与偏离，复用已有清单）。

| 参数 | 默认 | 可选 |
|---|---|---|
| `budget` | 5 批 | 数字；以**批次**为硬停止（不承诺墙钟时间） |
| `contract` | `frozen`：不改公开 API / 客户端行为 / DB 结构 / 持久化格式 | `compat-window`：可改，旧调用方至少兼容一个版本，并记录删除兼容的条件（日期不要猜，留给人定） |
| `visible_changes` | `bugfix-only` | `wording-ok`：允许统一说法等看得见的小变化，每个记进决策“影响” |
| `delivery` | `local`：本地分支，一批一提交，不 push | `pr_per_batch`：每批一条分支/PR，走项目 CI；仍不自动合并、不部署 |
| `deps` | `extend-existing`：只扩展已有 lint/测试工具链的配置；不新增运行时依赖 | `ask`：新增依赖（含 dev 依赖）记入“待确认” |

用户给出的“最痛的地方 / 不许动的 / 预算”优先。没给“最痛的地方”就自己从 git 历史与依赖里找，**并刻意避免只挑最容易量化的重复代码**——按 `references/survey.md` 的 12 个维度逐一过。

## 永远需要人决定（记 `待确认`，先做别的）

删功能、迁移数据、改对外行为、新依赖或新技术方案。保护项优先于任务池排名；边界不确定时标 `待确认` 并先做其它 Ready 项。

## 隔离

**完成标准：** 已记录工作区基线；治理在专用 worktree + 分支上；push / merge / deploy 由宿主权限规则拦住（样例见 [references/claude-settings.json](references/claude-settings.json)）。

1. 读 `git status`、当前分支、HEAD、worktree。保留用户未提交改动原样。
2. 从当前基线建专用 worktree + 治理分支；做不到就停在摸底。
3. 把 push / merge / deploy 拦在宿主权限规则；样例见 [references/claude-settings.json](references/claude-settings.json)。

## 流程

1. **摸底**（`incremental` 缩短）
   **完成标准：** 12 个维度各有一行结论；候选带证据；任务池评分由主线程完成。
   按 [references/survey.md](references/survey.md)。重扫描交给 `entropy-surveyor`（只读，可按模块/维度并行多份）；你负责评分与建任务池。

2. **任务池**
   **完成标准：** 前 15 项已写入 `task-pool.md`，每项状态为 `Ready / Needs baseline tests / Needs decision / Deferred`；热点缺行为测试时，补测试已计为一个批次。
   热点模块缺行为测试 → 先补表征性测试再动。**补测试算一个批次**，在预算里如实计。

3. **每批**
   **完成标准：** 已按 [references/batch-loop.md](references/batch-loop.md) 走完闭环（比差异 → 标准实现 → 迁完调用方 → 删旧 → 机器检查 + 永久负例 fixture → Deletion Test → 验证 → 记录 → 一个 commit）。

4. **复审**
   **完成标准：** 触发条件满足时，已读取并遵循 `**/entropy-review/SKILL.md`（`focus=governance-batch`）；审查者不是本批实现者；确认的问题已修完才继续。
   每 3 批、**以及最后一批之后**（收尾必复审），以及触碰公开契约 / DB / 持久化格式 / 认证授权 / 删除兼容路径 / 核心依赖方向的那一批：读取并遵循 `entropy-review` 的 `SKILL.md`，参数 `focus=governance-batch`。缺该 skill 则报告并停止，不要假装模拟。仍并行拉起两个 reviewer Agent。

5. **停止**（任一）
   **完成标准：** 已命中停止条件之一；未完成项保留原因、依赖、建议下一步。
   任务池前 15 项完成；批次预算用完；连续 3 批既无 bug 修复、也没消掉走样的重复；继续必须越过未授权边界；无法保证隔离或无法建立最低行为基线。

6. **Agent 实测**
   **完成标准：** 已按 [references/agent-trial.md](references/agent-trial.md) 完成（或如实写明宿主无法开新会话）。

7. **交付**
   **完成标准：** 前后对比表、Bug 清单、权威实现表（AGENTS.md / CLAUDE.md 只放链接）、架构地图、决策记录、实测结果、每批 commit 与验证摘要、剩余任务池均已交付。

## 记录位置

**完成标准：** 每批结束时相关记录文件已更新；落点遵循项目已有文档约定，没有约定才用 `docs/architecture/entropy/`。

模板见 [references/templates.md](references/templates.md)。每批更新，收尾前写齐。

## 完成条件（每批与全程）

每批只围绕一个业务概念/职责，一个 commit；新抽象 → 调用方全迁完 → 旧实现已删 → 有机器检查；热点有行为基线才动；测试与 lint 保持有效断言；交付中写明实际做过的验证（测试、独立复审、新会话实测、PR），未做的标未完成。

语义不同的概念分开保留；目录搬迁、全仓格式化、大爆炸重写不在范围内。

## 交叉引用

- → [references/survey.md](references/survey.md)：摸底与 12 维覆盖
- → [references/batch-loop.md](references/batch-loop.md)：每批闭环
- → [references/agent-trial.md](references/agent-trial.md)：Agent 实测
- → [references/templates.md](references/templates.md)：记录模板
- → [references/enforcement-cookbook.md](references/enforcement-cookbook.md)：机器防回归
- → [references/claude-settings.json](references/claude-settings.json)：权限拦 push/merge/deploy 样例
- → `entropy-review`：复审编排（读其 SKILL.md；`focus=governance-batch`）
- → `entropy-surveyor`：只读摸底叶子
