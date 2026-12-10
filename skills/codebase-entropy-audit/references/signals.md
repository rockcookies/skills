# 熵信号目录（S01–S21）

信号 = 仓库里可观察的症状，不是结论。每条 finding 必须挂一个信号 ID，并先过「不算熵」检查再上报。
`原则` 只列 **code 类**原则（`build-the-lever` 等 process 类不在此列）（可被判 violated / at-risk）；先读叶子（`node scripts/entropy.mjs show <id>`）再下判定，规则见 `verdicts.md`。
`锁定` 是修复后最强的防回归层，顺序见 `playbooks.md` 的 lock-in：架构 → 类型 → lint/CI → 测试 → 文档（最后）。

## A. 权威（谁说了算）— hunter H1

### S01 重复权威定义
- 看到：同一规则/常量/枚举/类型/schema 在 ≥2 处手写（前后端类型镜像、SQL 与 struct、token 在 TS/CSS/JSON 各一份、OpenAPI 与手写 client）；手写类型与依赖库已导出/可推导的类型重复（应 `typeof`/`ReturnType`/`z.infer`/生成类型）；同一概念多个名字、或同名异义（grep 可证，不是"名字不好听"）。
- 证明：列出各处定义 + 一个已经不一致或极易漂移的字段/值 + 各自的消费方。
- 不算熵：由权威 schema 生成且可重新生成（找到生成器和 CI 漂移检查）；有意把内部类型与对外 DTO 分开，以免内部形状外泄。
- 原则：`principle-laziness-protocol` `principle-type-system-discipline` `principle-foundational-thinking`
- 锁定：从权威 schema 生成并在 CI 校验无漂移；删掉手写副本。

### S02 键集漂移
- 看到：≥2 个 map/枚举/switch/配置共享同一键空间，但键集不同；"works for N 个、静默跳过 M 个"。
- 证明：两边键集、缺失的键、缺失时的实际行为（返回 None/空/默认）。
- 不算熵：差异有明确注释且有测试固化（如"仅部分类型支持"是产品决定）。
- 原则：`principle-model-the-domain` `principle-type-system-discipline` `principle-laziness-protocol`
- 锁定：让一个由另一个派生；`Record<Enum, …>` / 穷尽 switch；或键集相等测试。

### S03 配置与默认值分散
- 看到：同一设置在多个包里各自读取/各自给默认值；env 名不一致；代码用到但未声明、声明但没人读；冲突默认值。
- 证明：每处读取点 + 各自默认值 + 生产上实际生效的是哪个。
- 不算熵：不同语义的同名配置（证明语义不同）。
- 原则：`principle-laziness-protocol` `principle-boundary-discipline` `principle-type-system-discipline`
- 锁定：单一类型化 loader 在边界解析；lint 禁止在 loader 外直接读 env（`os.Getenv` / `process.env`）。

### S04 平行实现
- 看到：同一职责 ≥2 套实现（两个 HTTP client、两套重试、两种错误类型、两条数据抽取流水线）。
- 证明：各自调用方、语义差异清单；差异为 0 或只是偶然 → 熵；差异是真实业务语义 → 不是。
- 不算熵：隔离外部供应商的 adapter；为故障/安全隔离有意保留的第二实现。
- 原则：`principle-migrate-callers-then-delete-legacy-apis` `principle-laziness-protocol` `principle-minimize-reader-load`
- 锁定：删一套；`no-restricted-imports` 指向保留的那套并在报错中点名。

### S05 派生/影子状态
- 看到：缓存、UI store、DB、内存各有一份可写副本，靠同步代码维持；缓存 key 没覆盖影响输出的全部维度（代码/schema/prompt 版本）。
- 证明：状态 → 写入者 → 读取者 → 失效路径；找一个写入者不更新其它副本的路径。
- 不算熵：只读派生且有统一失效点。
- 原则：`principle-foundational-thinking` `principle-minimize-reader-load` `principle-separate-before-serializing-shared-state`
- 锁定：派生代替同步；缓存 key 由输入单点构造并有版本维度。

### S15 变更扩散（散弹式修改）
- 看到：加一个变体/类型/字段要同时改 N 个无关文件；`git log` 里一组文件总是一起改。
- 证明：列出"最常见扩展操作"必须改的确切文件清单（作为一条 finding）；或共变文件对统计。
- 不算熵：N 个文件是同一分层的自然投影且有生成/检查兜底。
- 原则：`principle-model-the-domain` `principle-laziness-protocol` `principle-foundational-thinking`
- 锁定：把分支散落点收敛成一张表/注册表/判别联合，新增变体只改一处。

