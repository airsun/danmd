# Task Brief

## Objective

在 Document switcher 中加入一个精简的 `Drop to open` 响应区域，使用户把文件系统中的单个受支持文件拖入后立即阅读，并更新、验证本机 `danmd` 可执行入口。

## Accepted Scope

- 浏览器读取单个 `.md`、`.markdown`、`.mdown`、`.mkd` 或 `.tsx` 文件。
- 文件成为当前页面生命周期内的临时 Open 条目，可切换、可关闭。
- 刷新后消失，不持久化，不改变 server root。
- 多文件、不支持格式和读取失败原位提示。
- 区域外 file drop 不得让浏览器离开 danmd。
- 重新执行 `npm link` 并通过真实 `danmd` 命令验证本机入口。

## Non-Goals

- 真实绝对路径、磁盘监听、刷新恢复、目录或批量打开。
- 新服务端 API、新依赖、文件选择按钮或额外交互层。

## Source of Truth

- `openspec/changes/add-drag-to-open/`

## Status

Accepted and implemented; verification evidence is recorded in this run.
