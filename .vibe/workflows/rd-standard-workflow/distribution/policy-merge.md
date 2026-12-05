# Policy Merge

policy merge 用来安全合并 runtime 配置。它继承旧版 `.claude/settings.dist.json` union merge 的思想，但不绑定 Claude Code。

## 原则

- 合并策略必须由 manifest 显式声明。
- 用户已有配置不得被静默删除。
- 权限扩大必须可预览、可拒绝。
- 无法解析目标配置时必须停止并报告。
- merge 结果必须写入 ledger，避免重复提醒。

## Merge Strategies

| Strategy | 用途 | 行为 |
|---|---|---|
| `permission-union` | 权限 allowlist | 追加 package 需要的权限并去重，不删除用户已有权限 |
| `map-merge-preserve-user` | 普通 map 配置 | 只补缺失默认值，不覆盖用户显式值 |
| `append-unique` | 列表配置 | 追加并去重 |
| `manual` | 高风险配置 | 不自动写入，只生成建议 |

## Permission Union

输入：

```yaml
package:
  permissions:
    allow:
      - WebSearch

user:
  permissions:
    allow:
      - Bash(git status:*)
```

结果：

```yaml
permissions:
  allow:
    - Bash(git status:*)
    - WebSearch
```

规则：

- 不删除用户已有权限。
- 新增权限必须进入 preview。
- 非交互执行不得静默扩大 permission boundary，除非 policy 明确允许。

## Preserve User Values

`map-merge-preserve-user` 用于默认配置：

- 如果 key 缺失，写入 package 默认值。
- 如果 key 已存在，保留用户值。
- nested map 使用同样规则递归处理。

## Append Unique

`append-unique` 用于列表：

- 保留原顺序。
- 追加 package 新条目。
- 对完全相同条目去重。

## Manual

`manual` 用于高风险配置，例如：

- 改变默认模型。
- 改变 sandbox 或 approval policy。
- 写入敏感路径。

manual strategy 只能生成建议，不自动写入。

## 失败行为

以下情况必须停止：

- 目标 policy 文件无法解析。
- merge strategy 未知。
- package 请求删除用户配置。
- package 请求扩大权限但当前执行策略不允许确认。

停止时必须报告 target、原因和建议处理方式。