### S21 重造已有能力
- 看到：手写实现与标准库、项目已有依赖、仓库内共享包（`@repo/*`、`pkg/*` 等）已提供的能力重复（深拷贝、防抖、日期与字节格式化、重试、并发组、slice/map 工具、安全 JSON 解析、URL 处理……）；仓库里已有两个近似的 util。**新增依赖也算**：为一个小函数拉进新包，或引入与现有依赖重叠的包。
- 证明：手写位置 + 现有等价能力的**确切符号**（标准库/依赖/共享包的导出名或 `path:line`）+ 语义差异清单（差异为 0 或只是偶然 → 熵；差异是调用方依赖的真实语义 → 不是）。依赖清单每次从 `package.json`/`go.mod`/`Cargo.toml` 现查，不凭记忆推荐库。替换后用 `E baseline compare` 证明行为未变。
- 不算熵：为目标运行环境的 polyfill/兼容；**有意零依赖**的库或包（依赖方向就是设计约束）；隔离供应商的薄封装（有第二实现或真实用途）；与标准库语义确有差异且有测试固化；有性能证据的专用实现。
- 原则：`principle-laziness-protocol` `principle-subtract-before-you-add` `principle-minimize-reader-load`
- 锁定：删手写副本；`no-restricted-imports`/`depguard` 指向保留的那个，报错点名正确做法。

## B. 边界与结构（谁能碰谁）— hunter H2

### S06 边界泄漏与依赖环
- 看到：跨域直接 import 内部、domain 依赖 infra、路由里写业务、跨域写库、包级循环、`init()`/导入副作用注册。
- 证明：import 路径 + 一个因此无法独立修改/测试的具体例子。
- 不算熵：有意的 composition root；框架要求的注册点。
- 原则：`principle-boundary-discipline` `principle-minimize-reader-load` `principle-foundational-thinking`
- 锁定：目录/包可见性（`internal/`、`exports`）使错误 import 编译失败；dependency-cruiser / go-arch-lint 规则。

### S07 浅层包装
- 看到：只转发参数/结果的 wrapper、只有一个调用方的 adapter、没有第二实现的接口、泄漏底层类型的 facade。
- 证明：Deletion Test —— 删掉这层，复杂度消失还是扩散到调用方？只是挪到调用方才算有效封装。把结论落成可复核证据：删除后基线检查无回归、全仓无残留引用。拆文件/拆模块新产生的每一层同样适用（≥2 个调用方或真实第二实现才成立）。
- 不算熵：测试 seam、故障隔离、供应商隔离，且有真实第二实现或明确用途。
- 原则：`principle-minimize-reader-load` `principle-laziness-protocol`
- 锁定：内联删除。处方优先"删掉整层"，不要"润色这一层"。

### S08 校验错位
- 看到：外部数据（CLI/配置/网络/RPC/DB 行）未在边界解析、在内部层层判空；或内部反复重复校验同一不变量；framework/transport 类型进入公共面。
- 证明：数据进入点 + 深处的 guard；说明该 guard 守的是不是"本不该存在的状态"（是 → 同时是 S16）。
- 不算熵：真实的信任边界（插件、跨进程）。
- 原则：`principle-boundary-discipline` `principle-type-system-discipline` `principle-subtract-before-you-add`
- 锁定：boundary 处 parse 成领域类型；内部签名只接受已解析类型。

### S09 类型弱化
- 看到：id 全是 `string`/`int`、`any`/`unknown`/`interface{}`/强转扎堆、为不变量而设的可选字段、非穷尽 switch、与权威 schema 平行手写的形状。
- 证明：具体的混用风险或已发生的错配；不能只数 `any` 的个数。
- 不算熵：真正的动态边界（序列化层）且已在边界收窄。
- 原则：`principle-type-system-discipline` `principle-model-the-domain`
- 锁定：品牌类型/判别联合/生成类型；lint 禁止新增 `any`（只拦增量）。

### S13 条件膨胀 / 缺失的领域模型
- 看到：if/else/switch 链在多个文件重复；两个必须同步的布尔；同一形状假设在多处各写一遍；一个 PR 又加一个特判分支。
- 证明：重复分支的位置清单 + 一次实际要同步修改的例子。若是布尔标志：写出 n 个标志与真实合法状态数，并列出至少一个**可达的非法组合**（如 `isLoading && isError`）。
- 不算熵：形状清晰、局部、不会增长的普通分支（保持无聊代码）；彼此正交、各自独立变化的布尔（不构成状态机）。
- 原则：`principle-model-the-domain` `principle-minimize-reader-load` `principle-laziness-protocol`
- 锁定：状态机/注册表/判别联合/表驱动，使分支消失而不是集中。处方先问：有没有"重构一下视角就让这些分支整体消失"的 code-judo？

