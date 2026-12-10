# 宿主适配（Cursor / Claude Code / Codex / ZCode / 其它）

目标：**同一份技能在任何宿主上行为一致**，宿主缺能力时按下表降级，并写进 `meta.host_degraded`，不得静默。本表是能力清单，不是安装教程；具体字段/路径以各宿主当前文档为准，不确定的地方写"探测"，不要猜。

## 开局探测（Preflight 里做一次）
逐项问：我有没有这个能力？有就用，没有就降级。不要按"我是哪个宿主"硬编码分支——宿主会升级。

| 能力 | 有 → 怎么用 | 没有 → 降级 | 记入 `host_degraded` |
|---|---|---|---|
| 只读子代理（并行） | 派 hunter/verifier/scout，brief 里写明只读，结束后核对 `git status` | 顺序自审：主线程按信号族逐个跑，**不得声称并行** | `no-subagents: sequential self-review` |
| 子代理只读强制 | 用宿主的只读/受限工具模式 | 只靠 brief 声明，并在结束时 `git status` 证明 | `readonly-by-brief-only` |
| 向用户提选择题 | plan 阶段用它选 S/M/L | 纯文字列出 S/M/L 与可选开关，等用户回复 | `no-choice-tool` |
| todo / 计划清单 | 用它列 run 阶段 | 在对话里维护一份文字清单，每阶段完成后更新 | `no-todo-tool` |
| 参数传递 | 取技能名之后的文本 | 从用户消息里读 `plan/run M/...`；没有就走 plan | — |
| 读取回执可写 | `E show` 正常记录 | 回执写不了（只读沙箱）→ `read` 只能自报，`merge` 会标 `read_source=self-reported` | `no-read-receipts` |
| 项目检查可执行（`baseline`） | `E baseline run/compare` | 沙箱里没装依赖、内网/镜像装不了、检查要联网 → 记 `baseline-unavailable`，汇报写"行为未经自动检查证明"，只做靠静态证据就能证明的单元，不新增依赖 | `baseline-unavailable` |
| 联网/拉依赖的探针 | 按 `probes.md` 跑 | 记 `meta.probes: <tool>: 跳过(原因)` | `probe-skipped:<tool>` |

## 技能目录与叶子发现
叶子的真身放一处，再 symlink 到各宿主，或直接用 `--root` / `ENTROPY_PRINCIPLES_ROOT` 指过去。`entropy.mjs` 默认搜索：`--root`、`ENTROPY_PRINCIPLES_ROOT`、本技能同级目录，以及 cwd / 家目录 / （WSL 下）`/mnt/c/Users/*` 里的 `.claude`、`.cursor`、`.agents`、`.codex`、`.zcode/skills`，另加 `$CODEX_HOME/skills`。找不到就 `E doctor` 看"searched roots that exist"，再用 `--root` 补。
- 叶子用 symlink 时按 realpath 去重，不会重复计数。
- 多份副本内容不同时，以 `principles.lock.json` 里的 sha 为权威副本；没有 lock 就取搜索顺序里第一份，并在 `principles` 输出里看到"copies differ"。
- 已知情形：上游 `harness/pstack/claude-code` 生成副本里，`principle-type-system-discipline` 开头多了一段"先读 Claude Code adapter"的指引，其余叶子与上游一致。导入请以 `pstack/skills/` 为源，这样叶子里不会出现指向不存在文件的引用。

## 前置元数据（frontmatter）
- 只放通用字段：`name`、`description`（单行、含触发词）、`disable-model-invocation: true`、`metadata`。
- 不依赖 `when_to_use`、`user-invocable` 这类只有部分宿主识别的字段。
- Codex 的隐式调用开关在 `agents/openai.yaml`（见同目录文件，字段名以其文档为准）。

## 调用语法
不写死。Cursor/Claude Code 常见是 `/codebase-entropy-audit run M`，Codex 常见是 `$codebase-entropy-audit run M`，其它宿主以其文档为准。对用户说话时，用"运行本技能并带参数 `run M`"这种中性说法。

## 设置/规则文件
本技能没有需要持久化的"模型设置"。如果以后要加（比如指定 hunter 用哪个模型），参照 pstack 的做法：按宿主分路径读取、不存在就用默认值，并且缺失时只提示一次，不阻塞。
