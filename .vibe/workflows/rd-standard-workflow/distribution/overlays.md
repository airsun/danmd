# Overlays

overlay 是本地意图层，用来表达 package defaults 之外的项目、团队或个人上下文。它不是简单注释占位符。

## Scope

| Scope | 所有者 | 典型内容 | 默认存放 |
|---|---|---|---|
| `project` | 项目仓库 | 技术栈、目录约定、业务规则、项目事实 | 项目内 |
| `team` | 团队 | 代码规范、review 标准、发布流程 | 项目内或团队配置源 |
| `personal` | 个人 | 本地工具路径、个人偏好、临时约定 | 本机优先 |

每个 overlay 必须有 stable id 和 scope。

```md
<!-- VIBE-OVERLAY:START id=project-context scope=project -->
项目事实写在这里。
<!-- VIBE-OVERLAY:END id=project-context -->
```

## 保留规则

package update 必须保留已有 overlay 内容。ledger 应记录 overlay preservation result 或 overlay hash，用于后续判断。

overlay 不应被 package update 静默重排、删除或改写。

## Effective Context

当 workflow 需要合成 effective context 时，默认优先级为：

```text
package defaults < team overlay < project overlay < personal overlay
```

这只是上下文合成优先级，不是文件所有权优先级。高优先级 overlay 不允许静默改写低优先级来源文件。

## Project / Team / Personal 的边界

- project overlay 进入项目仓库，适合对所有协作者稳定成立的事实。
- team overlay 可以进入项目仓库，也可以来自团队级配置源。
- personal overlay 默认不应强制进入项目仓库，适合本地 runtime 合成。

Phase 0 只定义语义，不规定最终存储位置。

## 与旧版 PROJECT-CONTENT 的关系

旧版 `PROJECT-CONTENT` 等价于单一 project overlay。新版将其扩展为多 scope overlay：

- 项目事实仍可作为 project overlay。
- 团队规范进入 team overlay。
- 个人偏好进入 personal overlay。

这让个人环境和团队环境可以共享 package contract，但保持不同的本地意图层。
