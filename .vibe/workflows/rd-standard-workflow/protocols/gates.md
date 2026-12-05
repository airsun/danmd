# Protocol: R&D Gates

gates 用来防止 workflow 在需求模糊、设计不清、严重 review findings 未解决或 requirement evidence 缺失时继续前进。

## Gate 结果

每个 gate 返回以下结果之一：

| Result | Meaning |
|---|---|
| pass | 继续进入下一 phase |
| pass-with-risk | 继续，但必须在下一 artifact 中记录 accepted risk |
| blocked | 停止，并回到指定 phase |

## Spec Gate

**评估对象：** `spec.md`

阻塞条件：

- requirements 模糊。
- scope 无边界。
- acceptance criteria 缺失。
- non-goals 或 constraints 不清晰，并足以影响 implementation。

blocked output 必须包含：

- 缺失问题或歧义点
- 为什么重要
- 需要用户或 spec-writer 执行的动作

## Design Gate

**评估对象：** `design.md`

阻塞条件：

- architecture 或 implementation boundary 不清楚。
- implementation 所需 data flow 或 interface shape 缺失。
- integration points 未命名。
- 重大 trade-offs 被隐藏。
- design 无法映射回 accepted spec。

blocked output 必须包含：

- 缺失的 design decision
- 下游 implementation 或 review risk
- 需要 solution-designer 执行的动作

## Review Gate

**评估对象：** `review-report.md`

阻塞条件：

- 任意 P0 finding 未解决。
- 任意 P1 finding 未解决。
- reviewer confidence 太低，无法在不升级的情况下 approve。

blocked output 必须包含：

- finding id
- severity
- evidence
- 需要 implementer 执行的动作
- 是否建议 dual-runtime review

## Verify Gate

**评估对象：** `verification-report.md`

阻塞条件：

- spec requirement 缺少 implementation evidence。
- spec requirement 缺少必要 test evidence。
- design obligation 未满足或未记录 waiver。
- verifier 无法将结果映射回 accepted artifacts。

blocked output 必须包含：

- requirement id
- missing evidence type
- return phase：implementer、test-planner 或 test-runner

## Gate 信号

blocked gates 必须发出 `gate-blocked` conversation signal。passing gates 在 personal-lightweight 默认路径中可以保持静默，除非它本身是重大里程碑。
