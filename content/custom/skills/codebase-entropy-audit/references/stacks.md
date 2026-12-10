# 技术栈搜索模式

`E plan` 会列出检测到的技术栈（来自 go.mod / package.json / pom.xml / pyproject / Cargo.toml 等清单里的依赖）。hunter 按下表**调整搜索模式**，不是照抄。命中只是线索，仍要过信号的「不算熵」。
每节按信号列模式；没列的信号用通用做法。已知噪声要先排除（生成代码、mock、迁移文件、测试夹具）。

## Go（echo / gin / huma / gRPC / gorm / asynq / eino …）
| 信号 | 线索 |
|---|---|
| S01 | `json:"…"` / gorm tag 与前端类型、SQL migration 各写一份；huma/OpenAPI 生成物与手写 client 并存 |
| S02 | 注册表 `map[string]…`、`switch` 枚举缺 case（`exhaustive` lint）、`var _ I = (*T)(nil)` 缺失、`iota` 与 `String()` 不同步 |
| S03 | `os.Getenv` / `viper.` / `flag.` 散读；默认值写在构造函数与 struct tag 两处 |
| S06 | `go list -f '{{.ImportPath}} -> {{join .Imports " "}}' ./...` 对照目标分层；handler 层出现 `gorm`/`database/sql`；`init()` 注册副作用（Go 无包环，跨层才是问题） |
| S07 | 方法逐个委托给内嵌字段的 struct；接口定义在实现旁、只有一个实现 |
| S08 | `Bind`/`json.Unmarshal` 之后内部层层 `if x == nil`；handler 直接用 `map[string]any` |
| S11 | `staticcheck`（U1000）、`deadcode ./...`；声明了 `Start/Stop` 却没人接线；仅测试引用 |
| S16 | `_ = err`、`if err != nil { log; return nil }`、`recover()` 吞 panic；`fmt.Errorf("…: %v", err)` 没用 `%w` 导致错误链断掉；`defer Close()` 忽略错误通常是噪声，别当主发现 |
| S17 | asynq/cron 任务非幂等；分布式锁无过期或续期；`os.CreateTemp` 无清理 |
| S21 | 手写 slice/map 工具而 `slices`/`maps`/`cmp` 已有；手写 `min/max`、`errors.Join` 式聚合；已依赖 `golang.org/x/sync` 却手写 `WaitGroup+err`（errgroup）；`samber/lo` 已在依赖又自写同类函数。有意零依赖的 `pkg/*` 不算 |
| S18 | 包级 `var`/`map` 并发读写；`go func` 没有 ctx；`sync.Mutex` 包住大段业务 |
| S20 | `t.Skip` 无理由；唯一断言是 `err == nil`；mock 返回值与被测对象互相耦合 |
噪声：`*.pb.go`、`*_gen.go`、`mock*`、`testdata/`。

## TypeScript / Node（Fastify / Nest / Drizzle / zod / oRPC …）
| 信号 | 线索 |
|---|---|
| S01 | zod schema 与手写 `interface` 并存；Drizzle schema / DTO / OpenAPI 三份；前后端共享类型包之外又各写一份 |
| S02 | `Record<string,…>` 注册表与 union 类型键集不同；`switch(type)` 缺 `never` 穷尽；路由表与菜单配置各一份 |
| S03 | `process.env` 散读；`.env.example` 与代码不一致；各包各写默认值 |
| S06 | `import … from '../../<其它包>/src'` 越包；barrel `index.ts` 循环（`madge --circular`）；包依赖方向与目标分层相反 |
| S08 | `req.body as X`；Fastify 路由缺 schema；zod parse 放在内部而不是边界 |
| S09 | `any`、`as unknown as`、`@ts-ignore`；id 全是 `string`；为不变量而设的可选字段 |
| S11 | `knip`、`ts-prune`；声明了 module/provider 但没人注入（Nest） |
| S16 | `catch {}`、`.catch(() => {})`、只 `throw e` 的 try/catch、`Promise.allSettled` 结果被忽略、`safeParse` 不看 error；`?.` 链掩盖必填字段 |
| S18 | 模块级 `let`/单例缓存无失效；多处写同一份 store |
| S21 | 手写 debounce/throttle/deepClone/formatBytes/sleep/retry/chunk，而项目已依赖 `es-toolkit`/`date-fns`/`ofetch`/`ufo` 等或仓库内共享包（`@repo/*`）已有；`structuredClone`、`Array.prototype.at`、`Object.groupBy` 等内置已够用。包名只是示例：以本仓库依赖清单为准，不推荐清单外的新包 |
| S20 | `expect(true)`；`.not.toThrow()` 当唯一断言；`vi.mock` 替掉被测模块；`snapshot -u` 无评审；`test.skip` |

