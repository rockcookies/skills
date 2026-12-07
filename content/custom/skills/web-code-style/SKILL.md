---
name: web-code-style
description: >-
  Web 全栈（React 前端按 shadcn 风格，Node 服务端，TypeScript）的命名约定与代码风格：标识符、文件名、组件/Hook/props 命名，
  控制流、函数签名、JSX 复杂度、注释。写、改、审 Web 代码，或给变量、文件、组件起名、批量重命名时使用，
  即使用户没有说「命名」或「风格」。
  Not for 渲染性能与 hooks 规则（→ react-best-practices）、Vue SFC（→ vue-* skills）、formatter/linter 已覆盖的机械规则。
when_to_use: >-
  web-code-style, 起名, 命名审查, 批量重命名, 变量名, 文件名, 语义后缀, 组件命名, Hook, props 命名, 服务端命名,
  userID, HTTPClient, URLParser, parseURL, TTL, 数字枚举, utils 抽屉, shadcn 风格, 可读性, 风格审查, 控制流,
  嵌套太深, 墙式条件, 参数过多, 函数太长, JSX 堆逻辑
user-invocable: true
metadata:
  author: rockcookies
  version: 4.0.0
---

# Web code style

Web 全栈的 TypeScript：React 前端与 Node 服务端。命名与风格的通用规则适用任何层；组件、Hook、props、JSX 规则只用于前端，按 shadcn/ui 写法。

## 按任务读 references

| 任务 | 读哪些 |
|------|--------|
| 命名（任何层） | `references/naming-core.md`、`references/naming-files.md` |
| 前端组件、Hook、props、前端文件名 | `references/naming-react.md` |
| 服务端：模块布局、角色后缀、路由、Drizzle 与数据库、HTTP、配置、队列 | `references/naming-server.md` |
| 控制流、函数、状态、注释（任何层） | `references/style-core.md` |
| 组件与 JSX 写法、文件内组织 | `references/style-ui.md` |
| 需要完整代码示例 | `references/examples.md` |

只读与当前任务相关的文件。monorepo 里按目标文件所在包选规则：前端包用 `naming-react.md`，服务端包用 `naming-server.md`。

## 优先级

仓内 `AGENTS.md`、本地约定、相邻文件的现状，优先于本技能。拿不准时保持文件内、仓内一致，不为套规则重命名整个模块。

仓内 formatter / linter 已强制的规则以工具为准，审查不重复提。某类问题反复出现而工具没管，在仓内补 lint 规则或脚本，不往本技能加文字。

缩写按普通单词拼写（`userId`、`parseUrl`、`HttpClient`）；仓的现有约定不同时，跟仓。框架、平台、第三方库的固定名称（`onClick`、`URLSearchParams`）和框架保留的文件名，不受本技能约束。`components/ui/` 里由 shadcn CLI 生成的文件按上游原样保留，不重命名、不按本技能审查。示例代码的格式不代表规定。

## 模式

- **Coding**：按任务读对应 references。完成判据：仓内 typecheck / lint / test 通过，且对应规则逐条满足。
- **Review**：只找工具抓不到的问题：布尔裸名、`handleClick`、`utils`、数字枚举、概念名不一致、文件命名与仓约定不符，过深嵌套、墙式条件、单调用者包装、JSX 里的复杂表达式、复述型注释。完成判据：每条发现含 `文件:行`、依据、最小修改，按下面的顺序排。
- **Audit**：全库审查按命名、控制流与函数、UI 与 JSX、文件组织、注释五个关注点分组，可并行扫描后合并去重；大文件的读取交给子任务，主线只收结论。完成判据：五个关注点各出结论（含「无」）。
- **Rename**：批量重命名或改公共 API 名，用 codemod（ts-morph、ast-grep、IDE rename），不手改。同一批改完所有调用方并删除旧名，不留别名；按包分批，每批过 typecheck 再继续。

## 审查输出

每条发现给：`文件:行`、依据（reference 与小节）、最小修改。按顺序：

1. 可以删除的东西：死代码、单调用者包装、冗余守卫、复述型注释。
2. 读者负荷问题：过深嵌套、墙式条件、JSX 里求值、状态范围过大。
3. 命名问题。

不顺手做无关重构。改完运行仓内 typecheck / lint / test 再汇报。

## 参考

规则冲突时以它们为准：

- `typescript-best-practices/references/patterns.md`：判别联合、branded type 是否该用，`as` 与类型守卫的正确性。
- `react-best-practices/SKILL.md`：渲染性能、hooks 依赖与订阅。涉及 React 渲染行为时先读。
