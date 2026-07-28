## Context

`danmd` 的左侧 Reading rail 已经承担 Reading/Related 切换与关闭，右上 Document switcher 又提供 Open 与完整 Documents 目录。第一版 drag-to-open 把常驻响应行放在 switcher 中，导致能力被隐藏在额外点击后，同时保留两套重叠的文档操作面。

浏览器拖入的 `File` 可以直接读取内容，但标准浏览器不会可靠暴露真实绝对路径。该能力仍必须是前端会话级文档，而不是新的文件系统 context。

## Goals / Non-Goals

**Goals:**

- 移除右上 Documents icon、Document switcher 与完整 Documents 目录。
- 让可见 Reading rail 成为唯一拖拽目标，平时不增加常驻行。
- 复用现有 Markdown/TSX 渲染、Reading 列表、关闭和切换交互。
- 临时文档仅在当前页面生命周期内存在，不改变 root 或持久状态。
- 保留 latest-drop-wins、原位错误和页面级防误导航。

**Non-Goals:**

- 把完整 Documents 目录折叠或迁入 Reading rail。
- 获取或保存真实绝对路径，监听磁盘变化，或跨刷新恢复临时文档。
- 支持目录、多文件批量打开、其他文本格式、文件选择按钮或上传 API。
- 改变 CLI、root 选择、Related 推导或服务端接口。

## Decisions

### Reading rail 是唯一文档操作面

删除 `switcherOpen` 状态、右上入口、switcher markup/action/icon/style，以及完整 Documents group。Reading 保持可切换、可关闭的当前阅读集合；Related 保持上下文建议。阅读栏只保留 Zen、rendering mode、theme 和移动端 Reading drawer 入口。

选择这一方案是因为它直接消除重叠职责。替代方案“把 Documents 折叠进左侧”仍会把 Reading workspace 推向文件管理器；“保留右上 icon 只移动 drop row”仍保留重复入口，均不采用。

### 拖拽反馈是 rail 的临时覆盖态

Reading rail 内增加一个默认隐藏的 feedback overlay，覆盖 brand 以下的列表区域。包含 Files 的传输进入可见 rail 时，rail 临时显示 `Drop to open`；离开或完成 drop 后恢复普通 Reading/Related 列表。idle DOM 可以保留用于状态通告，但不形成可见行、按钮或占位。

Standard desktop 的 rail 直接可用。Zen 只有在 rail 被明确 reveal 或 pin 时才接受拖拽；mobile 只有 drawer 可见时才接受拖拽。隐藏 rail 的 `pointer-events: none` 是目标判定边界，不增加不可见的页面级接收面。

### 浏览器内存承载临时文档

前端保留临时文档 Map，并为每次成功拖入生成会话内唯一引用。`state.files` 加入 `temporary: true` 描述项，完整内容只放 Map。`loadDocument(reference)` 先查询 Map，否则沿用 `/api/file`，成功后共享 active document、Reading、renderer 与 scroll 流程。

临时引用和 scroll state 不写入 `localStorage`。关闭临时条目时同时从 Map、`state.files` 与 Reading 移除；刷新后自然消失。同名文件每次生成独立引用。

### 委托式文件事件与最新操作生效

window 级 drag/drop handler 只处理包含 Files 的传输，并统一 `preventDefault()`，避免浏览器导航离开。目标解析只接受事件 target 所属、尺寸非零且 `pointer-events` 非 `none` 的 `.reading-rail`。rail 外 drop 不打开文件。

每次 rail drop 递增 generation token。异步 `File.text()` 完成后只有仍匹配当前 token 的读取可以注册并打开；旧读取及其错误被忽略。

校验接受一个 `.md`、`.markdown`、`.mdown`、`.mkd` 或 `.tsx` 文件。多文件、不支持格式和读取失败在 rail overlay 中显示简短错误，两秒后自动清除；新的 file drag 会提前清除旧错误。错误不改变 active document。

### Rail 自己管理滚动

为了让 overlay 稳定覆盖列表区域，rail brand 保持固定，Reading/Related 包进独立 `.rail-scroll`。Standard desktop 与 Zen drawer 使用有界滚动；普通 mobile rail 保持内容高度，Zen mobile drawer 恢复 viewport 内滚动。

## Risks / Trade-offs

- [完整 root 目录不再从 UI 可浏览] → 这是明确接受的收敛；文件通过 CLI/skill、Reading、Related 或 drag-to-open 进入工作区。
- [用户误认为临时文档会持久化] → 列表显示 `Temporary` 路径提示，刷新/关闭行为由验收覆盖。
- [隐藏 rail 意外成为接收面] → 目标解析校验尺寸与 pointer events，Zen/mobile 隐藏态有浏览器测试。
- [误投导致浏览器导航] → 所有页面级 file drag/drop 统一阻止默认导航，只有可见 rail 执行打开。
- [慢读取覆盖新 drop] → generation token 只提交最新 drop。
- [错误残留遮挡 rail] → 新 drag 立即清理，两秒 timer 自动恢复。

## Migration Plan

前端增量发布，无数据迁移。现有 Reading localStorage schema、服务端和 CLI 不变。回滚时恢复右上 switcher markup/state/style，并把 drop target 重新指向其响应行；临时文档 Map 可以继续复用。

## Open Questions

None.
