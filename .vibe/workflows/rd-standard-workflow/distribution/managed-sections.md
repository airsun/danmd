# Managed Sections

managed section 用来托管文件中的 package-owned 内容。它让 package 能局部更新自己的内容，同时保留项目、团队或个人 overlay。

旧版 `DAN-CLAUDE-WORKFLOW` marker 是这个机制的 Claude Code 特例。新版 managed section 不绑定 `CLAUDE.md`。

## 标记格式

Phase 0 默认使用 HTML comment 风格标记，因为 Markdown、YAML 注释和多数文本文件都容易承载类似语义。未来可按文件类型扩展。

```md
<!-- VIBE-MANAGED-SECTION:START package=rd-standard-workflow asset=claude-code.instructions version=0.1.0 -->
package-owned content

<!-- VIBE-OVERLAY:START id=project-context scope=project -->
project-owned content
<!-- VIBE-OVERLAY:END id=project-context -->

package-owned continuation
<!-- VIBE-MANAGED-SECTION:END package=rd-standard-workflow asset=claude-code.instructions -->
```

## 所有权

| 区域 | 所有者 | 更新规则 |
|---|---|---|
| managed section 内 package-owned 内容 | package | package 可在安全判断后替换 |
| overlay 内容 | project/team/personal | 必须保留 |
| managed section 外部内容 | 项目 | package 不得静默修改 |

## 更新规则

更新 managed section 时：

1. 读取 ledger，确认该 asset 的 managed section 状态。
2. 解析 start/end marker。
3. 提取 overlay blocks。
4. 用新 package-owned 内容替换旧 package-owned 内容。
5. 回填 overlay blocks。
6. 写入 target，并更新 ledger。

## 异常处理

以下情况必须停止自动更新并进入 self-heal 判断：

- start marker 缺失。
- end marker 缺失。
- marker 不成对。
- overlay marker 不成对。
- ledger 记录 target 应有 managed section，但当前文件无法解析。

系统不得在这些情况下猜测覆盖整份文件。

## 接管外部内容

若 package 未来需要接管 managed section 外部内容，必须通过显式 migration：

- 说明被接管内容。
- 提供 dry-run preview。
- 备份目标文件。
- 要求用户确认，或由非交互 policy 明确允许。
