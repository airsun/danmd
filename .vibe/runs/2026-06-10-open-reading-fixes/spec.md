# Spec

## Requirements

- R1: 当 CLI 以具体 Markdown 文件启动 file mode 时，即使该文件或其父目录以 `.` 开头，前端 `/api/files` 也必须包含该显式目标。
- R2: 连续切换文档时，较早请求的慢响应不得覆盖较新选择的 active document。
- R3: 文档加载失败时，应用不得持久化坏 activePath；若文件已不存在，应从 Reading/files 中移除并给出可见提示。
- R4: 复用已有后台实例时，默认打开行为仍应触发浏览器打开/聚焦；`--no-open` 仍关闭该行为。
- R5: 在目录模式下打开 repo、`openspec/changes` 或 `.vibe/runs` 上层目录时，Related 应推荐当前 activePath 所在 OpenSpec change 或 Vibe run 的伴随文件。

## Acceptance

- `npm run verify` 通过。
- Node 层验证覆盖 hidden file 和 hidden directory file 的 file mode 列表补录。
- Browser 冒烟验证 OpenSpec/Vibe directory mode companion 能生成带前缀的 Related 路径。
