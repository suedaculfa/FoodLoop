---
title: FoodLoop HVE Core Agentic SDLC
description: Developer guide for the repository's HVE Core requirements, planning, implementation, testing, review, and documentation workflow
ms.date: 2026-12-28
---

## Purpose

Use this guide to run a bounded, evidence-led lifecycle for FoodLoop work.
The workflow preserves approved requirements and architecture, prevents context
drift, and keeps implementation tasks traceable to requirement and backlog IDs.

This guide does not approve application changes, open decisions, Azure
resources, or production deployment.

## Authority

Read the following sources before starting a task:

* [Decision register](./decisions.md) for decision statuses: approved DR-01
  through DR-33 and DR-35 through DR-40, owner-decided DR-34, and any later
  open decisions.
* [Backlog](./backlog.md) for task IDs, dependencies, status, and acceptance
  criteria.
* [Development plan](./development-plan.md) for the approved implementation
  sequence.
* [Functional requirements](./functional-requirements.md) and
  [non-functional requirements](./non-functional-requirements.md) for the
  affected requirement IDs.
* [Technical design](./technical-design.md), [system architecture](./system-architecture.md),
  and [deployment architecture](./deployment-architecture.md) for architecture
  and technology boundaries.
* [Requirements traceability](./requirements-traceability.md) for test and
  evidence expectations.

The decision register is authoritative when a current document conflicts with
historical or archived material. An OPEN decision remains a blocker.

## Requirement approval boundary

The requirement documents are drafts, not an approved baseline in their
entirety. The approved decision register identifies affected requirement IDs
and the specific behavior a human approved. For example, DR-01 approves the
owning Donor completion action under FR-DON-09; DR-12 approves terminal
`CANCELLED` behavior under FR-SYS-04; and DR-18 approves only the development
topology described for NFR-DEP-01. These approvals do not automatically
approve every statement or acceptance criterion under those IDs.

For implementation, cite the affected ID, the approving decision and its exact
scope, and the authorizing backlog item. A requirement or portion not
explicitly approved by a decision or a separate recorded human approval remains
draft. NFR-TEST-01, for example, has no approval recorded in DR-01 through
DR-18. Stop and seek human approval when the requested scope extends beyond
the recorded approval; an affected-ID reference or backlog status is not itself
approval. DR-19 through DR-33 and DR-35 through DR-40 are approved; DR-34 is
an owner decision, and the mentor will be informed and may override it.
Approval does not mean implementation or verification is complete.

## Start a task

1. Confirm the task is one user-authorized unit of work.
2. Identify the affected approved requirement IDs and backlog ID.
3. Read the relevant source-of-truth documents.
4. Confirm the task does not require an open decision or a change to an
   approved decision.
5. Create a separate branch for repository changes.
6. Use the HVE Core skill for the current lifecycle stage.
7. Retain validation evidence and update affected Markdown documents.

Stop if a requirement or backlog ID is missing, an open decision is needed,
the scope conflicts with approved architecture, or the task would introduce
an unapproved technology.

## Lifecycle routing

| Stage | HVE Core routing | Required result |
|---|---|---|
| Requirements | Use `requirements` for requirements engineering. Use `architecture` for ADR or architecture decisions. | Approved requirement IDs and a clear decision boundary |
| Planning | Use `rpi phase=plan`. | A task-centered plan with requirement and backlog traceability |
| Implementation | Use `rpi phase=implement`. | Only the approved task scope, with implementation evidence |
| Testing | Use repository tests and the plan's acceptance criteria. | Exact commands, outcomes, and retained evidence |
| Review | Use `rpi phase=review` or `code-review`. | Fresh-context review of canonical files and `git diff` |
| Documentation | Use `documentation` in `author` or `validate` mode. | Consistent requirements, architecture, traceability, and backlog updates |
| Git and PR | Use `git-workflow` in `pr-github` mode. | A draft PR for human review without merging |

The HVE Core plugin does not provide dedicated FoodLoop Product, QA, Backend,
or Frontend agents. Use `rpi` and general-purpose subagents with explicit
repository instructions for isolated implementation or review work. Do not
invent a dedicated agent when a reusable skill and a bounded subagent dispatch
are sufficient.

## Requirements and planning

Use `requirements` when the task changes or creates requirements. The skill
must preserve approved requirements and stop on an unresolved human decision.
Use `architecture` for ADR, system-boundary, or deployment design work.

Use `rpi phase=plan` to turn the approved task into a task-centered plan.
Every task must identify:

* Approved requirement IDs such as `FR-*` or `NFR-*`.
* The repository backlog ID such as `BL-CORE-01`.
* The approved decision IDs that constrain the task.
* Test and documentation evidence required for completion.

Do not create a plan for an unrelated backlog item. Do not select an open
decision from DR-19 through DR-21.

## Implementation

Use `rpi phase=implement` for approved plan tasks. Implementation must:

* Stay inside the selected `Pxx-Txx` task.
* Preserve existing architecture and technology choices.
* Keep application code unchanged when the task is documentation-only.
* Do not provision Azure resources.
* Use existing helpers, patterns, and APIs before adding new abstractions.
* Record implementation evidence in the changes record.

