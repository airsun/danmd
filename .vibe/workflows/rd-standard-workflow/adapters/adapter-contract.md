# Runtime Adapter Contract

runtime adapters 将抽象 workflow roles 映射到具体 agent environments，例如 Claude Code 与 Codex。

## Adapter 职责

adapter 必须声明：

- runtime id
- supported invocation modes
- supported workflow roles
- expected inputs
- expected outputs
- permission assumptions
- sandbox 或 worktree requirements
- known limitations

## Role Mapping

role definitions 保持 runtime-agnostic。adapter 文件提供映射。

示例：

```yaml
role_mappings:
  reviewer:
    preferred: true
    invocation_mode: cli
    output_artifact: review-report
```

## Output Normalization

adapter 必须产出 role contract 要求的 artifact type。它可以在内部使用 runtime-specific prompts 或 commands，但下游 phases 只能消费 normalized artifact。

## Permission Boundary

workflow packages 声明期望 capabilities。项目或用户批准实际 runtime permissions。adapter 不得静默扩大已批准 permission boundary。

## Parallel Compatibility

当用于 parallel worktrees 时，adapter 必须：

- 接收 isolated workspace path
- 只写入 assigned workspace
- 以 artifacts 形式输出 reports
- 避免 worker-to-worker direct communication
