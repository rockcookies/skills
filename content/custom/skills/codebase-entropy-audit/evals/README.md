# Evals

目标夹具：你的 `codebase-audit/evals/fixture`（刻意埋雷的 Python 小项目）。复制到隔离目录再跑，hunter 不得读 `expected-entropy.json`。

1. `/codebase-entropy-audit` 先走 plan：应识别出 Python/pydantic、源码约 150 行、推荐 S 档，且**不写任何文件、不启动 worker**。
2. `run M --lens=bugs` 审查该副本：除系统临时目录外，仓库里 `git status` 必须无变化（没 `--save` 就不能出现 `.entropy/`）。
3. 按 `expected-entropy.json` 打分：must 命中、should_downgrade 被降级、must_not 未出现；B 透镜条目（如 time.sleep 阻塞）只能出现在"相邻问题"，不能进原则矩阵。
4. 脚本冒烟测试（无需 Agent）：
   ```
   node scripts/entropy.mjs plan <fixture> --tokei=<path>      # 或不带 --tokei 测回退
   node scripts/entropy.mjs merge evals/sample-findings.json --ledger=/tmp/l.json --root=<dir>
   node scripts/entropy.mjs validate --ledger=/tmp/l.json --root=<dir>
   node scripts/entropy.mjs report --ledger=/tmp/l.json
   ```
   sample 里故意夹了一条流程原则和一条虚构原则，应被丢弃并给出 warn；B03 应单列、不进 `next`。
5. 对比评测：同一目标、同一模型，只在一组加载本技能；单次结果只说明这个任务，不代表普遍提升。
6. 新增技术栈时，补一个带预期信号的小夹具放这里。
