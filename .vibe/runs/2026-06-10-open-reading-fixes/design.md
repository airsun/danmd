# Design

## File Discovery

`listContextMarkdownFiles(context)` 继续使用目录扫描作为主索引，但在 file mode 下把 `context.defaultDocument` 视为显式目标。如果扫描成功却未包含该目标，单独调用既有 `markdownFileEntry(root, defaultDocument)` 补录并重新排序。权限错误路径保留原有 fallback。

## Document Loading

前端增加 `state.loadRun` 请求序号。`loadDocument` 先保存旧文档滚动位置并 fetch 目标文档，只有当前响应仍是最新请求时才提交 `activePath/document/readingList` 并持久化。失败路径调用统一 handler，404 时剔除 stale path，并渲染 `reader-notice`。

## Instance Opening

CLI 不再只在新实例时调用 `openBrowser`。只要 `options.open` 为 true，完成新建或 `/api/open` handoff 后都打开带 timestamp 的实例 URL。

## Related Companion

新增 prefix 解析：从 `activePath` 或 `context.root + activePath` 中识别 `openspec/changes/<id>` 与 `.vibe/runs/<id>`，再将匹配结果折算为当前 root 相对前缀。companion filter 只推荐该前缀内的文件。
