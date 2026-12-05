# Design Assistant Conversation Surface

设计助手的 conversation surface 只在用户需要决策、或 workflow 方位发生变化时出现。它不是内部调度日志。

## Stage Banner

当 workflow 提议启用设计助手时：

```text
[VIBE | DESIGN ASSIST]
原因：这个任务有界面/体验不确定性。
产物：design-assist-brief.md -> design-assist-result.md
需要你：选择本地继续，或先让设计助手出可视参考。
```

如果用户已经显式要求设计助手：

```text
[VIBE | DESIGN ASSIST]
原因：你要求使用设计助手。
产物：design-assist-brief.md -> design-assist-result.md
需要你：补充视觉/交互偏好，或确认按当前 spec 推进。
```

## Action Tip

创建 handoff artifacts 前：

```text
[TIP | WHY DESIGN ASSIST]
先出可视参考，是为了在 implementation 前锁定界面结构和视觉取舍，减少后续返工。
```

进入回流时：

```text
[TIP | SOURCE OF TRUTH]
设计助手结果会先回到 design.md；implementation 仍以 accepted design.md 为准。
```

## 静默事件

默认不展示：

- 选择具体 prompt 或 skill
- adapter selection
- 整理 brief 上下文
- 模板展开
- routine file reads/search
- Open Design 产品或 daemon 是否可用的内部探测

这些内容应写入 `design-assist-brief.md` 或 `design-assist-result.md`，而不是浮到对话表层。

## 显示纪律

- 如果用户无法据此行动，不显示 banner。
- 如果只是普通 solution-design，不显示 design assist。
- 如果设计助手不可用但任务仍可本地推进，说明降级为本地 solution-design，不制造阻塞感。
