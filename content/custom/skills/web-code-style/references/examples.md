# 示例

规则在 `style-core.md`、`style-ui.md`、`naming-react.md`。这里只放需要完整代码才讲得清的例子。

## 复杂条件：命名布尔 vs 内联

业务谓词抽成名字，便宜的短路守卫留在 `if` 里。只有合成后的意图需要名字时才抽。

```ts
type CanEditPostOptions = {
  user: User
  post: Post
  flags: FeatureFlags
}

function canEditPost({ user, post, flags }: CanEditPostOptions): boolean {
  if (!flags.isEditingEnabled) {
    return false
  }

  const isModerator = user.roles.includes('moderator')

  if (post.isLocked) {
    return isModerator
  }
  return post.authorId === user.id || isModerator
}
```

## 参数过多：options 对象

```ts
// ✗ 位置参数难读、难扩展
function openDialog(
  title: string,
  body: ReactNode,
  isModal: boolean,
  onConfirm: () => void,
  onCancel: () => void,
  confirmLabel: string,
) {}

// ✓
type OpenDialogOptions = {
  title: string
  body: ReactNode
  isModal?: boolean
  confirmLabel?: string
  onConfirm: () => void
  onCancel?: () => void
}

function openDialog(options: OpenDialogOptions) {}

openDialog({ title, body, onConfirm })
```

## 互斥状态：union 加查表

```ts
// ✗ isError 与 isSuccess 可以同时为 true
function resolveTone(isError: boolean, isSuccess: boolean): Tone {}

// ✓ 非法状态不可表示
type Status = 'idle' | 'error' | 'success'

const toneByStatus = {
  idle: 'neutral',
  error: 'danger',
  success: 'success',
} as const satisfies Record<Status, Tone>

const tone = toneByStatus[status]
```

## 外提校验

```ts
// order.validator.ts
export function validateOrder(order: Order): string[] {
  const errors: string[] = []
  if (order.items.length === 0) {
    errors.push('empty items')
  }
  return errors
}
```

```tsx
// order-form.tsx：只绑定数据与反馈
function OrderForm({ order, onSave }: { order: Order, onSave: (order: Order) => void }) {
  function submitOrder() {
    const errors = validateOrder(order)
    if (errors.length > 0) {
      showErrors(errors)
      return
    }
    onSave(order)
  }

  return <button onClick={submitOrder}>Save</button>
}
```

只有 `validateOrder` 是可独立测试的纯逻辑才这样拆。一次性的两行校验直接留在组件里。

## shadcn 风格组件：cva 变体加 cn

```tsx
// badge.tsx
const badgeVariants = cva('inline-flex items-center rounded-md px-2 py-0.5 text-xs', {
  variants: {
    variant: {
      default: 'bg-primary text-primary-foreground',
      outline: 'border text-foreground',
    },
  },
  defaultVariants: { variant: 'default' },
})

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
```

## JSX 上提的边界

```tsx
// 可留在 JSX
{isReady && <Spinner />}
{label ?? 'Untitled'}

// 应上提：多步数组变换
const rows = items
  .filter((item) => item.isVisible)
  .map((item) => ({ ...item, label: formatLabel(item) }))

return <List rows={rows} />
```

`count && <Badge />` 在 `count` 为 `0` 时会渲染出 `0`，改三元。
