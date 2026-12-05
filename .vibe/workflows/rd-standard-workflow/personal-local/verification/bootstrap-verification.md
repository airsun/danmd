# Init Verification

验证对象：`bin/vibe init` 与其底层实现 `packages/rd-standard-workflow/personal-local/bootstrap.sh`

验证日期：2026-05-21

## 覆盖范围

| 检查项 | 结果 |
|---|---|
| 支持 `vibe init` | pass |
| 支持 `--target` | pass |
| 支持 `--runtime auto` | pass |
| 支持 `--runtime codex` | pass |
| 支持 `--runtime claude-code` | pass |
| 支持 `--runtime both`，并规范化为 `claude-code,codex` | pass |
| 支持 `--dry-run` | pass |
| help 输出不暴露 `--mode` | pass |
| summary 显示 `Execution target: local` | pass |
| 安装 package assets 到 `.vibe/workflows/rd-standard-workflow/` | pass |
| 生成 `.vibe/workflow-packages.lock.yaml` | pass |
| 生成或保留 `.vibe/project-overlay.md` | pass |
| 写入 Claude Code `CLAUDE.md` managed section | pass |
| 写入 Codex `AGENTS.md` managed section | pass |
| managed section 使用 `VIBE-MANAGED-SECTION` marker | pass |
| runtime entry 标题使用 `Vibe Local R&D Workflow` | pass |
| 初始化不生成 `.dan` | pass |
| 保留已有 runtime instruction 非 managed 内容 | pass |

## Smoke 1: Help 与语法检查

命令：

```bash
bash -n bin/vibe
bash -n packages/rd-standard-workflow/personal-local/bootstrap.sh
bin/vibe --help
bin/vibe init --help
```

观察结果：

- `bin/vibe` 与 `bootstrap.sh` shell 语法检查通过。
- `vibe init --help` 提供 `--target`、`--runtime`、`--dry-run`。
- help 输出没有 `--mode`。

## Smoke 2: Dry-run 与显式 Codex 初始化

目标目录：

```text
/private/tmp/vibe-local-rd-test-project-vibe
```

命令：

```bash
bin/vibe init \
  --target /private/tmp/vibe-local-rd-test-project-vibe \
  --runtime codex \
  --dry-run

bin/vibe init \
  --target /private/tmp/vibe-local-rd-test-project-vibe \
  --runtime codex
```

观察结果：

- dry-run 输出 planned actions，不写入目标项目文件。
- 实际执行后生成 `.vibe/project-overlay.md`。
- 实际执行后生成 `.vibe/workflow-packages.lock.yaml`。
- 实际执行后生成 `AGENTS.md`。
- 实际执行后没有生成 `.dan`。
- summary 显示 `Vibe local workflow init` 与 `Execution target: local`。

ledger 摘要：

```yaml
packages:
  rd-standard-workflow:
    version: 0.1.0
    installed_path: .vibe/workflows/rd-standard-workflow
    runtimes:
      - codex
    runtime_entries:
      codex: AGENTS.md
    project_overlay:
      path: .vibe/project-overlay.md
    status: installed
```

## Smoke 3: 自动检测 Codex runtime

目标目录：

```text
/private/tmp/vibe-init-auto-vibe
```

测试前在目标目录创建空 `AGENTS.md`，并用受限 `PATH` 避免外部 CLI 影响检测：

```bash
touch /private/tmp/vibe-init-auto-vibe/AGENTS.md
env PATH=/usr/bin:/bin bin/vibe init \
  --target /private/tmp/vibe-init-auto-vibe \
  --dry-run

env PATH=/usr/bin:/bin bin/vibe init \
  --target /private/tmp/vibe-init-auto-vibe
```

观察结果：

- runtime 自动解析为 `codex`。
- dry-run 与实际初始化都显示 `Runtime(s): codex`。
- `AGENTS.md` 中追加 managed section，原文件保留。

## Smoke 4: `both` runtime 别名

目标目录：

```text
/private/tmp/vibe-init-both-vibe
```

命令：

```bash
bin/vibe init \
  --target /private/tmp/vibe-init-both-vibe \
  --runtime both
```

观察结果：

- `both` 被规范化为 `claude-code,codex`。
- 同时生成 `CLAUDE.md` 与 `AGENTS.md`。
- 两个 runtime entry 标题均为 `Vibe Local R&D Workflow`。
- 两个 runtime entry 均使用 `VIBE-MANAGED-SECTION`。
- ledger 同时记录 `claude-code` 与 `codex`。
- `.vibe` workflow ledger 存在，`.dan` 不存在。

## 结论

M1 初始化入口成立：开发者可以从项目目录通过 `vibe init` 接入本地研发流程，runtime 可以自动检测或显式覆盖，用户不需要理解 `mode`。

仍然是 M1 范围外的事项：

- production updater
- Windows entrypoints
- 团队分发
- 自动 runner
- 远程任务队列
