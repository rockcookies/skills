---
name: codebase-entropy-audit
description: >-
  代码库熵审查与熵减：量规模出 S/M/L 分档计划，按 20 类熵信号盘点并对照 principle-*
  判定，默认只读不写仓库，reduce 模式在 worktree 里闭环消除单条熵。
when_to_use: >-
  codebase-entropy-audit, 代码库熵, 违反了哪些 principle, 全仓架构审查, 技术债盘点,
  /codebase-entropy-audit [plan|run S|M|L|reduce ENT|next|recheck|report|save|intake]
user-invocable: true
disable-model-invocation: true
metadata:
  author: rockcookies
  version: 1.0.0
---

# Codebase Entropy Audit

一个技能，多种模式：**量规模 → 出分档计划 → 审查（原则判定矩阵）→ 熵减闭环**。
本技能只依赖 `principle-*` 叶子；探索、形状、影响面、对抗验证、行为锁定、防回归这些流程要点已内置于 `references/playbooks.md`，不依赖其它技能安装。

`<skill>` = 本文件所在目录；`E` = `node <skill>/scripts/entropy.mjs`（Node ≥ 18，零依赖）。叶子不在默认搜索位置时加 `--root=<目录>`（可重复）。
子代理：用宿主提供的只读子代理能力派发，brief 里写明不要编辑文件，结束后检查 `git status`；宿主不支持子代理时顺序自审并在报告里写明。读原则叶子：`E show <principle-id>`。

## 熵是什么（操作性定义）
读者或 Agent 为做对一次修改，必须同时掌握却本不必要的信息：一个概念有多个权威表达、依赖方向不明、旧路径没删、症状被掩盖、规则只写在文字里。
**不是**行数、目录数、抽象层数——它们只是代理指标，使用时写明口径（`principle-explain-the-number`），**不造"熵值总分"**。
范围是结构性熵与漂移。安全漏洞、依赖漏洞、并发 bug 不是熵；只有开 `--lens=bugs` 才会作为"相邻问题"单列，且不会被 reduce 自动处理。

## 硬规则
1. **默认不写仓库。** 审查阶段不改源码；台账与中间文件在系统临时目录（`E where` 可查）；只有 `--save`/`save` 才写 `.entropy/`，只有 reduce 才改源码。绝不 stash/reset/覆盖用户的未提交修改。
2. **证据。** 每条 finding 至少一条 observed 的 `path:line`/符号/命令输出；只有 inferred → 封顶 P2。搜不到不等于不存在（反射、动态注册、codegen、插件、外部消费者）。
3. **反例先于定罪。** 先过 `references/signals.md` 里该信号的「不算熵」，再上报。
4. **原则判定要有叶子。** 没读叶子 → `suspected`；process 类原则只指导流程，不能当仓库违规。规则见 `references/verdicts.md`。
5. **不虚构。** 原则名与 sha 由脚本产出，ENT 编号由 `merge` 分配，规模/行数来自 `E plan`，不心算。
6. **宁少而硬。** 夸大优先级会让人不再信你；P0/P1 必须经独立验证，否则报告标 unverified。
7. **契约不替人定。** 涉及外部 API/数据/协议，只登记并标 `contracts: external|unknown`，不替用户决定兼容策略。

## 模式
| 调用 | 做什么 | 写什么 |
|---|---|---|
| （无参）`plan [dir] [--scope=dir]` | 量规模、识别技术栈与探针、**输出 S/M/L 审查计划并停下**，等你选档 | 无 |
| `run S\|M\|L [--lens=bugs] [--scope=dir] [--save]` | 按档执行审查，结果在对话里 | 仅系统临时目录；`--save` 才进仓库 |
| `reduce ENT-xxx \| next \| loop N` | 熵减闭环，流程见 `references/reduce.md` | 源码（专用 worktree）+ 提交 |
| `recheck ENT-xxx …` | 只重新取证指定条目，翻转判定或建议 resolved | 台账 |
| `report` / `save [--dir=]` | 重渲染报告 / 落盘到 `.entropy/`（默认） | `save` 才写仓库 |
| `intake` | 吸收新收集的提示词，见 `references/intake.md` | 技能自身文件 |

没有明确参数一律走 `plan`。已经有 `.entropy/` 或 `docs/entropy/` 的台账时，`E` 自动用它。

