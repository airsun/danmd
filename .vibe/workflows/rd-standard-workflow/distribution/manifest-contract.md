# Manifest Contract

distribution manifest 是 package 的分发边界。它声明哪些 package assets 可以进入目标项目、写到哪里、谁拥有这些内容，以及更新时采用什么策略。

它不是旧版 `.dist` 的路径清单升级版那么简单。它必须表达 runtime 条件、managed section、overlay、policy merge 和删除策略。

## 基本结构

```yaml
schema_version: 0.1

package:
  id: rd-standard-workflow
  version: 0.1.0
  source: packages/rd-standard-workflow

targets:
  default_root: .vibe/workflows/rd-standard-workflow

assets:
  - id: roles.spec-writer
    source: roles/spec-writer.md
    target: .vibe/workflows/rd-standard-workflow/roles/spec-writer.md
    kind: file
    ownership: package-managed
    update_strategy: replace-if-clean
    required: true

policies:
  - id: claude-code.permissions
    runtime: claude-code
    source: adapters/claude-code/policy.yaml
    target: .claude/settings.local.json
    merge_strategy: permission-union
    required: false
```

## Asset 字段

| 字段 | 必需 | 说明 |
|---|---|---|
| `id` | 是 | stable asset id，用于 ledger 追踪 |
| `source` | 是 | package 内源路径 |
| `target` | 是 | 目标项目内路径 |
| `kind` | 是 | `file`、`directory`、`managed-section`、`policy` |
| `ownership` | 是 | `package-managed`、`project-owned`、`generated` |
| `update_strategy` | 是 | 更新策略 |
| `required` | 否 | 缺失时是否阻塞 install/update |
| `runtime` | 否 | runtime 条件，例如 `claude-code` 或 `codex` |
| `removal_policy` | 否 | package 移除该 asset 后如何处理 |

## Ownership

| ownership | 含义 |
|---|---|
| `package-managed` | package 拥有内容，可在安全条件下更新 |
| `project-owned` | 项目拥有内容，package 不得覆盖 |
| `generated` | 由 installer/updater 生成，必须可重建 |

## Update Strategy

| strategy | 行为 |
|---|---|
| `replace-if-clean` | 仅当 target 未被项目修改时替换 |
| `managed-section` | 只更新 managed section 内 package-owned 内容 |
| `merge-policy` | 使用声明的 policy merge strategy |
| `create-only` | 只在目标不存在时创建，后续不自动改写 |
| `manual` | 只给出建议，不自动写入 |

## Runtime 条件

runtime 条件用于避免把未启用 runtime 的资产写入项目。例如只在启用 Claude Code adapter 时写入 `.claude/settings.local.json` 相关 policy。

规则：

- 未启用 runtime 的 asset 不得写入。
- runtime 条件必须出现在 manifest，而不是散落在 installer 实现里。
- runtime 条件不改变 package contract，只改变目标项目的 effective install plan。

## Removal Policy

| policy | 行为 |
|---|---|
| `keep` | package 移除 asset 后保留 target |
| `delete-if-clean` | 仅 target 等于上次 applied hash 时删除 |
| `manual` | 报告需要人工判断 |

默认 removal policy 是 `manual`。
