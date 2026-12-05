# Install And Update Model

install/update model 定义 package asset、项目 target 和本地修改之间的判断关系。它继承旧版 manifest hash 的思想，但不绑定 Claude Code。

## Ledger

建议 ledger 形态：

```yaml
schema_version: 0.1

packages:
  rd-standard-workflow:
    version: 0.1.0
    installed_at: "2026-05-19T00:00:00Z"
    assets:
      roles.spec-writer:
        target: .vibe/workflows/rd-standard-workflow/roles/spec-writer.md
        source_hash: sha256:...
        applied_hash: sha256:...
        target_hash: sha256:...
        status: applied
```

ledger 必须记录：

- package id 与 version
- asset id 与 target
- source hash
- applied hash
- target hash
- policy merge result
- managed section result
- overlay preservation result
- self-heal result

## Hash 判断

| package asset | project target | 结果 |
|---|---|---|
| package 未变 | target 未变 | skip |
| package 已变 | target 未变 | apply update |
| package 未变 | target 已变 | local change, preserve |
| package 已变 | target 已变 | managed-section / merge-policy / conflict |

系统必须使用 ledger 的 applied hash 与当前 target hash 判断本地修改，不得只依赖 git status。

## Install 状态

| 状态 | 含义 |
|---|---|
| `planned` | dry-run 生成计划，尚未写入 |
| `created` | target 新建成功 |
| `applied` | target 更新成功 |
| `skipped` | 无需更新 |
| `preserved` | 识别到本地修改并保留 |
| `merged` | policy merge 成功 |
| `conflicted` | 无法安全处理 |
| `self-healed` | 结构恢复成功 |

## Dry-run

dry-run 必须报告每个 asset 的 planned action，并且不得修改目标项目文件或 ledger。

最小报告字段：

```yaml
package: rd-standard-workflow
version_from: 0.1.0
version_to: 0.1.1
assets:
  - id: roles.spec-writer
    action: update
    reason: package-changed-target-clean
  - id: claude-code.permissions
    action: policy-merge
    requires_approval: true
```

## Conflict

当 package 和 target 都发生变化且不能通过 managed section 或 policy merge 安全处理时，asset 进入 `conflicted`。

规则：

- conflict 默认只阻塞受影响 asset。
- 如果受影响 asset 是 required 且 package 无法运行，则阻塞整个 package。
- conflict report 必须说明 target、原因、建议动作和是否有 backup。

## Backup

任何 destructive rewrite、self-heal 或 migration 前必须创建 backup 或等价恢复点。

backup report 至少包含：

- target path
- backup path 或恢复方式
- action id
- timestamp

## 删除

当 manifest 移除已安装 asset 时，update 必须读取 removal policy：

- `keep`: 保留 target，只更新 ledger。
- `delete-if-clean`: target 等于 applied hash 时删除。
- `manual`: 报告需要人工处理。

系统不得静默删除 project-owned 内容。
