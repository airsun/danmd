# Task Brief

## Context

用户提供了 danmd 打开链路、Related 列表、Reading 清单的代码审查，指出隐藏文件无法作为初始文档打开、快速切换文档存在竞态、复用实例不打开浏览器、OpenSpec/Vibe companion 在目录模式下失效等问题。

## Scope

- 修复 file mode 下显式指定的 hidden Markdown 文档不进入文件列表的问题。
- 修复 `loadDocument` 的响应竞态与加载失败静默问题。
- 让复用已有实例时仍尊重 `--open`。
- 让 OpenSpec/Vibe companion 在目录模式下按当前文档所在 change/run 前缀推荐。
- 补充可执行验证。

## Non-Goals

- 不重做 800ms context polling 机制。
- 不实现目录扫描缓存或性能重构。
- 不改变 Reading List 的 MRU 排序语义。
