# Protocol: Artifact Handoff

artifact handoff 是标准 R&D workflow 的核心可移植规则。它让 workflow 可以跨 chat sessions、CLI calls、worktrees 与 runtime providers 运行，而不依赖隐藏 conversation state。

## 规则

每个 phase 消费 accepted artifacts 与 repository state。phase 可以使用当前 conversation 作为 working context，但下一 phase 必须能够仅凭 artifacts 恢复。

## 必需 Artifacts

| Artifact | Producer | Consumers |
|---|---|---|
| `task-brief.md` | spec-writer | spec-writer, solution-designer |
| `spec.md` | spec-writer | all downstream roles |
| `design.md` | solution-designer | implementer, reviewer, verifier |
| `implementation-plan.md` | implementer | implementer, reviewer |
| `implementation-report.md` | implementer | reviewer, test-planner, verifier |
| `review-report.md` | reviewer | implementer, test-planner, verifier |
| `test-plan.md` | test-planner | test-runner, verifier |
| `test-report.md` | test-runner | verifier |
| `verification-report.md` | verifier | delivery-summary, learning |
| `delivery-summary.md` | verifier | user, archive |
| `raw-learning.md` | verifier | knowledge curator, future workflow updates |
| `replan.md` | implementer or verifier | implementer, solution-designer, spec-writer |

## 可选 Run-local Artifacts

这些 artifacts 只在触发对应可选能力时创建，位于 `.vibe/runs/<run-id>/`，不改变默认 phase 顺序。

| Artifact | Producer | Consumers | Trigger |
|---|---|---|---|
| `design-assist-brief.md` | solution-designer | design-assistant | 用户显式要求设计助手，或设计不确定性影响实现 |
| `design-assist-result.md` | design-assistant | solution-designer, verifier | 设计助手完成一次辅助 |

`design-assist-result.md` 不是 implementation source of truth。它必须先被 `solution-designer` 吸收进 accepted `design.md`，下游 phase 才能消费相关设计决策。

## Artifact Header

每个 handoff artifact 应包含：

```markdown
---
workflow: rd-standard-workflow
phase: <phase-id>
role: <role-id>
status: draft | accepted | blocked
source_artifacts:
  - <path>
---
```

## 接受条件

只有标记为 `accepted` 的 artifacts 可以满足下游 handoff requirements。`blocked` artifact 必须指出 return phase 与 next action。