If implementation discovers an out-of-scope issue, log it as a follow-up item.
Do not silently widen the active task.

## Testing and evidence

Testing is a completion gate, not an optional final step. A task must retain:

* The exact test or validation command.
* The environment or required prerequisite.
* The result and count, when available.
* Any unavailable or skipped check and the reason.

No source inspection, build, or successful local run alone proves an approved
requirement. Use the requirement's acceptance criteria and the repository
traceability matrix to choose the test.

Before marking a backlog task Done:

1. Confirm the acceptance criteria are met.
2. Verify retained test evidence.
3. Confirm affected documentation is updated.
4. Update the backlog item with status and evidence.

Do not mark existing incomplete tasks Done.

## Review

Use `rpi phase=review` or `code-review` for a fresh-context review. Review the
complete canonical diff, including untracked files. The reviewer must verify:

* Requirement and backlog traceability.
* Decision and architecture preservation.
* Scope discipline and absence of application-code changes for docs-only tasks.
* Test evidence and validation limits.
* Markdown consistency and source-of-truth alignment.

The parent agent owns final findings and dispositions. A reviewer suggestion
does not become a fact until it is verified at the cited source.

## Documentation maintenance

Use `documentation` for authoring and validation. Update affected documents
in the same change:

* Requirements and acceptance outcomes.
* Decision register and ADRs when a human-approved decision changes.
* Architecture and deployment documents for approved boundaries.
* Requirements traceability for test evidence.
* Development plan and milestones for sequence or dependency changes.
* Backlog status and evidence.

Do not rewrite approved business requirements or change approved decisions.
Keep the documentation index and developer entry point linked to this guide.

## Installed HVE Core inventory

The installed plugin manifest identifies `hve-core` 3.2.2. Use the following
components for this workflow.

### Relevant skills

| Skill | Use |
|---|---|
| `rpi` | Research, plan, implement, review, and follow-up lifecycle |
| `requirements` | BRD, PRD, requirement, and traceability engineering |
| `architecture` | ADR and architecture review or diagram work |
| `documentation` | Documentation authoring, drift, validation, and maintenance |
| `code-review` | Fresh-context functional review |
| `git-workflow` | Branch, commit, and GitHub PR operations |
| `hve-builder` | Repository Copilot customization authoring and validation |
| `backlog` | External tracker mutations, not local Markdown backlog edits |
| `security`, `privacy`, `responsible-ai`, `supply-chain`, `accessibility` | Explicitly requested specialist reviews |
| `hve-setup` | Plugin setup or upgrade work, not routine implementation |
| `investigation` | Bounded evidence collection for logs, telemetry, and artifacts |
| `ai-evaluation` | AI-system evaluation datasets and metric planning |
| `data-engineering` | Data catalog, pipeline, and DataOps work |
| `data-science` | Data-science feasibility, EDA, and MVE work |
| `design-thinking` | Design Thinking method and artifact work |
| `engagement-reporting` | Engagement status reporting |
| `presentation-media-production` | Slide, screen-capture, voice-over, and video production |
| `ux-design` | User journey, UX research, and surface design |

### Explicit-dispatch agents

The plugin manifest includes specialist agents that are explicit-dispatch only.
Do not invoke them autonomously:

| Agent | Boundary |
|---|---|
| `evidence-collector` | Investigation skill evidence extraction |
| `security-assessor` | Security skill or code-review security vector |
| `security-verifier` | Independent verification of security findings |
| `privacy-control-assessor` | Privacy control review |
| `rai-governance-assessor` | Responsible AI governance review |
| `cve-reachability-assessor` | Supply-chain vulnerability reachability |
| `outlook-drafter` | Engagement-reporting Outlook draft |

### Relevant instruction rules

The plugin provides these reusable rules:

* `copilot-tracking-location.instructions.md` and
  `copilot-tracking.instructions.md` for durable RPI state.
* `hve-builder.instructions.md` for Copilot customization artifacts.
* `backlog-guardrails.instructions.md` for tracker-bound mutation roots.
* `markdown.instructions.md` and `writing-style.instructions.md` for Markdown.
* `telemetry-overlay.instructions.md` and `vex-standards.instructions.md`
  for specialized planning and supply-chain work.

Repository-level instructions remain the active project contract. Plugin
instructions provide reusable conventions and must not override the
authoritative FoodLoop docs.

## Developer checklist

Before implementation:

* [ ] Read the authoritative docs.
* [ ] Identify approved requirement and backlog IDs.
* [ ] Confirm no open decision blocks the task.
* [ ] Create a separate branch.
* [ ] Use the appropriate HVE Core skill.

Before marking Done:

* [ ] Run the required tests or validation checks.
* [ ] Retain exact evidence.
* [ ] Update affected Markdown documents.
* [ ] Update the backlog item status and evidence.
* [ ] Run fresh-context review.
* [ ] Prepare a draft PR for human review.

Do not check a human review checkbox or merge a PR on behalf of the user.
