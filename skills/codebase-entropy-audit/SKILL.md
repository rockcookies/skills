---
name: codebase-entropy-audit
description: "代码库熵审查与熵减：量规模并给出 S/M/L 分档计划，按 20 类熵信号盘点并对照 principle-* 叶子下判定；默认只读，reduce 模式在 worktree 里闭环消除单条熵。触发词：codebase-entropy-audit、代码库熵、违反了哪些 principle、全仓架构审查、技术债盘点。参数：plan | run S|M|L | reduce ENT | next | recheck | report | save | intake。"
disable-model-invocation: true
metadata:
  author: rockcookies
  version: 1.1.0
---

# Codebase Entropy Audit

一个技能，多种模式：**量规模 → 出分档计划 → 审查（原则判定矩阵）→ 熵减闭环**。
本技能只依赖 `principle-*` 叶子；探索、形状、影响面、对抗验证、行为锁定、防回归这些流程要点是**本技能自己的改写**，已内置于 `references/playbooks.md`，不依赖其它技能安装。

## 约定（任何宿主通用）
- `<skill>` = 本文件所在目录；`E` = `node <skill>/scripts/entropy.mjs`（Node ≥ 18，零依赖）。
- **参数** = 调用本技能时技能名之后的文本。宿主不传参（或没有斜杠语法）就从用户的消息里取；没有明确参数一律走 `plan`。调用语法因宿主而异，不要在对话里硬写某一种。
- **叶子一律用 `E show <principle-id>` 读**，不依赖宿主的 Skill 工具（上游叶子都是 `disable-model-invocation`，模型本来就加载不了）。`show` 会留下**读取回执**，`merge` 凭回执认可 `read:true`。
- 叶子不在默认搜索位置时：`--root=<目录>`（可重复）或环境变量 `ENTROPY_PRINCIPLES_ROOT`（Windows + WSL 下宿主装在 Windows 侧时尤其需要）。`E doctor` 会列出实际搜索并存在的目录，并对照 `principles.lock.json` 报漂移。
- 宿主能力差异（子代理、选择题、todo、参数、技能目录）与降级写法见 `references/hosts.md`。开局先探测，缺什么就按那里降级，并把降级记进 `meta.host_degraded`，不得静默。

## 熵是什么（操作性定义）
读者或 Agent 为做对一次修改，必须同时掌握却本不必要的信息：一个概念有多个权威表达、依赖方向不明、旧路径没删、症状被掩盖、规则只写在文字里。
**不是**行数、目录数、抽象层数——它们只是代理指标，使用时写明口径（`principle-explain-the-number`），**不造"熵值总分"**。
范围是结构性熵与漂移。安全漏洞、依赖漏洞、并发 bug 不是熵；只有开 `--lens=bugs` 才会作为"相邻问题"单列，且不会被 reduce 自动处理。

## 硬规则
1. **默认不写仓库。** 审查阶段不改源码；台账与中间文件、读取回执在系统临时目录（`E where` 可查）；只有 `--save`/`save` 才写 `.entropy/`，只有 reduce 才改源码。绝不 stash/reset/覆盖用户的未提交修改。
2. **证据。** 每条 finding 至少一条 observed 的 `path:line`/符号/命令输出；只有 inferred → 封顶 P2。`merge` 会在仓库里核对 observed（文件存在、行号不越界、符号在文件里），对不上自动降为 inferred。搜不到不等于不存在（反射、动态注册、codegen、插件、外部消费者）。
3. **反例先于定罪。** 先过 `references/signals.md` 里该信号的「不算熵」，再上报。
4. **原则判定要有叶子。** 没 `show` 过（无回执）→ `suspected`；process 类原则只指导流程，不能当仓库违规。规则见 `references/verdicts.md`。
5. **不虚构。** 原则名与 sha 由脚本产出，ENT 编号由 `merge` 分配，规模/行数来自 `E plan`，不心算。叶子只引用不改写，不复述、不翻译。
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

已经有 `.entropy/` 或 `docs/entropy/` 的台账时，`E` 自动用它。

## plan（默认）
1. `E plan [dir]`（可加 `--scope=<子目录>`）：它用 tokei 量规模（没装则回退为按扩展名数行，并写明是上界），列出模块、大文件候选、技术栈、可用探针（含 tokei）和三档对比，并给出推荐档。
2. 把输出原样呈现给用户（档位语义见 `references/tiers.md`）；让用户选 S/M/L，以及是否加 `--lens=bugs`、是否 `--save`。宿主有选择题工具就用它；**没有就用纯文字列出选项，让用户回复**（`hosts.md`）。**用户选定前不启动任何 worker、不读大范围源码。**
3. 用户已经写明档位（如 `run M`）则跳过这一步。

