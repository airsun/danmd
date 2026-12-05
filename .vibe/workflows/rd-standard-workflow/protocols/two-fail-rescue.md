# Protocol: Two-Fail Rescue

two-fail rescue rule 用来阻止 workflow 对同一问题反复执行无效修复。

## 触发条件

当同一 issue 或 gate failure 在两次 repair attempts 后仍未解决时触发。

示例：

- 同一 review finding 在两次 implementation repair 后仍出现。
- 同一 test failure 在两次定向修复后仍存在。
- 同一 verify gap 在两次补 implementation 或 tests 后仍存在。

## 必须停止

触发后，workflow 必须停止 repair attempts，并产出 `replan.md`。

replan 必须包含：

- failure summary
- 已尝试的 attempts
- 为什么这些 attempts 可能失败
- 对 `spec.md` 与 `design.md` 的重读记录
- new plan
- 是否需要 runtime escalation
- accepted spec 或 design 是否需要修订

## 允许的下一步动作

`replan.md` 存在后，可以执行以下动作之一：

| Action | When |
|---|---|
| continue implementation | replan 识别出具体 repair path |
| return to solution design | root cause 是 design ambiguity |
| return to spec | root cause 是 requirement ambiguity |
| escalate runtime | confidence 需要 dual-runtime review 或其它 provider |
| pause for user decision | scope 或 product behavior 必须改变 |

## Conversation Signal

触发该 protocol 必须发出 `rescue-triggered` signal。
