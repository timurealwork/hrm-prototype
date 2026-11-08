# Requirements reconciliation

Source is [the supplied specification](imports/requirements.md), read in full. The document is a user-provided requirements source. Its implementation directions are used within the task the user explicitly authorized.

| Source section | UX surface and behavioral contract |
|---|---|
| 1. Graphical editor | Canvas, searchable/collapsible block library, drag or button add, selection, copy/delete, connections, zoom/pan/grid/minimap/fit, undo/redo, layout, local save/restore |
| 2. Block types | START, TRIGGER, ACTION, CONDITION, SWITCH, WAIT, APPROVAL, STAGE TRANSITION, PARALLEL SPLIT, PARALLEL JOIN and END have identifiable type labels/icons, settings and typed ports |
| 3. Block settings | Context inspector exposes title/description and type-specific CRM fields, operators, values, AND/OR groups, action parameters, wait duration/event, target stage, approver and approval parameters |
| 4. Automation logic | Trigger settings, action settings, condition branches, multi-option switch, independent parallel branches and explicit joining are editable and exercised by simulation |
| 5. Validation | Issues list and node/edge markers cover missing starts/connections, unfinished paths/configuration, invalid conditions, cycles and incompatible connections. Selecting an issue focuses the affected element |
| 6. Simulation | Test-lead snapshot selector, run/pause/stop/restart, current node and traversed-edge highlight, conditions, field/stage deltas, execution log and final state |
| 7. Demonstration | Example includes lead creation, contact and resume checks, missing-contact task, stage transition, parallel assignment/notification, result check and end |
| 8. Architecture | Editor, registry, property forms, validator, local execution/simulation and event log remain separate concerns. JSON viewer exposes saved/current schema |
| 9. Priorities | P0 authoring, P1 logic/validation/demo and P2 simulation/log/JSON are represented in the surface map and journeys |
| 10. Constraints | Local prototype with no external CRM API, real messages, backend or production automation engine. Existing modules retain their responsibilities |
| 11. Result | Create, configure, branch, validate, simulate and inspect results form a single end-to-end journey |

No requested feature is intentionally dropped from the UX contract. Implementation coverage still requires functional verification in the application.

The source specifies downward execution for the future process builder. The earlier request for side ports applied to the existing funnel-transition graph. These two authoring contexts keep their own connection orientation.
