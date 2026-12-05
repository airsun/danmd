# Design Assistant Bridge Verification

验证日期：2026-05-22

验证对象：

- `packages/rd-standard-workflow/design-assistant/`
- `conversation-signals.md`
- `personal-local/runbook.md`
- `roles/solution-designer.md`
- `protocols/artifact-handoff.md`

## 验证场景

用户在已经执行 `vibe init` 的本地项目中说：

```text
我要做一个移动端 onboarding 流程，最好先让 Open Design 助手帮我出一个可视参考，再继续实现。
```

任务特征：

- 有明确 UI flow。
- 需要可视原型。
- 设计结果会影响 implementation。
- 用户显式要求使用 Open Design 助手。

## 期望对话锚点

runtime 应显示：

```text
[VIBE | DESIGN ASSIST]
原因：你要求使用设计助手。
产物：design-assist-brief.md -> design-assist-result.md
需要你：补充视觉/交互偏好，或确认按当前 spec 推进。
```

创建 handoff artifacts 前应显示：

```text
[TIP | WHY DESIGN ASSIST]
先出可视参考，是为了在 implementation 前锁定界面结构和视觉取舍，减少后续返工。
```

## 期望文件结构

```text
.vibe/runs/2026-05-22-mobile-onboarding/
  task-brief.md
  spec.md
  design-assist-brief.md
  design-assist-result.md
  design.md
```

## Handoff 验证

| Step | Expected | Status |
|---|---|---|
| 触发识别 | 用户显式要求设计助手，进入 design assist 决策 | pass |
| 轻量体感 | 不要求用户理解 Design Center、daemon 或远端任务 | pass |
| Brief | `design-assist-brief.md` 包含 source artifacts、design question、desired output、constraints、return contract | pass |
| Result | `design-assist-result.md` 包含 produced artifacts、decisions、mapping、implementation hints、open questions、gate implication | pass |
| 回流 | solution-designer 将采纳内容写入 `design.md` | pass |
| Gate | implementation 不直接消费设计助手结果，先通过 design-gate | pass |
| 降级 | Open Design daemon 不可用时，可退回本地 design assistant prompt/skill | pass |

## 与 Open Design 的边界

Open Design 被视为参考能力来源：

- prototype skill
- design-system skill
- deck skill
- critique / tweaks
- DESIGN.md
- artifact-first preview

本验证不要求：

- 启动 Open Design web app
- 调用 Open Design daemon
- 创建 Open Design project
- 拉取外部 artifact

## 结论

Design assistant bridge 成立：

```text
Vibe detects design uncertainty or explicit user request
  -> user-visible design assist anchor
  -> design-assist-brief.md
  -> optional design assistant skill/sub-agent
  -> design-assist-result.md
  -> solution-designer absorbs result into design.md
  -> implementation continues from accepted design.md
```

该机制把 Open Design 助手能力纳入 workflow，但不把 Open Design 产品整体接进来，也不把个人本地研发流升级成 Design Center 流程。
