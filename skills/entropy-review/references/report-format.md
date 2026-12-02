# 报告格式与定级（唯一来源）

## 严重度

- **P0**：广泛数据丢失、系统接管、严重跨租户泄漏、核心生产服务不可恢复中断。
- **P1**：容易触发的严重安全问题、关键业务路径不可用、重大权限/数据边界破坏。
- **P2**：特定条件可复现的功能回归、重要边界错误、中等安全问题、**会实质增加未来修改成本的架构退化**。
- **P3**：影响有限且有规避办法；仅在确有维护价值时报。

结合可利用性、影响面、触发条件、可恢复性判断；严重度与证据匹配。

## 是否阻断（blocking）

- 正确性/安全：P0–P2 且置信度为高 → blocking。
- 架构问题**只有满足以下之一**才 blocking：
  1. 为权威表/ADR 里已有的概念新建了第二份实现或第二个状态源；
  2. 违反了已有的、文档化或机器可检的规则（lint、架构测试、ADR）；
  3. 明显扩大了一个概念的变更落点（改它需要同步改更多无关位置），并能列出受影响位置。
  其余架构意见一律 non-blocking，进“Structural opportunities”。
- 低置信度 → non-blocking。

## Code Judo 的举证要求

写出以下三项才算 finding，否则归入 non-blocking 建议：
①具体会删除哪些文件/函数/分支（路径）；②受影响调用方清单；③行为为何保持不变。

## 单条 Finding

```
### [P2][blocking|non-blocking] 一句话 — `path:line`
- 问题：违反了什么不变量/约束
- 影响：谁、什么数据/行为/边界
- 触发/复现：
- 证据：调用链、契约、测试
- 修复方向：最小修复；必要时给结构性方案
- Deletion Test：（仅架构类）删掉它复杂性消失还是扩散
- 置信度：高/中/低
- 来源：独立审查 / PR 讨论
```

## 整体结构

```
# Review: <branch/PR> (base..head, depth, focus)
## Findings            （按严重度；blocking 在前）
## Architecture Entropy Summary
- 新增/重复的语义实现：
- 权威来源或边界变化：
- 可删除的复杂度：
## Enforce?            （重复出现或可机器化的问题，建议升级成哪条规则：lint/架构测试/类型/CI）
## Unverified / Limitations
## Verification        （实际执行或检查过：tests / typecheck / lint / build；未执行及原因）
## Verdict（建议性，非门禁）  REQUEST_CHANGES | APPROVE_WITH_NITS | APPROVE | INCONCLUSIVE
## Out of scope / Follow-up
```

无发现时：写明审了哪些路径、追踪了哪些调用链、跑了哪些检查、范围限制。Findings 只报有证据的项。
