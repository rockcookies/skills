# 通用命名

命名规则的唯一来源。

## 大小写与前缀

| 元素 | 约定 | ✓ | ✗ |
|---|---|---|---|
| 变量、函数、方法 | `camelCase` | `fetchUser` | `FetchUser` |
| 类、接口、类型 | `PascalCase`，接口不加 `I` | `Repository` | `IRepository` |
| 顶层字面量与配置常量 | `SCREAMING_SNAKE_CASE`，按角色命名 | `MAX_RETRY_COUNT` | `THREE` |
| 对象字面量（含查表对象）、局部 `const` | `camelCase` | `toneByStatus`、`defaultPagination` | `TONE_BY_STATUS` |
| 枚举式 `as const` 对象 | `PascalCase`，带同名类型 | `OrderStatus` | |
| 类内私有字段 | `#camelCase`；仓用 `private` 则跟仓 | `#token` | `_token` |
| 工厂函数 | `create*` | `createLogger` | `newLogger` |
| 泛型参数 | `T`，复杂用 `TKey` | `T`、`TKey` | `T1`、`Key` |

`SCREAMING_SNAKE_CASE` 只给数字、字符串、`RegExp`、字面量数组。名称表达角色，不表达字面值：`DEFAULT_TIMEOUT_MS`，不要 `TIMEOUT_30000`。

## 布尔

布尔变量、参数、字段加 `is` / `has` / `can` / `should` 前缀：`isLoggedIn`、`hasAdminRole`、`canWrite`、`shouldRetry`。

类型守卫用 `isX`（是不是）或 `hasX`（有没有），签名写 `value is T`，函数体必须真的验证。断言函数（`asserts value is T`，失败即抛错）用 `assertX`。不用裸动词（`checkX`、`validateX`）当守卫名。只查询真假、不收窄的函数返回 `boolean`：

```ts
function isUser(value: unknown): value is User { /* 实际校验 */ }
function assertUser(value: unknown): asserts value is User { /* 失败即抛错 */ }
function hasPermission(user: User, permission: Permission): boolean { /* 查询，不收窄 */ }
```

## 含义，不是类型

`users` 不是 `userArray`，`count` 不是 `countNumber`。类型名不加 `Struct`、`Object`、`Data`、`Type` 后缀。

## 概念名一致

同一业务概念在同一领域边界内只用一个词：`createUser`、`updateUser`、`deleteUser`，不要 `updateAccount` 配 `removePerson`。跨领域有意区别时在边界处写明，不强行合并。仓内有术语表时以它为准。

## 缩写当普通单词

缩写按普通单词处理，只首字母大写：

- PascalCase：`UrlParser`、`TtlCache`、`HttpClient`、`UserId`。
- camelCase：`urlParser`、`parseUrl`、`defaultTtl`、`userId`、`loadHttpUrl`。
- 常量照常全大写：`DEFAULT_TTL_MS`、`MAX_URL_LENGTH`。

平台与第三方契约的固定名称保持原样（`XMLHttpRequest`、`URLSearchParams`、`HTMLElement`），它们是引用，不是新命名。API、ORM、schema 推断出的字段键（`userId`）与本规则一致，不需要映射层。

## 函数

有副作用的用动词描述动作（`persistDraft`、`sendNotification`）；纯转换、计算、查询描述意图（`formatDate`、`calculateTotal`）。不用 `handleIt`、`doThing` 这类无信息名。

命名导出保持自描述：`import { parseUrl } from './url'`，不是 `import { parse } from './url'`；只有命名空间导入才去重复：`url.parse(raw)`。

## 事件处理器按动作命名

处理器名是做什么，不是触发它的事件：

```tsx
<button onClick={saveUserData}>Save</button>   // ✓
<button onClick={handleClick}>Save</button>    // ✗
```

只分派到多个动作函数的入口可以叫 `handleKeydown`。

## 作用域与长度成正比

短作用域用短名（`i`、`e`、`setState(prev => …)`），模块级用描述性名称。`signal`、`error` 不缩成单字母。

## 离散状态：不要数字枚举

用 string union；必须用运行时对象时用 `as const`：

```ts
type OrderStatus = 'pending' | 'paid' | 'cancelled'

const OrderStatus = {
  Pending: 'pending',
  Paid: 'paid',
  Cancelled: 'cancelled',
} as const
type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus]
```

## 判别联合与 branded type

本节只管命名；要不要用、怎么建模与转换以 `typescript-best-practices/references/patterns.md` 为准。brand 来自会校验的类型守卫，不用 `as`。

判别字段统一叫 `kind`，仓内只用一种，值用小写短词：

```ts
type SaveState =
  | { kind: 'idle' }
  | { kind: 'error', message: string }
  | { kind: 'saved', at: Date }
```

Branded type 与领域概念同名（`UserId`，不是 `UserIdType`）。brand 字段叫 `__brand`，`readonly`，业务代码不读写它。转换只发生在一个会校验的守卫加 `parse` 函数里：

```ts
type UserId = string & { readonly __brand: 'UserId' }

function isUserId(raw: string): raw is UserId {
  return raw.length > 0
}

function parseUserId(raw: string): UserId {
  if (!isUserId(raw)) {
    throw new Error('empty user id')
  }
  return raw
}
```

对象形状用 `interface` 还是 `type` 不强制，文件内保持一种。