## plan（默认）
1. `E plan [dir]`（可加 `--scope=<子目录>`）：它用 tokei 量规模（没装则回退为按扩展名数行，并写明是上界），列出模块、大文件候选、技术栈、可用探针和三档对比，并给出推荐档。
2. 把输出原样呈现给用户（档位语义见 `references/tiers.md`）；用一个选择题让用户选 S/M/L，是否加 `--lens=bugs`、是否 `--save`。**用户选定前不启动任何 worker、不读大范围源码。**
3. 用户已经写明档位（如 `run M`）则跳过这一步。

## run 流程
用 todolist 列出阶段逐个完成。能用命令回答的先用命令（`principle-build-the-lever`）；大范围读取交给只读 worker，主线程只收 JSON（`principle-guard-the-context-window`）；可逆的取证决定自己做，不停下来问（`principle-never-block-on-the-human`）。各档差异见 `tiers.md`。

**0 Preflight** 读 AGENTS.md/CLAUDE.md/规则/ADR/CI 配置；记 `git rev-parse HEAD` 与 `git status --porcelain`（脏也可审，报告里标注）。`E doctor`：找不到叶子 → 原则判定一律 `suspected` 并在报告开头声明；有未分类叶子 → 先分类。`E where` 确认台账位置；已有台账则 `validate` 后作基线。

**1 Map** 模块与归属、状态所有权（谁写/读/缓存）、外部契约（API/事件/DB/缓存键/配置）、**已有的机器约束**（lint/依赖规则/CI 门禁）。方法见 `playbooks.md` 的 explore。S 档只做到够判断的程度；L 档按 `plan` 的切片派只读 scout。图写进 `E where` 给出的目录下的 `map.md`。

**2 Probes** 按 `references/probes.md` 与 `stacks.md` 跑确定性探针。输出是代理指标，工具缺失要记入 `meta.probes`，不得静默略过。

**3 Hunt** S 档主线程内联；M/L 档 4 个只读 hunter 并行，按信号族切（authority / boundary / residue / enforcement），不按目录——熵天然跨目录。合同与 brief 模板见 `references/workers.md`；hunter 先读自己信号对应的叶子再填 `read:true`，并按 `stacks.md` 里检测到的技术栈调整搜索模式。`--lens=bugs` 加 H5。hunter 要读**本地工作区**，不要用 cloud worker。

**4 Verify** M 档每个 P0/P1 候选、L 档每个 P0–P2 候选派一个独立 verifier 主动证伪（`workers.md`）。驳回的不进台账，记入 dismissed，下轮不再重复上报。S 档不验证，全部 unverified。

**5 Merge** 同根因多 hunter 命中合并（保留最详细、置信度上调、严重度取高）→ 写 `findings.json` 到工作目录 → `E merge <findings.json>` → `E validate`（有 ✗ 必须修）。`unmatched` 的旧条目逐个打开源码抽查，**不得因为本轮没搜到就判 resolved**。

**6 Brief** 每个 P0–P2 补 `brief`（`ledger.md`）：先考虑"删除/收敛现有结构"，再考虑"引入新边界"；形状用 `playbooks.md` 的 shape；`contracts` 不明如实写 `unknown`。只写到简报粒度，不实施。

**7 Report** `E report` 打印报告；`--save` 则 `E save`。对话摘要固定 6 项：①范围与基线（档位、HEAD、脏、覆盖/未检查、降级）②**原则判定矩阵**（取自报告，不手算）③Top findings（P0/P1 + 证据位置 + verified 状态）④变化（新增/仍开放/回归/未命中）⑤需要人决定的（blocked、external/unknown 契约）⑥下一步（`reduce next` 或指定 ENT）。

**8 证明只读** 对比开始时的 `git status --porcelain`：除已存在的 `.entropy/` 外应无变化（`principle-prove-it-works`）。

## reduce
读 `references/reduce.md` 后执行。入口 `reduce ENT-003` / `reduce next`（`E next`）/ `reduce loop 3`。一个 ENT 一个 commit，不合并、不推送。没有台账（临时目录里也没有）→ 先走 `run`。

## 完成定义
- run：台账通过 `validate`；每条 P0–P2 有证据、判定（带叶子 sha 或 suspected 声明）与简报；P0/P1 已验证或明确标 unverified；覆盖缺口和降级写进报告；`git status` 证明只读；不宣称"无技术债"——只报告实际盘点范围、已证明的事实和剩余未知。
- reduce：见 `reduce.md` 的完成定义。
