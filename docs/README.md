---
title: FoodLoop Documentation Index
description: Source-of-truth index for FoodLoop requirements, decisions, architecture, plans, and evidence
ms.date: 2026-12-28
---

## Purpose

Use the document in the "Single source of truth" column for the question
listed. Supporting documents provide detail but must not silently override
that source. For approved decisions, the register remains authoritative.

## Single source of truth

| Question | Single source of truth | Supporting documents |
|---|---|---|
| What business scope and policies are approved? | [Decision register](./decisions.md) | [Functional requirements](./functional-requirements.md), [BRD/TDD archive note](./archive/README.md) |
| What does the product need to do? | [Functional requirements](./functional-requirements.md) | [Requirements traceability](./requirements-traceability.md) |
| What business outcomes must be demonstrable? | [Acceptance scenarios](./acceptance-scenarios.md) | [Decision register](./decisions.md), [Functional requirements](./functional-requirements.md) |
| What quality, security, and operational targets apply? | [Non-functional requirements](./non-functional-requirements.md) | [Security design](./security-design.md), [deployment architecture](./deployment-architecture.md) |
| What is implemented, tested, and still unverified? | [Requirements traceability](./requirements-traceability.md) | [Backlog](./backlog.md), source and test paths linked from the matrix |
| Are any decisions still open? | [Decision register](./decisions.md) | [Backlog](./backlog.md) |
| What are the current and target system boundaries? | [System architecture](./system-architecture.md) | [System architecture diagrams](./diagrams/system-architecture.md), [technical design](./technical-design.md) |
| What is the approved development Azure topology? | [ADR-001](./adr/ADR-001-dev-deployment-topology.md) | [Deployment architecture](./deployment-architecture.md), [decisions](./decisions.md) |
| What API routes and behavior are canonical? | [API design](./api-design.md), constrained by DR-07 in [decisions](./decisions.md) | Current FastAPI routes and generated OpenAPI |
| What database entities and migrations exist? | [Database design](./database-design.md) | `backend/alembic/` and SQLAlchemy models |
| What work should happen next, and in what order? | [Backlog](./backlog.md) | [Development plan](./development-plan.md), [milestones](./milestones.md) |
| How should developers use the HVE Core lifecycle? | [HVE Core Agentic SDLC](./agentic-sdlc.md) | [Repository Copilot instructions](../.github/copilot-instructions.md), [backlog](./backlog.md) |
| What issues were found in the 2026-12-15 consistency review? | [Consistency review](./planning/2026-12-15-consistency-review.md) | Finding-to-task mappings in the [backlog](./backlog.md) |
| Where are the original BRD/TDD and FRS? | [Archive note](./archive/README.md) | Historical `.docx` files in `docs/archive/` |

## Document lifecycle

The current requirements and design documents remain drafts where implementation
or verification is outstanding. DR-01 through DR-33 and DR-35 through DR-40 are
approved in [decisions](./decisions.md); DR-34 is an owner decision recording
the code-derived Donor permission matrix. The mentor will be informed and may
override it. Only behavior explicitly recorded in the decision register is
authorized within its scope. DR-25 approves current-behavior portions of MVP
FRs in bulk, and the later decisions add their specific outcomes. Approval
does not verify implementation or test outcomes. The historical
BRD/TDD and FRS are preserved unchanged under `docs/archive/`. Where their
content conflicts with approved decisions, follow the decision register and
the current requirements and architecture documents.
