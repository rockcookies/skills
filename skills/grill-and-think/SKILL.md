---
name: grill-and-think
description: >-
  跨运行时设计流水线：先进入计划模式，再拷问 → think 审查并出计划 → 批准后实现 →
  check。用户说 grill-and-think、拷问深思、设计落地流水线时触发。默认把本次请求一起计划；仅当编号项跨包或跨层时提示分片，用户确认后才切开。Not for live
  incident 排障 (→ hunt).
when_to_use: >-
  grill-and-think, 拷问深思, 设计落地流水线, 功能流水线, grill then think
user-invocable: true
metadata:
  author: rockcookies
  version: 2.0.0
---

# 功能流水线：拷问 → 深思 → 实现 → 审查

跨运行时通用（任意支持 Agent Skills 与计划模式的宿主）。本技能编排现有 skill 的顺序与闸口；Stage 1 直接按 `grilling`（`--docs` 时再加 `domain-modeling`）、`think`、`check` 的 SKILL.md 运行。不要经 `grill-me` / `grill-with-docs`（二者为 user-invoked，`disable-model-invocation: true`，其它 skill 调不到）。列出的 skill 缺失时停下并报告缺哪个，不要假装模拟。

阶段之间等宿主 UI 批准或用户明确批准后再进入下一阶段。

## 输入

要构建的粗略想法（slash 参数或当前消息）。没有想法时先问清楚，再进入 Stage 1。

参数含 `--docs` → Stage 1 读并遵循 **grilling** + **domain-modeling**；否则只读并遵循 **grilling**。

### 分片闸口

默认把用户给出的全部需求纳入同一轮计划。

仅当用户用编号列出、且指向**不同包或不同层**的独立改动时：先提示建议切法（本轮第一项，其余下一轮），等用户确认、改切、或选择全部一起。未确认则全部一起计划。同一切片内的配套改动（实现 + 测试 + 配置）不算多项。

若同时触发重新设计路径：先走分片闸口，再对留下的范围做重新设计拷问。

## 前置：计划模式

**完成标准：** 已在计划模式。

已在计划模式 → 直接 Stage 1。未在 → 用宿主计划模式切换能力（若有）并说明原因，否则请用户切换后等待。不确定视为未在：请求一次并等待。进入之前与计划模式期间：只读探查、拷问、写计划，不改项目文件。

## Stage 1 —— 拷问（Grill）

**完成标准：** 设计树每个分支已钉死；已写出「已对齐需求」摘要（问题、范围、明确不做的事、关键决策）。走了重新设计路径时，摘要还必须列出继承的决策、作废的决策。还有开放问题就继续追问，不总结、不往下推进。

### 重新设计路径

**触发：** 用户要跳出当前架构、重新设计、当前设计不够优雅、或要全新设计思路。`hunt` 与只读查阅不走这条。

新设计拷问开始前必须按序完成：

1. **抽出：** 从工作区被点名的模块读出现有关键架构决策（代码与现有文档）。未点名模块则先问是哪一块。抽不出任何当前决策（全新模块）→ 跳过 2–3，直接普通拷问。
2. **诊断：** 拷问哪里不够优雅。用户可以说不知道；对照已抽出的决策指出张力，仍由用户裁定。
3. **继承/作废：** 每条关键决策点名继承或作废。未点名的视为仍有效。
4. **新设计：** 再进入下方拷问步骤。作废项可改；继承项不再重开。

### 拷问

1. 读取并遵循 **grilling** skill（若可用技能目录有其 `fullPath` 则 Read 该文件；否则按约定路径找 `grilling/SKILL.md`）。参数含 `--docs` 时，同时读取并遵循 **domain-modeling** skill，在拷问过程中产出 ADR / glossary。主题为上面的想法（若走了重新设计路径，主题已含继承/作废结论）。不要调用 `grill-me` / `grill-with-docs`。
2. 按 grilling 连环追问，直到设计树钉死。
3. 写简短的 **「已对齐需求」摘要**。

## Stage 2 —— 审查并出计划（Think checklist + 宿主计划）

**完成标准：** think 审查清单全部通过；decision-complete 计划已写出；已停在宿主计划批准闸口。

把「已对齐需求」当作问题陈述。跑 think **审查清单**，不再开第二轮面试，也不把已钉死的问题再问一遍。

读取 **think** skill，只用下列节当检查清单：

- Check for Official Solutions First
- Simplicity Gate
- Validate Before Handing Off
- Hard Rules（无占位、阶段可独立合并、禁止 Phase 0）
- Output：Building / Not building / Approach / Key decisions

审查失败：缩范围或改方案后再出计划；只交出已过关的计划。

审查通过后，用宿主计划工具写出决策完整的计划；无独立计划工具则在计划模式对话里写完整计划。计划必须包含：

- 选定方案与 rationale
- 一条否决的接近方案（或明确「无接近替代」）
- 脆弱假设（premise collapse）
- 可执行的验证命令 / 验收检查

**在这里停下。** 宿主计划 UI 的批准，或用户明确批准，就是 Stage 2 闸口。

## Stage 3 —— 实现（Implement）

**完成标准：** 已声明执行哪份计划；工作区相对计划无不安全漂移；计划中的实现项已落地。用户改计划而非批准时，改完回到 Stage 2，再等批准。

仅在用户于计划 UI 批准，或明确说「实现吧」「可以干」「Implement the plan」等之后开始：

1. 声明正在执行哪份计划，检查工作区相对计划是否漂移（`git status --short --branch -uall`）；漂移不安全则停下报告。
2. 按计划实现。

## Stage 4 —— 审查（Check）

**完成标准：** `check` 已用证据验证结果；完成台账与文件变更说明已呈现；已停在推送/合并/发布闸口。不提交。

实现完成后：

1. 调用 **check** skill，用证据验证结果。
2. 呈现：(1) 完成台账（done / n/a / remaining）；(2) 改动文件及一句话说明；(3) check 结论。若 check 给出推送/合并/发布等后续选项，只呈现给用户。
3. **在这里停下。** 等用户明确确认后再推送、合并或发布。不调用 `git-atomic-commit`，不自动提交。

## 交叉引用

- → `grilling`（`--docs` 时 + `domain-modeling`）：Stage 1；勿经 `grill-me` / `grill-with-docs`
- → `think`：Stage 2 审查清单（Official Solutions / Simplicity Gate / Validate / Hard Rules / Output）
- → `check`：Stage 4
- → `hunt`：线上故障 / 回归排障，不走本流水线
