# Self-Heal Protocol

self-heal 是结构恢复协议，不是自动修复魔法。它只在 managed section、overlay 或 ledger 状态异常时触发。

## 触发条件

self-heal 可由以下异常触发：

- managed section start/end marker 缺失。
- overlay start/end marker 不成对。
- ledger 记录存在，但 target 文件缺少托管结构。
- target hash 与 ledger 不一致，且无法判定为安全 overlay 修改。
- policy merge 结果与 ledger 记录不一致。

## 流程

### 1. Diagnose

说明异常类型和阻塞原因。

```text
asset: claude-code.instructions
target: CLAUDE.md
anomaly: missing-overlay-end-marker
blocked: managed section cannot be safely updated
```

### 2. Preview

展示将重建的结构摘要或 diff。preview 必须让用户理解：

- 哪些 package-owned 内容会被恢复。
- 哪些 overlay 会被保留。
- 哪些内容无法自动归类。

### 3. Backup

在重写前创建 backup 或等价恢复点。

报告必须包含：

- target path
- backup path 或恢复方式
- timestamp
- self-heal action id

### 4. Confirm

交互执行必须要求用户明确确认。

非交互执行只有在 policy 显式允许时才能继续，例如：

```yaml
self_heal:
  non_interactive: allow-with-backup
```

默认非交互策略是停止。

### 5. Rebuild

重建 managed section 或 overlay 结构。无法归类的内容必须保留到 recovery block 或要求人工处理，不得丢弃。

### 6. Ledger Update

self-heal 成功后必须更新 ledger：

- applied hash
- target hash
- overlay hash
- self-heal result
- backup reference

后续 update 必须能基于新 ledger 状态继续判断。

## 禁止行为

- 不得在无 preview 的情况下重写目标。
- 不得在无 backup 的情况下 destructive rewrite。
- 不得把无法归类的用户内容丢弃。
- 不得把 self-heal 伪装成普通 update。
