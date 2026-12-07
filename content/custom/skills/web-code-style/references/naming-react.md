# React 命名（shadcn 风格）

前端按 shadcn/ui 现行写法：函数组件、具名导出、`cn` 加 `cva`、`data-slot`、复合组件。通用命名见 `naming-core.md` 与 `naming-files.md`。

`components/ui/` 下由 shadcn CLI 生成或更新的文件按上游原样保留，不套本文件。仓已有自己的组件文件命名时，跟仓。

## 文件与导出

组件、Hook 和其余模块都用 kebab-case 文件名：

| 内容 | 文件 | 导出 |
|------|------|------|
| 组件 | `user-card.tsx` | `UserCard` |
| 复合组件 | `card.tsx` | `Card`、`CardHeader`、`CardTitle`… |
| Hook | `use-auth.ts` | `useAuth` |
| 非组件逻辑 | `user.api.ts` | `camelCase` / `PascalCase` |

- 具名导出，不用 `default`。框架要求 default 的入口（路由页、layout）除外。
- 一个文件导出多个部件时，在文件末尾集中 `export { Card, CardHeader }`。
- 含缩写的组件：`url-parser.tsx` 导出 `UrlParser`。
- 用组件引用名命名，不用 `displayName`。

## 组件

- 用 `function` 声明，不用 `React.FC`。不用 `forwardRef`（React 19；仓还在 18 则跟仓）。
- 包装原生元素时，props 类型取 `React.ComponentProps<'button'>` 并交叉自有字段。解构 `className`，其余 `...props` 放在最后展开到根元素。
- 根元素加 `data-slot`，值为组件名的 kebab-case：`card-header`。
- className 一律走 `cn(...)`，外部传入的 `className` 排在最后。不用模板字符串拼类名。
- 变体用 `cva`：常量叫 `buttonVariants`，类型取 `VariantProps<typeof buttonVariants>`；变体维度叫 `variant`、`size`。
- 多态用 `asChild` 加 Radix `Slot`。
- 复合组件的子部件以父组件名作前缀：`Card`、`CardHeader`、`CardContent`。一个文件一个复合组件。

```tsx
function CardHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-header"
      className={cn('flex flex-col gap-1.5 px-6', className)}
      {...props}
    />
  )
}
```

## Props

- 镜像 DOM 或 Radix 契约的 prop 保留原名：`disabled`、`open`、`defaultOpen`、`checked`、`asChild`、`className`。
- 自有布尔 prop 用 `is` / `has` / `can` / `should` 前缀。
- 自有回调用 `on` + 动作（`onSave`、`onUserSelect`）。受控状态成对命名：`open` 与 `onOpenChange`、`value` 与 `onValueChange`。
- 值为组件的 prop 用 `PascalCase`（`HeaderComponent={DialogHeader}`）。
- Props 类型只在需要导出复用时命名为 `XxxProps`；否则内联。

## Hook

文件 `use-` 开头，函数 `use` 加 PascalCase：`use-auth.ts` 导出 `useAuth`。不用 `UseAuth.ts`、`useAuth.ts`。返回两项以内且顺序有意义用元组，否则返回具名对象。

## 目录

跟 shadcn 的约定：`components/ui`（原语）、`hooks`（`use-*.ts`）、`lib`（`utils.ts` 只放 `cn`，其他按职责命名）。业务组件按 feature 分组，与 `naming-files.md` 的目录规则一致，全仓一种布局。

## 测试

`user-card.test.tsx`、`use-auth.test.ts`，规则见 `naming-files.md`。
