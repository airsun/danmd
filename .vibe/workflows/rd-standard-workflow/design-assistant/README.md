# Design Assistant

Design assistant bridge 定义 Vibe workflow 如何按需使用设计类子智能体/技能，而不是接入一个独立 Design Center。

基本判断：

```text
Vibe = 外层研发工作流主控
solution-designer = 正式 design source of truth 的所有者
design assistant = 可选 specialty skill / sub-agent
```

设计助手适合处理：

- UI flow、页面结构和交互路径不确定
- 需要可视原型、deck 或 design critique
- 需要 DESIGN.md 或品牌/视觉方向辅助
- implementation 前需要降低体验返工风险

设计助手不适合处理：

- 纯后端、脚本、数据处理、小范围 bug fix
- 已经有清晰设计约束的常规实现
- 需要组织级 Design Center 自治理的长期任务

## 阅读顺序

1. `design-assistant-bridge.md`：触发条件、L0-L3 分层、handoff 与回流规则。
2. `conversation-surface.md`：`[VIBE | DESIGN ASSIST]` 与 `[TIP | WHY DESIGN ASSIST]` 的显示纪律。
3. `templates/`：`design-assist-brief.md` 与 `design-assist-result.md` 模板。
4. `verification/`：设计助手桥接验证记录。

## 不是 Design Center

本目录不定义独立中心、远端任务、生产 runner 或 Open Design daemon adapter。Open Design 是参考能力来源：它证明 design skill、DESIGN.md、prototype、deck、template 和 critique 可以组成设计助手能力。

当前 contract 只要求：

```text
Vibe detects design uncertainty
  -> user chooses whether to enable design assistant
  -> design-assist-brief.md
  -> design-assist-result.md
  -> solution-designer absorbs into design.md
```
