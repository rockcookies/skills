# reduce：把一条 ENT 变成"已删除、已迁移、已证明、已锁定"

会改代码。形状/证明/锁定的具体做法见 `playbooks.md`；每步括号里是该步依据的原则叶子，**先读叶子再执行**（`E show <id>`），并读这条 finding 里 violated/at-risk 的原则。

## 入口
`reduce ENT-003` · `reduce next`（`E next`：open、P0/P1 已验证、contracts 为 none/internal、有 `canonical_owner`、不是 B 透镜条目）· `reduce loop [N]`（按 next 连续做，默认 3）。

## 前置（不满足就不动手）
- `E validate` 通过；选中条目 `open` 且有 `brief.canonical_owner`。
- 工作区：干净 → 从当前 HEAD 建专用分支和 worktree（沿用仓库既有约定，否则放仓库外）。有用户未提交修改 → 不 stash、不 reset、不带入；改动不触及这些文件才继续，否则该条记 `blocked`。
- **复核仍成立**：在当前 HEAD 重做该信号的"证明"。已不成立 → `E set ENT-xxx status=resolved note="已消失于 <commit>"`，不改代码，换下一条。
- 下列一律不自动做，`E set ENT-xxx status=blocked note="<原因 + 需要的决定>"` 后换下一条独立任务：改变产品行为/业务语义；外部 API/事件/schema/持久化格式/SDK 契约；数据清理、不可逆迁移、生产操作；多个合理架构取决于未明确的产品/组织约束；无法判断外部消费者。

## 闭环（一个 ENT = 一个 commit）
1. **选形状。** 跨函数/模块边界或核心类型变化 → shape playbook；`route` 含 blast-radius → 先证明那个"它为什么安全"的关键事实。按"这个需求一开始就存在"重新推导目标结构，同时保留未变行为（`principle-redesign-from-first-principles`）。
2. **固定行为。** 在动结构**之前**写 characterization test 或等价性脚本并通过；类型检查与 lint 不算 pin（`principle-test-behavior-not-implementation`；pin playbook）。
3. **先减后加。** 先删死代码、单调用方 wrapper、冗余校验、孤儿引用（`principle-subtract-before-you-add`），再用最小改动达到目标（`principle-laziness-protocol`）。
4. **建唯一 canonical，迁移全部调用方，同一波删旧路径**（`principle-migrate-callers-then-delete-legacy-apis`）。生产代码、测试、脚本、示例、文档、生成器、其他语言客户端一并迁，不留双轨。批量机械修改先手工做一个单元，再写脚本/codemod 重跑验证（`principle-build-the-lever`）；按"每小步都绿"推进（`principle-sequence-verifiable-units`）。
5. **证明。** 在真实产物上证明，而不是"能编译"（`principle-prove-it-works`）：pin 测试、构建、lint、类型检查，加**删除核查**——全仓搜旧符号，含字符串、反射/动态注册、codegen、文档、配置、其他语言。跨模块改动再做 adversarial 复核。
6. **锁定。** lock-in playbook：能机器判定的规则不留在文档里（`principle-encode-lessons-in-structure`）；**证明新检查在真实旧写法上会失败**。
7. **减负核对。** 这次改动让读者更容易回答"X 从哪来、什么能改 X"吗？没有降低任何一处 reader load → 回滚（`principle-minimize-reader-load`）。
8. **翻转与记录。** 对每个原本 violated/at-risk 的原则，取新证据后 `E verdict ENT-xxx <principle> aligned --why=…`；`E set ENT-xxx status=resolved commit=<sha>`；`E validate`；`E report`。台账在仓库里（已 save）则随本 commit 提交，否则只在临时目录。
9. **提交。** 一个闭环一个 commit，消息写实际结果（对象、删了什么、迁了多少调用方）并带上 finding 的**标题与 key**。**不合并、不推送、不部署、不删远端资源。**

## 失败与停止
- 同一单元连续两次在同一道检查上失败 → 停止叠补丁。写下两次失败共同依赖的前提并直接验证（`principle-attack-the-premise`）；前提被证伪就重新设计，不加第三个 workaround。
- 中途耗尽预算 → `E set status=in-progress worktree=<路径> note=<做到哪>`，保证可恢复；不把半成品标 resolved。
- 可逆的事做了再说明，不为它停下来问；不可逆的事先停（`principle-never-block-on-the-human`）。

## 完成定义（每个 ENT）
根因已处理、canonical owner 清楚 · 已知调用方全迁、旧路径已删（或有真实契约 + owner + 退出条件并 `accepted`）· 行为经真实运行证明未变 · 规则已固化成机器检查且证明会失败 · 原则判定已带新证据翻转 · diff 只含本单元必要变更（不夹带格式化/批量重命名）· `validate` 通过 · 单独 commit。

**汇报**：条目、结构上改了什么、pin 了什么行为、删除核查结果、新增锁定及其失败证明、判定翻转、reader-load 变化、未能证明的部分。
