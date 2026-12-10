# Worker 合同（hunter / verifier）

## 共同前言（每个 worker 的 brief 第一段，原样放入）
```
只读审计：不得创建/修改/删除工作区里的任何文件，不得运行会写入工作区的命令（`node <skill>/scripts/entropy.mjs show` 只会往系统临时目录写读取回执，允许）。你的唯一产出是 JSON。
排除：node_modules/ vendor/ target/ dist/ build/ .git/ 锁文件 生成代码。
凭据值一律写 [REDACTED]，保留 file:line 与不含秘密的上下文。
区分事实(observed)与推断(inferred)；搜不到调用方不等于不存在（反射/动态注册/codegen/插件/外部消费者）。
只引用你读过全文的 principle：先 `node <skill>/scripts/entropy.mjs show <id>`（会留下回执），再写 "read": true；没读就写 suspected。没有回执的 read:true 会被 merge 降级。
过 signals.md 里该信号的「不算熵」检查后再上报；宁少而硬。没有发现也要写出你检查了什么、没检查什么。
```
**范围**：`plan --scope=changed|branch|<目录>` 时，把范围文件清单写进 brief——hunter 只在范围内文件上**开案**，但调用方、重复定义、依赖清单、外部契约仍要全仓检索；范围外的问题只在 `affects.callers` 里提及，不单独立项。
运行方式：用宿主提供的只读子代理能力派发，brief 里写明不要编辑文件，结束后检查 `git status`；宿主不支持子代理时顺序自审，并在报告里写明未做真实并行。Worker 读的是**本地工作区**，不要用 cloud worker。

## Hunter 切片（M/L 档 4 个，按信号族分，不按目录分——熵天然跨目录；S 档由主线程内联）
| Hunter | 信号 | 重点 |
|---|---|---|
| H1 authority | S01–S05, S15, S21 | 全仓搜重复定义、键集、配置读取点、平行实现、写入者清单、扩展成本；对照清单里的依赖/标准库/共享包找重造的轮子 |
| H2 boundary | S06–S09, S13, S14 | 依赖方向、包可见性、浅层包装、边界校验、类型形状、分支膨胀、巨型文件 |
| H3 residue | S10, S11, S16, S17, S18 | 双轨、死代码/幽灵声明、吞错与兜底、幂等、共享可变状态 |
| H4 enforcement | S12, S19, S20 | 文档/规则矛盾、反复纠错、本地≠CI、测试强度、关键契约有无测试 |
| H5 bugs（仅 `--lens=bugs`） | B01–B04 | 安全基础、依赖审计输出分类、并发与资源、生产危险默认；证据与脱敏规则同上，不挂原则判定 |

每个 hunter 的 brief = 前言 + 本切片信号（从 signals.md 摘录对应小节）+ `stacks.md` 里检测到的技术栈小节 + `map.md` + 探针输出路径 + 输出格式。L 档再把 `E plan` 的切片作为「重点模块」传给 hunter（跨模块搜索照旧）。S 档只覆盖 H1（S01–S05、S21）与 H3（S10、S11、S16–S18）的信号，由主线程内联完成。

## Hunter 输出
只输出 JSON：`{ "findings": [ … ] }`，每条形状同 `ledger.md` 的 findings 项（无 id；`principles[].read` 如实填）；末尾加 `"checked": ["…"], "not_checked": ["…"]`。不要自行标 `verified`。

## Verifier（只对 P0/P1 候选）
一个候选一个独立 verifier，prompt 要点：
```
只读对抗验证。待验证：[<severity>/<signal>] <title>；声称证据 <path:line>。
打开文件、调用方、守卫、配置，主动尝试**证伪**：是否存在 guard / 调用方处理 / 配置 / 死代码条件使其不成立？是否命中该信号的「不算熵」？
证据不足以明确支持 → confirmed=false。reason 里给出 file:line。凭据写 [REDACTED]。
只输出 {"confirmed": bool, "reason": str}。
```
`confirmed=true` → `verified:true`；`false` → `verified:false` + `verify_reason`（merge 记入 dismissed）；verifier 失败/缺席 → 保留并标 unverified（不删）。

## 失败语义
hunter 失败或超时：`meta.hunters.Hx = "failed:<原因>"`，报告写"Hx 未完成"，**绝不呈现为零发现**；该切片的信号在"未检查"里列出。重派最多一次。

## 只读证明
结束时对比开始时的 `git status --porcelain`：除已存在的 `.entropy/`（或 `docs/entropy/`）外不应有任何变化；有变化 → 立刻报告并还原由你自己造成的改动（不要碰用户原有的修改）。
