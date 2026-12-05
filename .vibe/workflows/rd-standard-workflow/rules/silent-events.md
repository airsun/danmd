# Silent Event Rules

personal-lightweight path 保护的是用户注意力。内部 workflow activity 应该沉淀在 artifacts，而不是持续在 conversation 中播报。

## 默认必须静默

- runtime adapter mapping 成功时。
- 读取 context files。
- 展开 templates。
- 不影响用户决策的 routine shell commands。
- 不需要用户确认的 passing gates。
- two-fail threshold 之前的 internal retries。
- formatting 或 mechanical artifact updates。

## 必须可见

- gate 阻塞进度。
- 同一问题达到 two-fail threshold。
- runtime adapter 无法产出 required artifact。
- 任务需要 scope、product 或 risk confirmation。
- deliverable artifact 已准备好供用户 review。
- reusable inspect candidate 被创建。

## 判断准则

如果用户无法据此行动，且它不能提升信任感，就不要把它放到 conversation surface。
