# 通用代码风格：读者负荷、状态、控制流、函数、注释

前端与服务端通用。UI 专属见 `style-ui.md`，完整示例见 `examples.md`。

## 读者负荷

标准：读者能否在 30 秒内说清这段代码做什么、值从哪来、状态在哪变。做不到，问题通常是层数或状态范围。

- 只有一个调用者、只做转发的包装函数或 Hook：内联。
- 抽函数只在两种情况：多处复用，或是可独立测试的纯逻辑。只为让函数变短而拆出的单次使用函数，不抽。承载业务动作、生命周期阶段、资源清理或必须维持的不变量的函数不受此限，单调用者也保留。
- 状态范围从小到大选：局部变量、组件 state、模块或 store。能派生就派生，不用 effect 去同步两份状态。
- 不加兼容层、预留扩展点、「以后可能用」的抽象。

## 边界与守卫

外部数据（请求体、URL 参数、storage、第三方响应）在入口一次性解析成类型，用仓内的 schema 库。入口之后信任类型，不用 `?.`、`as`、默认值去掩盖本应成立的不变量。真正可选的值照常处理。

## 控制流

先处理错误与边界，主路径保持最浅缩进：

```ts
async function loadOrder(id: OrderId): Promise<Order | null> {
  const record = await orderRepository.find(id)
  if (record == null) {
    return null
  }
  if (record.isCancelled) {
    return null
  }
  return hydrateOrder(record)
}
```

条件含 3 个及以上操作数时，抽出表达业务意图的命名布尔；昂贵检查留在 `if` 里以保留短路。不给每个原子比较都起名：

```ts
const isOwner = resource.ownerId === user.id
const isPublicVerified = resource.isPublic && user.isVerified
if (isOwner || isPublicVerified || permissions.includes('override')) {
  allow()
}
```

**互斥状态不要用多个布尔。** 收成一个 union，让非法组合无法表示，再按状态查表，示例见 `examples.md`。

**分派怎么写：**

- 状态映射成一个值：查表，写成 `satisfies Record<Union, T>`，漏成员编译失败。
- 各分支执行不同逻辑：`switch`，`default` 走仓内的穷尽检查写法，新增成员时编译失败。
- 范围判断、复杂谓词、有先后顺序的守卫：`if` 加 early return。不写 `switch (true)`。

## 函数

- 短，单一职责。
- 参数 ≥3 个，或出现任何位置布尔参数（`f(a, true)`），改成 options 对象，调用处也用具名字段。热路径（逐帧渲染、tokenizer、parser）例外。
- 新增可选项时改 options 类型，不继续拉长位置参数。
- 参数顺序：输入在前，回调或目的地在后，与仓内现有 API 一致。

## 注释

只写 why（约束、权衡、非显然意图），不复述 what。删除被注释掉的死代码，交给版本控制。

非显然约束先问：能不能用类型、命名函数、测试或 lint 表达？能就编码，然后删掉注释。表达不了的（执行顺序、第三方 bug、平台限制、外部协议）保留 why 注释并写明原因。「这里很奇怪」类注释，先考虑重塑代码。

`@ts-ignore`、`eslint-disable` 这类抑制注释：先查那条规则抓的是不是真问题。是，改代码。不是，且仓内约定允许，用带原因的 `@ts-expect-error` 或限定范围的 disable。

```ts
// ✓ why：执行顺序无法从代码看出
// 必须先 flush 再 unmount，否则会丢数据
flush()
unmount()

// ✗ 复述下一行
// 设置 count 为 0
const count = 0
```