## TypeScript / React（TanStack Query / zustand / antd / Tailwind …）
| 信号 | 线索 |
|---|---|
| S05 | 服务端数据被复制进 zustand/`useState`（应由 Query 持有）；`useEffect` 里同步 state；`queryKey` 缺影响结果的维度 |
| S01 | 设计 token 在 CSS / TS / JSON 各一份；表单 schema 与表格列定义各写一遍字段 |
| S13 | 组件里多个必须同步的布尔 flag（`isLoading`+`isError`+`isEmpty`，应是判别联合）；多处 `switch(type)` 渲染分支 |
| S06 | 组件里直接 `fetch`/调 SDK 并写业务规则、请求与状态散在视图里（应在 hooks/store/service，视图保持纯粹）；深层无意义的 DOM 嵌套只当线索，不单独立项 |
| S12 | `DESIGN.md`/设计 token 文档与实际样式、组件用法不一致 |
| S14 | 巨型组件/巨型 hooks 文件，且近期高频改动 |
| S16 | 错误边界缺失或把所有错误渲染成空白；Query 的 `onError` 全局吞掉 |
| S19 | 命名/目录/样式规范只在文档里，没有 eslint/stylelint 规则 |

## Python（Pydantic / FastAPI / SQLAlchemy …）— 沿用 codebase-audit 的模式
| 信号 | 线索 |
|---|---|
| S01 | `Field(alias=…)` 与前端属性名对不上；`model_dump(by_alias=True)` 的键 |
| S02 | 路由/handler/builder 注册表之间键集不同；`@app.get/post`、`include_router()`、`Depends()` 声明了没执行 |
| S03 | `os.getenv()` 散读；`Settings(BaseSettings)` 存在但从未实例化；`.env` |
| S05 | `hashlib` 构造的缓存 key 缺代码/prompt/模板版本；`pickle.loads` 无 schema 演进兜底 |
| S16 | `extra="ignore"` / `exclude_none=True` 静默丢字段；`except Exception: pass`；`logger.debug/warning` 后返回默认值 |
| S17 | 启动没有调用 `persist/restore`；`mktemp` 后异常路径不清理 |
| S18 | 模块级 dict/计数器；async 里 `time.sleep` 阻塞事件循环（后者是 bug，不是熵，走 B 透镜） |

## Java（Spring Boot / MyBatis / Maven 多模块）
| 信号 | 线索 |
|---|---|
| S01 | DTO / Entity / VO 三套字段重复且无映射生成；前端类型镜像 |
| S03 | `@Value`、`System.getenv`、多份 `application-*.yml`；`@ConfigurationProperties` 才是应有的唯一入口 |
| S06 | 跨模块直接依赖别人的 Mapper/Repository；Controller 里写业务；`jdeps -R`、ArchUnit |
| S08 | 缺 `@Valid`；Controller 参数用 `Map` |
| S11 | `@Deprecated` 仍有活调用方；未被注入的 bean |
| S16 | `catch (Exception e) {}`、`e.printStackTrace()`；`@Transactional` 自调用失效或吞异常 |
| S17 | `@Scheduled`/Quartz 任务非幂等 |
| S18 | 静态可变字段；共享的 `SimpleDateFormat` |
| S20 | `@Disabled` 无理由；`assertTrue(true)`；Mockito 把被测行为 stub 掉 |

## Rust（serde / axum / actix）— 沿用 codebase-audit 的模式
`#[serde(rename…)]` 与前端对不上（S01）；`deny_unknown_fields` 缺失、`skip_serializing_if`/`default` 造成静默差异（S16）；`let _ = expr`、`unwrap()`、`.ok()` 丢错误（S16）；`impl X` 方法过多、文件过长（S14）；`mod` 声明了但没接线（S11）；手写 `Display`/`Error`/迭代器工具而 `thiserror`/`anyhow`/`itertools`/`strum` 已在依赖（S21）；本可用 `?` 的 `match`+`return Err` 或 `unwrap`（S16）。

## Monorepo 与全栈
- 前后端同时存在时，**契约一致性**是最值得花时间的地方：两边都读，包括渲染管线——后端能产出的类型 vs 前端有没有渲染器；后端发但前端不读 / 前端读但后端不发的字段；未知类型时是崩溃、空白还是优雅降级；序列化层是否静默丢字段（注意 zod 默认是 strip，`.strict()` 才会抛）。
- 跨栈重复：同一常量/枚举/校验规则在两个栈各写一份（S01）。
- 工具链：`mise.toml` / `turbo.json` / `package.json scripts` 与 CI 里的命令不一致（S19）；`pnpm-workspace.yaml` 之外的包依赖声明。
- 变更扩散（S15）在 monorepo 里最容易被低估：统计"新增一种 X"需要改的包数。

## 扩展一个新栈（别在别处加）
1. 在本文件新增一节：检测标记、每个信号的搜索模式、探针命令（同步写进 `probes.md`）、已知噪声。
2. 在 `scripts/entropy.mjs` 的 `detectStacks` 里加一条标记，让 `E plan` 能识别它。
3. 在 `evals/` 里补一个带预期信号的小夹具（见 `evals/README.md`）。
