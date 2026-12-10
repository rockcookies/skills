# 确定性探针（先于 hunter 运行）

遵循 `principle-build-the-lever`：能用命令回答的先用命令，hunter 只做判断。探针输出是**代理指标**，必须在报告里写明命令、范围、局限（`principle-explain-the-number`），不得直接当作 finding。
工具没装 → 在 `meta.probes` 里写 `<tool>: 跳过(未安装)`，不要静默略过。输出落在 `E where` 给出的临时目录，只把摘要传给 hunter。`E plan` 已经列出了本机可用的探针。

## 规模（先于一切）
```
E plan [dir] [--scope=dir]   # 内部调用 tokei -o json，按语言/模块/大文件汇总；没装 tokei 会回退并标明是上界
tokei -f <dir>               # 看单文件代码行（代码行不含注释和空行，与 wc -l 不同）
```

## 范围与基线（tidy 用）
```
E plan --scope=auto            # 未提交 → 当前分支 → 整仓，自动选；输出 Tidy 行说明能否直接 tidy
E baseline detect|run|compare  # 项目自己的检查：改前记录、改后对比；只检测根 package.json 脚本、各 go.mod 目录、Cargo/pytest/ruff/mvn
E snapshot                     # 范围是未提交修改、要就地改之前
```
`baseline` 会执行项目的检查命令（CI=1，无 watch），可能产生 dist/coverage 等；它会列出运行后工作区的新增变化。monorepo 子包的检查用 `--cmd="名::命令"` 补。

## 依赖与现有能力（S21 的前提，每次现查，不凭记忆）
```
jq '.dependencies, .devDependencies' package.json           # 或各包的 package.json；先看仓库内共享包（@repo/*、workspace:*）
go list -m all | head -60                                   # Go：标准库（slices/maps/cmp/errors/slog）优先，再看这里
cargo tree --depth 1                                        # Rust
rg -n "^(export )?(const|function) (debounce|throttle|deepClone|formatBytes|sleep|retry|chunk|uniq|groupBy)" <src>   # 手写常见工具函数的线索
```

## 通用（所有语言）
```
git ls-files | xargs wc -l | sort -rn | head -40            # 候选巨型文件（S14，仅代理）
git log --since=6.months --name-only --pretty=format: | sort | uniq -c | sort -rn | head -40   # 高频改动
git log --since=6.months --pretty=format:%s | rg -i "revert|fix.*(again|same)|rename|move"      # 反复纠错线索（S19）
rg -n "TODO|FIXME|XXX|HACK|deprecated|legacy|compat|shim|v1/|_old\b|\bold_" -g '!*lock*'      # S10/S11 线索
rg -n "(os\.Getenv|process\.env|os\.getenv|System\.getenv)" -g '!*test*'                       # S03 读取点
npx --yes jscpd --min-lines 15 --min-tokens 80 --reporters json --output <tmp> <src>           # 重复代码（语义是否相同由 hunter 判断）
```

## TypeScript / Node
```
npx --yes madge --circular --extensions ts,tsx <src>        # S06 环
npx --yes knip                                              # S11 未用导出/依赖/文件
npx --yes dependency-cruiser --validate                     # 已有 .dependency-cruiser.* 时
npx tsc --noEmit                                            # 类型基线
rg -n "\bany\b|as unknown as|@ts-ignore|@ts-expect-error" <src>   # S09 线索（只看趋势，不数个数立项）
rg -n "catch\s*\(\w*\)\s*\{\s*\}|\.catch\(\(\)\s*=>\s*\{\}\)" <src>     # S16
```

## Go
```
go vet ./... && staticcheck ./...                           # S11（U1000 未用）
deadcode ./...                                              # golang.org/x/tools/cmd/deadcode，从 main 不可达
golangci-lint run                                           # 已有配置时
go list -f '{{.ImportPath}} -> {{join .Imports " "}}' ./... # 提取依赖边，对照目标分层找 S06（Go 无包环，但有跨层）
rg -n "_ = err|if err != nil \{\s*\}|recover\(\)" --glob '*.go'   # S16
rg -n "func init\(\)|sync\.Once|var \w+ = map\[" --glob '*.go'    # S18/S06 线索
```

## Python
```
vulture <src>        # S11
ruff check <src>     # 已有配置
lint-imports         # import-linter，已有 contracts 时
rg -n "except Exception|except:\s*$|pass\s*$" <src>   # S16 线索
```

## Java
```
mvn -q dependency:analyze                                   # 未用/未声明依赖
jdeps -R --multi-release <ver> <classes>                    # 依赖环/跨层
rg -n "catch \(\w+ \w+\) \{\s*\}|printStackTrace" --glob '*.java'
```

## 记录
每条探针一行：`命令 → 摘要 → 局限`，放进 `meta.probes`；原始输出不要整段塞进上下文（`principle-guard-the-context-window`）。
