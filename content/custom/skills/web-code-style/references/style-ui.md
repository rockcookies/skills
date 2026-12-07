# UI 代码风格：组件、JSX、样式、文件内组织

通用规则见 `style-core.md`，完整示例见 `examples.md`。`components/ui/` 里的 shadcn 生成文件不适用。

## 组件只管展示

组件与 Hook 服务于当前 UI。与界面无关的纯逻辑外提为普通函数，组件只绑定数据与反馈。外提的条件见 `style-core.md`「读者负荷」：可独立测试，或多处复用。

`useEffect` 等生命周期入口里不塞长逻辑，提成有语义的函数再调用，并返回清理：

```ts
useEffect(() => {
  const stop = startBackgroundTask()
  return stop
}, [])
```

## JSX：只放轻量表达式，复杂推导上提

标准：读 JSX 时是否还要在脑子里求值。

- 可以留在 JSX 里：单次可选链、简单三元、一个 `&&` 守卫（条件须为布尔；值可能是 `0`、`NaN` 时改三元）、`label ?? 'Untitled'`。
- 必须上提到组件体：多步数组变换、嵌套三元、`map` 内的业务分支。

## 样式（Tailwind + shadcn）

- 类名顺序交给 formatter 插件，不手排。
- 条件类名写在 `cn(...)` 里：`cn('px-3', isActive && 'bg-accent', className)`。不用模板字符串拼接。
- 同一组件出现两个及以上互斥的视觉取值（`variant`、`size`）时，用 `cva`，不用嵌套三元拼类名。
- 内联 `style` 只给运行时才知道的值（坐标、动态宽度）。
- 重复三次以上的同一串类名，提成组件或 `cva` 变体，不复制粘贴。

## 文件内组织

组件、Hook 文件的顺序：

1. imports
2. 类型、常量、`cva` 变体
3. 主组件或主 Hook：props、处理器、hooks
4. 仅本文件使用的 helper
5. 文件末尾的 `export { ... }`

公开 API 在内部 helper 前面，读文件时先看到模板在用什么。一个文件一个主组件（或一个主 Hook）；复合组件的子部件、同一概念的小组件可共文件。

## Props 不当可变草稿

不改传入的 props 对象（`props.userId = next`）。要改的是本地 state 或回传的事件载荷。
