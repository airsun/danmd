# Conversation Signals

conversation signals 是 R&D workflow 的用户可见控制面。阶段 banner 和 action tip 是对话流里的锚点：它们必须让用户知道当前在哪、产物是什么、是否需要决策。

## 格式

```text
[RD | <STATE>]
产物：<artifact or none>
当前：<phase or gate>
需要你：<action or 暂不需要>
```

必需字段：

- workflow area：`RD`、`VIBE`、`OPENSPEC` 或 `TIP`
- state：简洁 lifecycle state
- artifact 或 gate：说明发生变化或阻塞的位置
- user action：说明用户是否需要决策、确认或等待

area 使用规则：

- `RD`：标准研发 phase、gate 和 delivery 状态。
- `VIBE`：外层 workflow 调度、conversation-first 入口和实现推进。
- `OPENSPEC`：OpenSpec exploration、change 和 archive lifecycle。
- `TIP`：关键动作前的原因说明，不表示新的 workflow 阶段。

## 必需 Signals

### Spec Explore Started

```text
[VIBE | SPEC EXPLORE]
对象：<topic-id>
产物：openspec/explorations/<topic-id>/
需要你：补充第一用户画面
```

### OpenSpec Change Candidates Ready

```text
[OPENSPEC | CHANGE CANDIDATES READY]
探索：<topic-id>
候选：<count>
需要你：选择一个方向进入正式 change
```

### Action Tip

```text
[TIP | WHY THIS ACTION]
先创建 L0 artifacts，是为了让探索有边界、场景和可转 change 的出口。
```

### Design Assist Offered

```text
[VIBE | DESIGN ASSIST]
原因：这个任务有界面/体验不确定性。
产物：design-assist-brief.md -> design-assist-result.md
需要你：选择本地继续，或先让设计助手出可视参考。
```

### Design Assist Result Ready

```text
[VIBE | DESIGN ASSIST RESULT]
产物：design-assist-result.md
当前：solution-design
需要你：确认是否采纳设计助手建议，或让 solution-designer 合并进 design.md。
```

### Design Assist Tip

```text
[TIP | WHY DESIGN ASSIST]
先出可视参考，是为了在 implementation 前锁定界面结构和视觉取舍，减少后续返工。
```

### Task Accepted

```text
[RD | TASK ACCEPTED]
产物：task-brief.md
当前：intake
需要你：暂不需要
```

### Artifact Ready

```text
[RD | SPEC READY]
产物：spec.md
当前：spec-gate
需要你：确认范围
```

### Gate Blocked

```text
[RD | GATE BLOCKED]
门禁：review-gate
原因：存在未解决 P1
需要你：暂不需要，回退 implementer
```

### Verification Passed

```text
[RD | VERIFY PASSED]
产物：verification-report.md
当前：delivery-summary
需要你：查看交付摘要
```

### Rescue Triggered

```text
[RD | RESCUE TRIGGERED]
门禁：two-fail-rescue
原因：同一问题两次修复未消除
需要你：等待 replan 或确认范围调整
```

### Knowledge Captured

```text
[RD | KNOWLEDGE CAPTURED]
产物：raw-learning.md
候选：inspect-candidate.md
需要你：后续人工裁定是否进入 canon
```

## Personal Lightweight 默认路径中的静默事件

除非导致 blocker 或用户决策，否则默认不展示：

- adapter selection
- internal prompt construction
- routine file reads
- non-blocking phase progress
- successful gate checks that are not milestone artifacts
- template expansion
- low-severity review suggestions
- 不产出 inspect candidate 的 background knowledge notes
- design assistant prompt / skill selection
- Open Design daemon availability probing

## Banner 与 Tip 纪律

必须显示 stage banner 的时机：

- spec exploration started
- L0 artifacts ready
- L1 artifact promoted
- change candidates ready
- OpenSpec change started
- OpenSpec change apply-ready
- design assistant offered
- design assist result ready
- Vibe implementation started
- gate blocked
- verification passed
- archive ready

必须显示 action tip 的时机：

- 真实项目写入前 dry-run
- 创建 exploration L0 artifacts
- 从 exploration 转正式 change
- 创建 design assistant handoff artifacts
- 将 design assistant result 回流到 design.md
- 进入 implementation 前确认 source of truth
- verify 前说明回验依据

tip 解释为什么此刻做这个动作，不解释命令参数。routine file reads、text search、adapter selection 和模板展开默认安静。

## Signal 纪律

signals 必须足够稀疏，才会保持意义。如果一个 signal 不改变用户方位感、决策状态或对 workflow 的信任，就把它写进 artifact，而不是放到对话表层。
