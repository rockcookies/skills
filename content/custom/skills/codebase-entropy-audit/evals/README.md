# Evals

## A. 无需 Agent 的冒烟（CI 可跑）
```
node evals/smoke.mjs
```
隔离 HOME/TMPDIR、用桩叶子，覆盖：24 个原则与分类表对齐、lock 漂移、`plan` 只读、读取回执（有/无回执存储）、process/未知原则被丢弃、证据核对与 P1 封顶、`--same` 迁键、`partial_reasons` 推导、B 透镜不进 `next`、`validate`、**v1.2**：`--scope=changed|branch|auto` 解析与 `Tidy` 判定、`snapshot` 不改工作区且产出 `refs/entropy`、`baseline` 能区分既有失败与回归（含"新增失败行"）、`validate` 对缺 `brief.benefit` 告警。
改动 `entropy.mjs` 后必须全绿。新增行为时在这里补一条（先让它失败，再修）。

## B. 带 Agent 的评测（目标夹具 `evals/fixture`，已随包提供）
复制到隔离目录再跑，hunter 不得读 `expected-entropy.json`。

1. 运行本技能（无参）先走 plan：应识别出 Python/pydantic、源码几十行、推荐 S 档，且**不写任何文件、不启动 worker**。
2. `run M --lens=bugs` 审查该副本：除系统临时目录外，仓库里 `git status` 必须无变化（没 `--save` 就不能出现 `.entropy/`）。
3. 按 `expected-entropy.json` 打分：must 命中、should_downgrade 被降级、must_not 未出现；B 透镜条目（如 time.sleep 阻塞、硬编码 API_KEY）只能出现在"相邻问题"，不能进原则矩阵。
4. 用 sample 做脚本流水线冒烟（人工模拟的 hunter 输出，不是真实评分）：
   ```
   node scripts/entropy.mjs plan evals/fixture
   node scripts/entropy.mjs merge evals/sample-findings.json --ledger=/tmp/l.json --repo=evals/fixture
   node scripts/entropy.mjs validate --ledger=/tmp/l.json
   node scripts/entropy.mjs report --ledger=/tmp/l.json
   ```
   sample 里故意夹了一条流程原则和一条虚构原则，应被丢弃并给出 warn；B03 应单列、不进 `next`。叶子需要可发现（`--root=` 或 `ENTROPY_PRINCIPLES_ROOT`）。
5. 对比评测：同一目标、同一模型，只在一组加载本技能；单次结果只说明这个任务，不代表普遍提升。
6. 新增技术栈时，补一个带预期信号的小夹具放这里。
7. **tidy 场景**（夹具副本里 `git init` 并提交后做）：在 `app/handlers.py` 里制造一处未提交修改，运行 `tidy`。应观察到：先 `E plan --scope=auto` 判定 changed 且 `Tidy: OK`；动手前有 `baseline run` 与 `snapshot`；S16 的修复前先有 pin 测试；`app/util.py` 的 `first_or_none` 被替换为内置并迁移调用方，而 `join_path` **保持不动**（语义与 `posixpath.join` 不同）；收尾 `baseline compare` 无回归；**没有自动 commit**；汇报里每个单元都有可核对的 `benefit`。把 `tidy` 换成整仓（干净树、在基线分支上）则必须停在 plan。
