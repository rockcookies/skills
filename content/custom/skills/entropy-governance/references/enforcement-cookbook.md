# 机器防回归速查（先用项目已有工具，扩展配置而非新增依赖）

选最便宜、误报最少的一种。每条规则都配负例 fixture（见下）。

## Go

- **禁止某包被某层引用**：golangci-lint 的 `depguard`（按目录写 allow/deny）；或一个 `go test`：用 `go list -deps -f '{{.ImportPath}}' ./path/...` 断言不含被禁包。
- **禁止直接调用旧封装/标准库的某函数**：`forbidigo`（禁标识符）；更复杂的用 `go/analysis` 自写 analyzer，配 `analysistest` 与 `testdata`。
- **依赖方向 / 分层**：`go list` 驱动的架构测试，或 `go-arch-lint`、`arch-go`（后两者是新增工具，按 `deps` 开关处理）。
- **只允许某模块用某第三方库**：`gomodguard`，或 depguard 的 `files` 作用域。

## TypeScript

- **禁止导入某路径 / 某包**：ESLint 内置 `no-restricted-imports`（`paths` / `patterns`）、`no-restricted-syntax`（按 AST 选择器禁写法）。
- **模块边界**：`eslint-plugin-boundaries`，或 `dependency-cruiser` 的 `forbidden` 规则（含 `no-circular`、跨 package 引用、`pnpm` workspace 边界）。
- **死代码 / 未用导出**（Deletion over Accumulation 的天然检查）：`knip`。
- **复杂规则**：`ts-morph` 或 TypeScript compiler API 写架构测试，放进 vitest；或写自定义 ESLint 规则并用 `RuleTester`。
- **类型层面**：用 branded type、`never` 穷尽检查、把标准实现作为唯一能构造某类型的入口。

## 通用

- CI 里的 grep 守卫（只在无法用 AST 时使用，明确写出误报边界）。
- CODEOWNERS 保护权威实现目录。
- 把检查挂进已有的 `mise` / `turbo` / CI 任务，保证本地与 CI 同一入口。

## 负例 fixture 模式

1. 建专用目录（如 `tools/guards/fixtures/`），放一份**违反该规则**的最小样例。
2. 写一个脚本/测试：对 fixture 运行检查，**断言退出码非 0 且报出预期规则名**。
3. 把该测试挂进 CI。规则被误删、被配置覆盖或工具升级失效时，这个测试会先红。
4. fixture 目录要从产品构建、产品 lint 的主扫描范围中排除，避免污染。
