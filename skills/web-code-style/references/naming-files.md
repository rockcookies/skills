# 文件、目录与测试文件命名

前后端通用，参考 Angular / Nest 的 `<name>.<role>.ts`。前端组件与 Hook 文件的导出名见 `naming-react.md`，服务端的布局与角色见 `naming-server.md`。

## 默认：`<name>.<role>.<ext>`

全部 kebab-case。`.` 分隔 name 与 role 两段，`-` 只连接段内的词。**点前面是什么，点后面是做什么**：name 说明它围绕什么，role 说明它的职责。自描述的文件可以省略 role。

| 形状 | 用于 | 例 |
|---|---|---|
| `<domain>.<role>.ts` | 文件承载该领域在这一层的全部内容 | `user.service.ts`、`user.repository.ts`、`user.types.ts` |
| `<name>.<role>.ts` | 文件只围绕领域里一个具体的动作或事物，name 多词用 `-` | `create-user.command.ts`、`user-profile.mapper.ts`、`order-status.types.ts` |
| `<domain>.<role>.ts`，role 多词 | 单词 role 不够精确 | `order.status-machine.ts`、`user.password-hasher.ts` |

- name 带上领域词，让文件名脱离目录也能认出归属（编辑器标签页、全局搜索、堆栈）：`user.service.ts`，不是 `service.ts`。
- 常见通用角色：`.api`、`.service`、`.repository`、`.validator`、`.mapper`、`.parser`、`.factory`、`.command`、`.query`、`.schema`、`.types`、`.constants`、`.config`。不是白名单。服务端专属角色见 `naming-server.md`。
- 多词 role 保持 kebab（`.status-machine`）。同一个意思在整个仓里只用一个写法。
- name 取名词，不取函数名：`date.ts` 导出 `formatDate`，不写 `format-date.ts`。动作本身就是对象的 `.command`、`.query` 例外（`create-user.command.ts`）。
- 不把 role 写成 name 的词段（`user-service.ts` ✗），不给自描述的文件硬加 role，不用 `UserService.ts`、`user_service.ts`。
- 点后面最多一个 role 段，不写 `user.service.impl.ts` 这类多层后缀。
- 框架保留的入口与路由文件名（`page.tsx`、`layout.tsx`、`route.ts`、`main.tsx`）遵守框架契约。

## 禁止 `utils` / `helpers` / `common` / `misc`

裸用或作 role（`order.utils.ts`）都不行，它们不传达职责。按职责拆：`date.ts`、`url.ts`。唯一例外：shadcn 要求的 `lib/utils.ts`，只放 `cn`，其他代码不进去。

## 一概念一文件

通常一个主导出，或一组紧密相关的函数。拿不准时选更小的文件。

`index.ts` 只做重导出，主实现放在具名文件里。

## 目录

目录名 kebab-case。按领域分目录，一个领域一个目录，目录里的文件都带这个领域词：

```text
user/
├── user.route.ts
├── user.service.ts
├── user.repository.ts
├── user.schema.ts
├── create-user.command.ts
└── user.service.test.ts
```

全仓选一种布局并保持一致。不禁止 `hooks/`、`components/` 这类按类型分的目录，但不要把无关文件堆进同一个抽屉。

## 测试文件

- 后缀默认 `.test`，全仓只用一种；仓已用 `.spec` 的，跟仓。
- 位置默认与源码同目录；仓已用同级 `__tests__/` 的，跟仓。不把无关测试堆进顶层 `tests/`。
- 文件名 = 源文件全名 + 测试后缀：`user.service.test.ts`、`user-card.test.tsx`、`use-auth.test.ts`。
- 集成测试加一段：`user.integration.test.ts`、`api.e2e.test.ts`。
- 测试专用 helper 与 fixture 放 `fixtures/` 或 `__tests__/`，或加 `test-` 前缀：`create-test-server.ts`。

`describe` / `it` 的描述不在本技能范围。
