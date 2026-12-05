---
workflow: rd-standard-workflow
artifact: inspect-candidate
source_raw: packages/rd-standard-workflow/knowledge/raw/2026-05-16-personal-lightweight-signal-noise.md
target_asset: packages/rd-standard-workflow/rules/silent-events.md
status: needs-human-review
---

# Inspect Candidate: Personal Lightweight Signal Noise

## Trigger Scenario

workflow 增加 runtime adapters、package contracts 或内部 orchestration details；这些内容对执行有用，但在普通个人工作中对用户无用。

## Failure Or Opportunity

如果每个 internal event 都进入 conversation，个人 workflow 会开始像沉重平台。

## Root Cause

同一架构需要同时支持轻量个人工作与未来更强 orchestration。如果没有 silence rule，implementation details 会泄漏到 conversation surface。

## Proposed Rule

在 personal-lightweight 默认路径中，adapter selection、routine file reads、template expansion 与 successful non-milestone gates 默认保持静默。只展示 blockers、required decisions、ready deliverables、rescue triggers 与 reusable knowledge capture。

## Scope

- applies to：conversation signals、runtime adapter mapping、package composition、routine execution。
- 不适用：blocked gates、rescue、user decisions 或 deliverable artifact readiness。

## Feedback Target

- Asset: `packages/rd-standard-workflow/rules/silent-events.md`
- Proposed edit：增加 silent-by-default 与 must-be-visible event lists。

## Review Decision

- [ ] accept into canon
- [ ] revise
- [ ] reject