### S14 巨型文件与上帝对象
- 看到：文件 ≥1000 行（行数只是代理指标）、类/模块有 ≥2 个互不相干的变更理由、近期高频改动。
- 证明：`git log` 改动频率 + 文件内相互独立的概念清单；只数行数不够立项。
- 不算熵：生成代码、数据表、稳定且单一职责的长文件。
- 原则：`principle-minimize-reader-load` `principle-model-the-domain`
- 处方：按职责与变更理由拆，不按行数切；拆出的每一层仍受 S07 约束。
- 锁定：行数 ratchet（只拦"从 <1000 变成 >1000"或继续增长），不要一次性全量失败。

## C. 残留（没清理干净的）— hunter H3

### S10 新旧双轨
- 看到：v1/v2、`legacy_`/`deprecated` 仍有活调用方、永久 feature flag、没有 owner/退出条件的兼容 shim、迁移做了一半。
- 证明：新旧两条路径各自的调用方 + 缺失的退出条件；新代码仍可复制旧路径。
- 不算熵：真实外部契约的兼容窗口，且有 owner、退出条件、到期版本 → 登记为 `accepted` 并写 note。
- 原则：`principle-migrate-callers-then-delete-legacy-apis` `principle-subtract-before-you-add`
- 锁定：迁完删旧；lint 禁止 import 旧路径。

### S11 死代码与幽灵声明
- 看到：无引用的代码/stub/空实现；声明了但从不执行的 hook/handler（`persist()`/`restore()` 没人调）、声明了没人读的配置、孤儿引用。
- 证明：全仓引用搜索 + 排除反射/动态注册/插件/codegen/外部消费者。再做消融：删除（或临时注释）后基线检查无回归；证明不了 → 不删，登记 `blocked`。
- 不算熵：公开 API 的有意保留（有版本策略）；框架约定入口。
- 原则：`principle-subtract-before-you-add`
- 锁定：`knip` / `ts-prune` / `staticcheck U1000` / `deadcode` / `vulture` 进 CI（只拦增量）。

### S16 症状掩盖
- 看到：`except: pass`/空 catch/`_ = err`、warning 后返回默认值且调用方当成功、重试/钳制/兜底盖住"本不该存在的状态"、序列化层静默丢字段；只 rethrow、或只记录再抛的 try/catch，重复判空；Go 里 `fmt.Errorf` 不用 `%w` 导致错误链断掉；Rust 里本可用 `?` 的 `unwrap`/`expect`。
- 证明：追到最早出错点；说明被处理的状态是否合法（合法 → 在出错处处理；不该存在 → 兜底只是藏 bug）。
- 不算熵：合法状态在正确位置的显式处理；有意的降级且调用方可观察；信任边界（IO、外部输入、插件）上必要的处理与包装。
- 原则：`principle-fix-root-causes` `principle-boundary-discipline`
- 锁定：lint（errcheck / no-empty-catch）；类型化错误；为失败路径补测试。

### S17 非幂等的生命周期
- 看到：启动/迁移/清理/任务消费在崩溃或重试后不收敛；残留的锁/临时文件/半写记录无法判断过期；`mktemp` 后异常路径不清理。
- 证明：构造"上一次在每个可能的点崩溃"的推演，指出依赖残留状态的那一步。
- 不算熵：天然幂等的纯函数流程。
- 原则：`principle-make-operations-idempotent` `principle-fix-root-causes`
- 锁定：从现存状态推导每一步；写临时路径再 rename；加对账步骤 + 重复执行测试。

### S18 共享可变状态
- 看到：全局可变变量、多个 actor 写同一文件/key/对象、用锁代替"分离所有权"、模块级计数器。
- 证明：写入者清单 + 并发下的具体交错。
- 不算熵：确有单一写者不变量且已结构化串行（单写者/CAS/顺序阶段）。
- 原则：`principle-separate-before-serializing-shared-state` `principle-foundational-thinking` `principle-minimize-reader-load`
- 锁定：每个 actor 自己的文件/key/分支，读时再合并；确需共享时用结构化串行，不是靠注释。