## run 流程
用 todo 清单（宿主没有就在对话里维护一份）列出阶段逐个完成。能用命令回答的先用命令（`principle-build-the-lever`）；大范围读取交给只读 worker，主线程只收 JSON（`principle-guard-the-context-window`）；可逆的取证决定自己做，不停下来问（`principle-never-block-on-the-human`）。各档差异见 `tiers.md`。

**0 Preflight** 读 AGENTS.md/CLAUDE.md/规则/ADR/CI 配置；记 `git rev-parse HEAD` 与 `git status --porcelain`（脏也可审，报告里标注）。`E doctor`：找不到叶子 → 原则判定一律 `suspected` 并在报告开头声明；有未分类叶子 → 先分类；有 lock 漂移 → 先停下告诉用户。按 `hosts.md` 探测宿主能力，缺失项写入 `meta.host_degraded`。`E where` 确认台账位置；已有台账则 `validate` 后作基线。

**1 Map** 模块与归属、状态所有权（谁写/读/缓存）、外部契约（API/事件/DB/缓存键/配置）、**已有的机器约束**（lint/依赖规则/CI 门禁）。方法见 `playbooks.md` 的 explore。S 档只做到够判断的程度；L 档按 `plan` 的切片派只读 scout。图写进 `E where` 给出的目录下的 `map.md`。

**2 Probes** 按 `references/probes.md` 与 `stacks.md` 跑确定性探针。输出是代理指标，工具缺失要记入 `meta.probes`，不得静默略过。

**3 Hunt** S 档主线程内联；M/L 档 4 个只读 hunter 并行，按信号族切（authority / boundary / residue / enforcement），不按目录——熵天然跨目录。合同与 brief 模板见 `references/workers.md`；hunter 先 `E show` 自己信号对应的叶子再填 `read:true`（回执为证），并按 `stacks.md` 里检测到的技术栈调整搜索模式。`--lens=bugs` 加 H5。hunter 要读**本地工作区**，不要用 cloud worker。宿主没有子代理 → 顺序自审，报告写明未做真实并行。

**4 Verify** M 档每个 P0/P1 候选、L 档每个 P0–P2 候选派一个独立 verifier 主动证伪（`workers.md`）。驳回的不进台账，记入 dismissed，下轮不再重复上报。S 档不验证，全部 unverified。

**5 Merge** 同根因多 hunter 命中合并（保留最详细、置信度上调、严重度取高）→ 写 `findings.json` 到工作目录 → `E merge <findings.json>` → `E validate`（有 ✗ 必须修）。仓库不是当前目录时加 `--repo=<根>`；只有证据不在仓库里（如夹具已删）才加 `--no-verify-evidence`，并写进报告。`unmatched` 的旧条目逐个打开源码抽查，**不得因为本轮没搜到就判 resolved**；只是 key 变了就用 `--same=旧key>新key`，命中后台账会自动迁移键。

**6 Brief** 每个 P0–P2 补 `brief`（`ledger.md`）：先考虑"删除/收敛现有结构"，再考虑"引入新边界"；形状用 `playbooks.md` 的 shape；`contracts` 不明如实写 `unknown`。只写到简报粒度，不实施。

**7 Report** `E report` 打印报告；`--save` 则 `E save`。对话摘要固定 6 项：①范围与基线（档位、HEAD、脏、覆盖/未检查、`partial_reasons`、宿主降级）②**原则判定矩阵**（取自报告，不手算）③Top findings（P0/P1 + 证据位置 + verified 状态）④变化（新增/仍开放/回归/未命中）⑤需要人决定的（blocked、external/unknown 契约）⑥下一步（`reduce next` 或指定 ENT）。

**8 证明只读** 对比开始时的 `git status --porcelain`：除已存在的 `.entropy/` 外应无变化（`principle-prove-it-works`）。

## reduce
读 `references/reduce.md` 后执行。入口 `reduce ENT-003` / `reduce next`（`E next`）/ `reduce loop 3`。一个 ENT 一个 commit，不合并、不推送。没有台账（临时目录里也没有）→ 先走 `run`。

## 完成定义
- run：台账通过 `validate`；每条 P0–P2 有证据、判定（带叶子 sha 与回执，或 suspected 声明）与简报；P0/P1 已验证或明确标 unverified；覆盖缺口、`partial_reasons` 和降级写进报告；`git status` 证明只读；不宣称"无技术债"——只报告实际盘点范围、已证明的事实和剩余未知。
- reduce：见 `reduce.md` 的完成定义。
