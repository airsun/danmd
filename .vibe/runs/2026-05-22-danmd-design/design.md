---
workflow: rd-standard-workflow
phase: solution-design
role: solution-designer
status: draft
source_artifacts:
  - task-brief.md
  - spec.md
---

# Design

## Current Status

当前项目已进入 solution-design 阶段，但本 run 目录下尚未存在可读取的 accepted `task-brief.md` 与 `spec.md`。

## Required Before Accepting

- 将已经在对话中收敛的任务边界落到 `task-brief.md`。
- 将已确认的需求、边界、验收标准落到 `spec.md` 并标记为 `accepted`。
- 基于 accepted `spec.md` 补全本文件。

## Design Assistant Option

如果本阶段存在 UI flow、页面结构、视觉层级、原型或 design critique 不确定性，可以先创建：

```text
design-assist-brief.md -> design-assist-result.md -> design.md
```

`design-assist-result.md` 不能直接作为 implementation source of truth，必须由 solution-designer 吸收进本文件。
