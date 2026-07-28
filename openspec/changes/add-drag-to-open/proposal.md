## Why

danmd 只能从启动参数或 Reading/Related 打开文件，用户从 Finder 等文件系统界面发现文档时，仍需回到命令行才能立即阅读。此前把拖拽入口放进右上 Document switcher，既隐藏了能力，也与左侧 Reading rail 重复。产品需要一个单一、空间上真实的文档入口。

## What Changes

- 移除右上 Documents icon、Document switcher 和完整 Documents 目录，不迁移到其他位置。
- 让可见的左侧 Reading rail 成为唯一拖拽目标；静止时不显示常驻行，文件进入 rail 时才临时显示 `Drop to open`。
- 接受单个 Markdown 或 TSX 文件，读取浏览器提供的文件内容并立即渲染。
- 将拖入文件作为当前页面生命周期内的临时文档加入 `Reading`，允许切换和关闭。
- 刷新页面后移除临时文档，不改变当前 root，也不持久化文件内容或真实路径。
- 对多文件、不支持格式和读取失败在 rail 内显示两秒错误；阻止 rail 外文件误投导致浏览器离开 danmd。
- 保留 Reading/Related 作为唯一文档导航面，不再提供完整 root 文件目录。

## Capabilities

### New Capabilities

- `drag-to-open`: 从可见 Reading rail 拖入本地 Markdown 或 TSX 文件并在当前浏览器会话中立即阅读。

### Modified Capabilities

- `mermaid-focused-reading`: 将次级文档导航收敛到 Reading/Related，移除并行 switcher。
- `tsx-source-document-reading`: Markdown 与 TSX 通过 Reading rail 切换。

## Impact

- 前端状态、文档加载与事件处理：`public/app.js`
- Reading rail 响应状态与 switcher 清理：`public/styles.css`
- 浏览器场景验证：`scripts/verify.js`
- 产品演示说明：`README.md`
- 不新增依赖，不修改服务端 API、文件系统扫描、CLI 或 root 选择逻辑。
