# 服务端命名（Node、Fastify、Drizzle）

通用命名见 `naming-core.md`，文件形状与测试见 `naming-files.md`。仓内已有约定、DBA 规范优先。

## 布局

按领域分目录，每个领域一个目录，文件用 `<domain>.<role>.ts` 或 `<name>.<role>.ts`：

```text
modules/user/
├── user.route.ts
├── user.service.ts
├── user.repository.ts
├── user.table.ts
├── user.schema.ts
├── create-user.command.ts
└── user.errors.ts
```

## 服务端角色

通用角色见 `naming-files.md`，这里是服务端常用的补充：

| role | 内容 | 导出 |
|---|---|---|
| `.route` | Fastify 路由插件 | `userRoutes` |
| `.plugin` | 跨领域的 Fastify 插件（装饰器、鉴权） | `authPlugin` |
| `.hook` | 生命周期钩子 | `requestLogHook` |
| `.service` | 业务编排 | `createUserService(deps)` |
| `.repository` | 数据访问 | `createUserRepository(db)` |
| `.table` | Drizzle 表定义 | `users` |
| `.relations` | Drizzle relations | `usersRelations` |
| `.schema` | 请求、响应、配置的校验 schema | `createUserBody` |
| `.errors` | 该领域的错误类与守卫 | `UserNotFoundError` |
| `.job` | 队列任务处理器 | `sendWelcomeEmailJob` |

service、repository 写成类还是工厂函数，跟仓。写成工厂时叫 `create<Name>`，依赖作为参数传入；写成类时叫 `<Name>Service`、`<Name>Repository`。

## 标识符

- 路由处理器与服务方法用动作加领域对象：`createUser`、`getUserById`、`listOrders`。读取单条用 `get`，读取多条用 `list`，查不到不报错用 `find`。
- 路由插件叫 `<domain>Routes`，用 `fastify-plugin` 包装的叫 `<name>Plugin`。
- 校验 schema 变量叫 `<action><Domain><Part>`，`Part` 取 `Body`、`Query`、`Params`、`Reply`：`createUserBody`。从它推断的类型用同名 PascalCase：`CreateUserBody`。
- 错误类叫 `<Thing>Error`，守卫叫 `is<Thing>Error`。

## Drizzle 与数据库

- 表变量用复数 camelCase：`users`、`orderItems`；库里的表名用复数 snake_case：`users`、`order_items`。
- 列在 TS 里是 camelCase（`createdAt`、`userId`），库里是 snake_case（`created_at`、`user_id`）。仓启用了 Drizzle 的 `casing` 选项就靠它映射，不逐列手写 snake 名。
- 行类型：`typeof users.$inferSelect` 命名为 `User`，`typeof users.$inferInsert` 命名为 `NewUser`。
- 外键列叫 `<单数表名>Id`（库里 `<单数表名>_id`）；时间戳叫 `createdAt`、`updatedAt`、`deletedAt`；布尔列同样加 `is` / `has` 前缀。
- 索引名 `idx_<table>_<cols>`，唯一约束 `uq_<table>_<cols>`。

## HTTP 与配置

- URL 路径段 kebab-case、复数名词：`/user-profiles/:userId`。
- JSON 字段、query 参数、路径参数 camelCase：`userId`、`pageSize`。
- 环境变量 `SCREAMING_SNAKE_CASE`，带应用前缀：`APP_DATABASE_URL`。解析后的配置对象 camelCase：`config.databaseUrl`。

## 队列与事件

- 任务类型、事件名用 `<domain>.<action>`，action 用 kebab-case：`user.send-welcome-email`。
- 处理器叫 `<动作短语>Job`（`sendWelcomeEmailJob`）；事件载荷类型叫 `<Domain><Action>Event`，action 用过去式：`UserCreatedEvent`。
