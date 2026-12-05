# Personal Local Init Guide

`vibe init` 的目标是把 `rd-standard-workflow` 安装到当前本地项目，并接入开发者正在使用的 runtime。

## 1. 快速初始化

在项目目录中执行：

```bash
/path/to/dan-next-workflow/bin/vibe init
```

如果 `bin/vibe` 已经加入 `PATH`，可直接执行：

```bash
vibe init
```

`vibe init` 默认会自动检测：

- 目标项目中的 `CLAUDE.md`
- 目标项目中的 `AGENTS.md`
- 当前环境中的 `claude` 命令
- 当前环境中的 `codex` 命令

检测不到 runtime 时，交互终端会提示选择；非交互环境会要求显式传入 `--runtime`。

## 2. 显式选择 runtime

| 用户 | Runtime |
|---|---|
| 我主要使用 Claude Code | `claude-code` |
| 我主要使用 Codex | `codex` |
| 我希望两者都能读取流程 | `both` |

```bash
vibe init --runtime codex
vibe init --runtime claude-code
vibe init --runtime both
```

## 3. 预览

先 dry-run：

```bash
vibe init --dry-run
```

确认 summary 中包含：

- package install path
- ledger path
- execution target
- runtime entry file
- project overlay path

## 4. 执行

```bash
vibe init
```

执行完成后检查：

```text
.vibe/workflows/rd-standard-workflow/
.vibe/workflow-packages.lock.yaml
.vibe/project-overlay.md
AGENTS.md or CLAUDE.md
```

## 5. 补充 project overlay

打开 `.vibe/project-overlay.md`，补齐：

- 项目技术栈
- 源码目录
- 测试命令
- 构建命令
- 当前希望 workflow 接管的边界

## 6. 启动本地研发流程

对 Claude Code 或 Codex 说：

```text
请按 .vibe/workflows/rd-standard-workflow/personal-local/runbook.md 接管当前任务。
任务是：<你的需求>
```

runtime 应读取：

- `.vibe/project-overlay.md`
- `.vibe/workflows/rd-standard-workflow/package.yaml`
- `.vibe/workflows/rd-standard-workflow/personal-local/runbook.md`
- 当前项目代码和已有 artifacts

## 底层入口

`packages/rd-standard-workflow/personal-local/bootstrap.sh` 是 `vibe init` 调用的底层实现入口。它保留给调试、回退和后续打包使用，正常开发者不需要直接调用。

## 失败时

- 如果 runtime entry 文件已有内容，初始化只追加或更新 managed section。
- 如果 `.vibe/project-overlay.md` 已存在，初始化不覆盖。
- 如果不确定会写什么，先使用 `--dry-run`。
- 如果无法自动检测 runtime，使用 `--runtime codex`、`--runtime claude-code` 或 `--runtime both`。
