# 原则判定规则

本技能**不复制也不改写**任何 `principle-*` 的内容。叶子才是权威；这里只规定：什么时候能下判定、判定长什么样、没有叶子时怎么降级。

## 先分类：code 与 process
24 个原则分两类（13 code + 11 process），分类表只在 `scripts/entropy.mjs` 里（`node scripts/entropy.mjs principles` 会打印每个原则的 class）。
- **code**：描述仓库的状态 → 可判 `violated` / `at-risk`。
- **process**：约束 Agent 怎么做事（如何拆批、如何证明、何时询问、要不要造工具）→ 只用来指导本技能的流程，**不能当作仓库违规**。`build-the-lever` 属于这一类：它约束的是做事方式，仓库里"没有机器检查"这个状态由 `encode-lessons-in-structure` 判。"这个仓库违反了 never-block-on-the-human"是类别错误。
- 上游新增了未分类的叶子：`principles` / `doctor` 会报 UNCLASSIFIED。先读叶子，再改脚本里的分类表，不要临时猜。

## 读叶子才能下判定
1. 取叶子：`node scripts/entropy.mjs show <principle-id>`（打印全文 + sha）；它不依赖任何宿主的 Skill 工具，任意运行时通用。也可以直接 `Read` 叶子的 SKILL.md，但 sha 要从 `principles` 的输出里取。
2. 只有**本轮读完全文**的原则，才能在 finding 里写 `read: true`。`show` 会写**读取回执**（原则 id + 叶子 sha，在系统临时目录的 `reads.jsonl`）；`merge` 查回执：有回执 → `read_source=receipt` 并写入该 sha；有回执存储但没有这条原则的回执 → 视为没读，`violated`/`at-risk` 自动降级为 `suspected`；没有回执存储（只读沙箱）→ 退化为自报，标 `read_source=self-reported`，`validate` 会给出警告。
3. 叶子没装/找不到：判定一律 `suspected`，报告开头写明"原则叶子不可用，判定未经叶子核对"。不要凭记忆写"违反了 XX 原则的第 N 条"。

## 判定值
| 值 | 含义 | 必须有 |
|---|---|---|
| `violated` | 代码直接违反叶子里**可验证**的某条要求 | 证据指针 + 叶子中对应要求 + 具体代价 |
| `at-risk` | 结构使该原则难以满足/容易回归，尚无直接违规 | 证据 + 为什么容易回归 |
| `aligned` | 当前符合；即使有改进空间也不叫违规 | 一句理由（多用于 reduce 修复后的翻转） |
| `n/a` | 本场景不触发 | — |
| `suspected` | 主题相关但没读叶子（或叶子不可用） | 不得当作确认的违规上报 |

`why` 一句话说明：**这条原则怎样改变了你的判断或方案**。不改变决策的原则不要列。每条 finding 最多 3 条 violated/at-risk。

## 防止滥报
- 重复代码 ≠ 违反 `principle-laziness-protocol`：它说的是"同一个**决策**散在多处"，先确认是决策重复，不是字面相似。
- 存在兼容层 ≠ 违反 `principle-migrate-callers-then-delete-legacy-apis`：该原则只适用于"无外部用户依赖兼容"的内部 API；有外部契约的兼容层按 S10 的"不算熵"处理。
- 少一个 lint ≠ 违反 `principle-encode-lessons-in-structure`：需要"同一规则被写了第二次/被违反了第二次"的证据。
- 拿不准在 violated 与 at-risk 之间 → 选 at-risk；拿不准在 at-risk 与 aligned 之间 → 再取证，不要凭印象。

## 与 process 原则的关系（用在流程里，不进台账判定）
- `principle-guard-the-context-window`：全仓盘点交给只读 hunter，主线程只收结构化 JSON。
- `principle-explain-the-number`：行数/重复率/循环数都是代理指标，报告里写明口径、命令、范围与局限，不造"熵值总分"。
- `principle-prove-it-works`：结束前用 `git status` 证明没有写源码；验证者要跑真实检索/代码，不靠印象。
- `principle-never-block-on-the-human`：可逆的取证决定自己做；只有产品语义/外部契约/不可逆动作才停。
