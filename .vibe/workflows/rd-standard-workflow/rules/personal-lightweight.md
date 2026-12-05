# Personal Lightweight 默认姿态

personal-lightweight 是个人工作的默认姿态。系统后续可以支持更重的执行形态，但高频路径必须像低摩擦开发助手，而不是组织级仪式。

## 默认行为

- 使用一条主执行路径。
- conversation signals 保持稀疏且有用。
- 优先使用本地 artifacts，而不是外部协调。
- 正常任务中不要求用户选择 runtime adapters。
- 不暴露 internal adapter calls、routine phase progress 或 package composition details。
- 仅在 gate 阻塞或决策会改变 scope/risk 时请求用户输入。

## Escalation 触发条件

只有满足以下条件之一时，才从 personal-lightweight 默认姿态升级：

| Trigger | Escalation |
|---|---|
| P0/P1 review disagreement | dual-runtime-review |
| 存在两个合理实现方向 | parallel-worktrees |
| 同一问题失败两次 | two-fail-rescue |
| 任务超过单次 focused work session，但 gates 清楚 | long-running-unattended-execution |
| 需要领域专门质量责任 | future capability-center execution |

## 对话预算

常规任务只展示：

- task accepted
- artifact ready
- gate blocked
- rescue triggered
- verification passed or failed
- knowledge captured

其它内容应记录在 artifacts 中，而不是叙述给用户。
