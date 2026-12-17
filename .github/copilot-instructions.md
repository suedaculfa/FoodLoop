---
title: FoodLoop Copilot Instructions
description: Repository workflow requirements for the HVE Core agentic software development lifecycle
---

## Authority and baseline

* Read the relevant documents under `docs/` before changing the repository.
  Start with `docs/decisions.md`, `docs/backlog.md`,
  `docs/development-plan.md`, and the affected requirements, architecture,
  traceability, or deployment documents.
* Treat approved DR-01 through DR-18 as the authoritative baseline.
  DR-19 through DR-21 are OPEN. Never select an open option or infer approval.
* Use `docs/agentic-sdlc.md` for the repository workflow and HVE Core routing.
  Preserve the approved React, TypeScript, FastAPI, SQLAlchemy, Alembic,
  SQL Server/Azure SQL, Gemini, Docker, GHCR, and Azure Container Apps choices.

## Required lifecycle

* Work on one user-authorized task at a time. Do not start unrelated backlog
  items or implementation phases.
* Requirements: use the HVE Core `requirements` skill for requirement
  engineering. Use `architecture` for ADR or architecture work. Do not rewrite
  approved business requirements or approved decisions.
* Planning: use `rpi phase=plan`. Every task must cite approved requirement IDs
  and the repository backlog ID that authorizes it. Approval applies only to
  behavior explicitly recorded in an approved decision or separately approved
  requirement, not automatically to every statement under an affected ID.
* Implementation: use `rpi phase=implement`. Keep changes within the approved
  task boundary and preserve existing architecture and technology choices.
* Testing: retain the exact command, outcome, and evidence for every required
  test. A task is not Done without validation evidence.
* Review: use `rpi phase=review` or the `code-review` skill for a fresh-context
  review of canonical files and `git diff`.
* Documentation: use the `documentation` skill for authoring and validation.
  Update affected requirements, decisions, architecture, traceability,
  milestones, development plan, and backlog documents.
* Git and PRs: use `git-workflow` for branch and GitHub PR work. Never merge a
  pull request on behalf of the user.

## Traceability and evidence

* Before implementation, identify the approved requirement IDs and backlog ID.
  If either is missing or ambiguous, stop and report the blocker.
* Keep code-observed behavior separate from acceptance-tested behavior.
* Link implementation tasks to the relevant approved requirement and backlog
  IDs in the plan, changes record, review, and affected Markdown documents.
* A completed task must retain test evidence. A source inspection or successful
  build alone is not acceptance evidence.
* Update the affected backlog item with its current status and evidence. Do not
  mark incomplete work Done.

## Stop and scope rules

* Stop when an open decision is needed, a requirement or backlog ID is missing,
  the task would change approved architecture, or the requested scope conflicts
  with the authoritative docs.
* Do not modify application source code when the user limits a task to
  documentation.
* Do not provision Azure resources, introduce unapproved technologies, or
  perform production deployment work.
* Preserve existing user changes and do not create reports, plans, or tracking
  documents unless the user requests them or they are necessary deliverables.
