# Design Assistant Bridge

## 定位

Design assistant 是当前 Vibe run 中的可选子智能体/技能。它提供设计类专业输入，但不拥有独立 lifecycle，不接管 workflow，也不绕过 `solution-design`。

它的输出必须回流到 `design.md`，再由 implementation、review、test 和 verify 消费。

## Lifecycle

```text
accepted spec
  -> solution-design
  -> optional design assist
  -> design-assist-brief.md
  -> design-assist-result.md
  -> design.md absorbs accepted decisions
  -> implementation-plan
```

## 触发条件

| Trigger | Action |
|---|---|
| 用户显式要求 Open Design、设计助手、原型、deck、DESIGN.md、critique | 进入 design assist 决策 |
| spec 涉及 UI flow、页面结构、视觉层级、品牌语言 | 提议 design assist |
| solution-designer 无法仅凭文字给出足够 handoff | 提议 design assist 或 blocked design |
| review/verify 无法判断体验或视觉质量 | 使用 design critique 辅助判断 |
| implementation 需要可视参考降低返工 | 先产出可视参考 |

不触发：

- 纯后端或数据任务
- 脚本、配置、小范围 bug fix
- 文档修订
- 已有清晰设计约束的常规实现

## 能力分层

| Level | Scope | Default |
|---|---|---|
| L0 | 对话中识别可用设计助手，并提示用户选择 | yes |
| L1 | 使用当前 runtime 的设计助手 prompt/skill 做一次轻量咨询 | yes |
| L2 | 写入 `design-assist-brief.md` / `design-assist-result.md` handoff | yes |
| L3 | 可选调用 Open Design daemon/API 创建项目、运行 skill、取回 artifact | reserved |
| L4 | 团队 Design Center，自治理、自迭代、长周期任务 | no |

当前 workflow 只要求 L0-L2。L3/L4 是未来升级路径。

## Handoff Artifacts

设计助手 artifacts 属于一次 run：

```text
.vibe/runs/<run-id>/
  design-assist-brief.md
  design-assist-result.md
```

`design-assist-brief.md` 是给设计助手的输入：

- source artifacts
- design question
- desired output
- constraints
- return contract

`design-assist-result.md` 是带回研发流的输出：

- produced artifacts
- decisions
- mapping to spec
- implementation hints
- open questions
- gate implication

## 回流规则

`design-assist-result.md` 不能直接成为 implementation source of truth。

必须先由 `solution-designer` 评估：

```text
design-assist-result.md
  -> accepted / partially accepted / rejected decisions
  -> design.md
  -> design-gate
```

只有 accepted `design.md` 可以满足下游 handoff。

## Open Design 边界

Open Design 可作为参考能力来源：

- prototype skill
- deck skill
- template skill
- design-system skill
- critique / tweaks
- DESIGN.md
- artifact-first preview

但本 bridge 不要求 Open Design 产品可运行。Open Design daemon adapter 若未来出现，只能作为 L3 optional path。