## D. 执行（谁来保证）— hunter H4

### S12 文档与 Agent 规则互相矛盾或过期
- 看到：README/AGENTS.md/CLAUDE.md/各类 agent 规则文件与代码或彼此不一致；示例仍用已废弃写法（Agent 会复制最近的例子）；多处重复维护同一规则。
- 证明：规则原文 vs 实际代码的具体差异。
- 不算熵：历史 ADR（按时间点保留，应标注 superseded）。
- 原则：`principle-encode-lessons-in-structure` `principle-subtract-before-you-add`
- 锁定：一个权威文件，其余链接不复制；删掉过期示例。

### S19 规则只在文字里
- 看到：同一约定反复出现在 README/review 评论/Agent prompt；`git log` 里同类纠错/回滚 ≥2 次；本地命令与 CI 命令不同；手工同步仍无脚本。
- 证明：规则原文 + 至少两次真实违反（commit/PR/评论）+ 当前没有任何机器检查。
- 不算熵：需要判断力、无法机器表达的规则（保留为文档并附失败示例）。
- 原则：`principle-encode-lessons-in-structure`
- 锁定：按 `playbooks.md` 的 lock-in：架构 → 类型 → 报错点名修法的 lint → 测试 → 文档；并证明新检查在真实历史反例上会失败。

### S20 测试无力
- 看到：永真断言（`assert True`、`is not None` 当唯一检查）、期望值由被测代码自己算、桩替换了被测行为、断言内部调用顺序、无理由的 skip、snapshot 自动更新；关键契约/边界/历史 bug 没有测试。
- 证明：对一个测试做"改坏行为仍通过"或"只改内部就失败"的推演（`principle-test-behavior-not-implementation` 的两个想象编辑）。
- 不算熵：有意的 smoke 测试，且标明了范围。
- 原则：`principle-test-behavior-not-implementation` `principle-encode-lessons-in-structure`
- 锁定：改写为公共接口行为测试，删掉绑定实现的测试。

---

## 处方偏好（来自 thermos 与 repo-entropy，已归一）
- 能删就删：删一层、删一条路径，优于把同样的复杂度重新排列。
- 先问"是否存在重构视角让整类分支消失"，再谈抽取 helper。
- 复用已存在的规范实现，不要新增近似重复的 helper。
- 相关更新能原子完成就别留半应用状态；互不依赖的工作能并行就别串行（仅在能同时简化结构时才提）。

## 不要把这些自动记为熵
有意隔离外部供应商的 adapter · 业务语义不同的相似逻辑 · 有退出策略的版本兼容层 · 测试 seam/故障隔离/安全边界 · 有证据支持的性能专用实现 · 权威 schema 明确且可重新生成的镜像 · 为适配目标环境的 polyfill 与兼容 · 有意零依赖的库（依赖方向就是设计约束）。
检查四问：这段重复会造成规则漂移吗？这层抽象减少了调用方必须知道的事吗？这条依赖让变更传播范围变大了吗？删掉它真的减少总复杂度吗？

---

## 相邻问题透镜（B01–B04，仅 `--lens=bugs`，**不是熵**）
来自 codebase-audit 的安全/依赖/并发维度。它们是 bug 或风险，不是结构熵：单列在报告的"相邻问题"里，`principles` 通常留空（只有明确对应时才挂，如 `principle-fix-root-causes`），**不会被 `next`/reduce 自动接手**，修复应走各自的安全/缺陷流程。证据规则不变；凭据值一律 `[REDACTED]`。严重度沿用 P0–P3（critical→P0，high→P1，medium→P2）。

- **B01 安全基础**：硬编码密钥/默认凭据、SQL 拼接注入、用户输入进文件路径、不安全反序列化（`pickle.loads`、非 safe 的 yaml）、敏感数据进日志、生产 CORS `*`。
- **B02 依赖漏洞**：只分类**已运行的审计工具输出**（`pnpm audit`、`govulncheck ./...`、`pip-audit`、`cargo audit`、`mvn dependency-check`），工具输出本身即 observed 证据。critical = 可达路径上的 RCE 级且有 PoC；high = 可达路径上的已知漏洞；medium = 可达性不明。
- **B03 并发与资源**：真实竞态（先确认运行模型，如 asyncio 单事件循环内没有 await 的自增不是竞态）、async 里的阻塞调用、锁顺序、连接/文件句柄泄漏、无超时的外部调用。
- **B04 生产危险默认**：localhost URL、通配 CORS、debug 开关、默认口令作为生产默认值。
