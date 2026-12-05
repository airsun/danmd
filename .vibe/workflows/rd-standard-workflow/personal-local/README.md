# Personal Local Workflow

personal-local 是 `rd-standard-workflow` 的第一个可用闭环：开发者在自己的本地项目目录中初始化一次，就能让 Claude Code 或 Codex 读取同一套轻量研发流程。

用户画面：

```text
cd my-project
/path/to/dan-next-workflow/bin/vibe init
  -> detect Claude Code / Codex runtime
  -> .vibe/workflows/rd-standard-workflow/
  -> .vibe/workflow-packages.lock.yaml
  -> CLAUDE.md or AGENTS.md managed section
  -> .vibe/project-overlay.md
```

初始化后，项目不需要理解 workflow package 仓库。Claude Code 或 Codex 通过项目指令文件进入本地 workflow，按 `runbook.md` 推进 spec、design、implementation、review、test、verify、delivery summary 与 learning。

## 入口

默认初始化当前目录：

```bash
/path/to/dan-next-workflow/bin/vibe init
```

预览写入计划：

```bash
/path/to/dan-next-workflow/bin/vibe init --dry-run
```

指定项目目录：

```bash
/path/to/dan-next-workflow/bin/vibe init --target /path/to/project
```

默认情况下，`vibe init` 会自动检测目标项目和当前环境中的 Claude Code / Codex runtime。需要显式覆盖时：

```bash
/path/to/dan-next-workflow/bin/vibe init --runtime codex
/path/to/dan-next-workflow/bin/vibe init --runtime claude-code
/path/to/dan-next-workflow/bin/vibe init --runtime both
```

## 产物

| 路径 | 作用 |
|---|---|
| `.vibe/workflows/rd-standard-workflow/` | 本地 workflow package assets |
| `.vibe/workflow-packages.lock.yaml` | package 与 runtime 接入 ledger |
| `.vibe/project-overlay.md` | 项目事实与本地接管边界 |
| `CLAUDE.md` | Claude Code runtime entry |
| `AGENTS.md` | Codex runtime entry |

## 边界

personal-local 只做本地初始化：

- 不访问网络
- 不做全局安装
- 不做团队分发
- 不做 production updater
- 不做 long-running autonomous execution

它的目标是让项目被本地研发流程接管，而不是一次性完成整个平台。

## 下一步

初始化后从 `runbook.md` 开始。先选一个很小的任务，产出 artifacts，再用 verification report 检查本地闭环是否跑通。

底层实现入口仍保留为 `packages/rd-standard-workflow/personal-local/bootstrap.sh`，用于调试、回退和后续打包；正常用户入口是 `vibe init`。
