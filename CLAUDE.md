<!-- VIBE-MANAGED-SECTION:START package=rd-standard-workflow asset=runtime-entry runtime=claude-code version=0.1.0 -->
# Vibe Local R&D Workflow

This project uses `rd-standard-workflow` as a local personal-lightweight workflow.

Read these files before taking over a task:

- `.vibe/project-overlay.md`
- `.vibe/workflows/rd-standard-workflow/package.yaml`
- `.vibe/workflows/rd-standard-workflow/personal-local/runbook.md`
- `.vibe/workflows/rd-standard-workflow/protocols/gates.md`

Default behavior:

- Use Chinese for conversation unless the project explicitly says otherwise.
- Keep the workflow lightweight for individual development.
- Use artifacts under `.vibe/runs/<run-id>/` for phase handoff.
- Do not rely on hidden chat context as the only handoff.
- Preserve existing user changes.
- Stop and replan after the same issue fails twice.

When the user gives a task, follow:

```text
intake -> spec -> solution-design -> implementation-plan -> implement -> review -> test-plan -> test-exec -> verify -> delivery-summary -> learning
```

Project overlay:

See `.vibe/project-overlay.md`.
<!-- VIBE-OVERLAY:START id=project-context scope=project -->
Project-specific context lives in .vibe/project-overlay.md.
<!-- VIBE-OVERLAY:END id=project-context -->
<!-- VIBE-MANAGED-SECTION:END package=rd-standard-workflow asset=runtime-entry runtime=claude-code -->
