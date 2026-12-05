# Task Brief

## Request

探索并配套实现一个全局 skill：在对话中根据上下文、工作流环节和用户话术，快速打开匹配的 Markdown 文档到 `danmd`。

典型话术：

- "看一下 spec"
- "看文档"
- "打开 design"

## Scope

- 创建全局 Codex skill：`/Users/gunegg/.codex/skills/danmd-open-docs`
- 支持 OpenSpec change、OpenSpec exploration、Vibe run 和常见项目文档
- 提供 deterministic router script，减少每次临场猜路径
- 保持项目内不新增同名 local skill，避免触发冲突

## Non-Goals

- 不修改 `danmd` 产品代码
- 不实现浏览器内多文件 tabs 或深链
- 不要求目标项目必须使用 Vibe workflow
