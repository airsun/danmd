---
workflow: rd-standard-workflow
artifact: raw-learning
source_task: define-rd-standard-workflow
date: 2026-05-16
status: raw
---

# Raw Learning: Personal Lightweight Signal Noise

## Decisions

- personal-lightweight 默认路径中 conversation signals 必须保持稀疏。
- 为什么重要：workflow 支持多个 runtime，但个人工作不应该变成操作 orchestration platform。
- evidence：package 已经将 role contracts 与 adapter metadata 分离，因此 adapter activity 大多数时候应属于内部细节。

## Failures

- 潜在 failure：如果暴露每一次 adapter choice 或内部 phase，正常任务会显得沉重。
- 出现位置：讨论 Claude Code 与 Codex 作为 runtime providers 时。
- attempted fix：增加 explicit silent event rules。
- result：`rules/silent-events.md` 已列出不应进入 conversation surface 的 internal events。

## Hidden Constraints

- 个人工作不是团队治理的缩小版。
- applies to：conversation signals、runtime adapter resolution、package composition。
- confidence：high。

## Reusable Patterns

- 除非用户可以行动，否则内部复杂性应进入 artifacts，而不是进入对话表层。
- reuse when：新增 adapters、gates 或 package composition features。
- avoid when：gate 阻塞进度或需要用户批准。

## Candidate Feedback Targets

| Learning | Target Asset | Suggested Change |
|---|---|---|
| adapter activity 不应成为 conversation noise | `rules/silent-events.md` | 定义 silent 与 visible event categories |
