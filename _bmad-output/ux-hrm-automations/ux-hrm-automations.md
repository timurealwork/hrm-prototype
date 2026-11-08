---
name: HRM automation builder UX
status: final
updated: 2026-11-08
sources:
  - imports/requirements.md
  - imports/previous-editor.png
---

# UX contract for HRM automations

[DESIGN.md](DESIGN.md) defines the inherited visual contract.

[EXPERIENCE.md](EXPERIENCE.md) defines authoring, validation and simulation behavior.

The user's attached requirements and UX discussion authorize implementation. This headless BMad UX run records the implementation assumptions separately from user decisions. Existing funnel CRUD, stage settings and transition rules remain distinct from the new automation surface.

Every surface is specified in the spine tables. No separate mockups were produced during this run. The application implementation is the visual test surface.

[Requirements reconciliation](reconcile-requirements.md) maps the supplied specification to the two contracts. [Previous-screen reconciliation](reconcile-previous-editor.md) records the qualitative issues raised in the UX discussion.

Desktop-first authoring and virtual waiting/approval controls are assumptions for the local prototype. They do not settle the long-term relationship between transition permissions and production automation execution.

