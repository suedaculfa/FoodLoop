---
title: FoodLoop Documentation Index
description: Source-of-truth index for FoodLoop requirements, decisions, architecture, plans, and evidence
ms.date: 2026-12-17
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
| What decisions are still open? | [Decision register, open decisions](./decisions.md) | [Backlog open decision records](./backlog.md) |
| What are the current and target system boundaries? | [System architecture](./system-architecture.md) | [System architecture diagrams](./diagrams/system-architecture.md), [technical design](./technical-design.md) |
| What is the approved development Azure topology? | [ADR-001](./adr/ADR-001-dev-deployment-topology.md) | [Deployment architecture](./deployment-architecture.md), [decisions](./decisions.md) |
| What API routes and behavior are canonical? | [API design](./api-design.md), constrained by DR-07 in [decisions](./decisions.md) | Current FastAPI routes and generated OpenAPI |
| What database entities and migrations exist? | [Database design](./database-design.md) | `backend/alembic/` and SQLAlchemy models |
| What work should happen next, and in what order? | [Backlog](./backlog.md) | [Development plan](./development-plan.md), [milestones](./milestones.md) |
| How should developers use the HVE Core lifecycle? | [HVE Core Agentic SDLC](./agentic-sdlc.md) | [Repository Copilot instructions](../.github/copilot-instructions.md), [backlog](./backlog.md) |
| What issues were found in the 2026-12-15 consistency review? | [Consistency review](./planning/2026-12-15-consistency-review.md) | Finding-to-task mappings in the [backlog](./backlog.md) |
| Where are the original BRD/TDD and FRS? | [Archive note](./archive/README.md) | Historical `.docx` files in `docs/archive/` |

## Document lifecycle

The current requirements and design documents remain drafts until approved.
DR-01 through DR-18 are recorded as approved in [decisions](./decisions.md);
only behavior explicitly approved there is authorized within its recorded
scope. The affected requirement IDs identify where it applies; they do not
automatically approve every statement under an ID. Other requirement scope
remains draft until separately approved by a human. Approval does not verify
implementation or test outcomes. The historical
BRD/TDD and FRS are preserved unchanged under `docs/archive/`. Where their
content conflicts with approved decisions, follow the decision register and
the current requirements and architecture documents.
