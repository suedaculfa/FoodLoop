---
title: FoodLoop Archived Source Documents
description: Historical BRD, TDD, and FRS documents and the approved decisions that supersede conflicting content
ms.date: 2026-12-15
---

## Archive status

The original BRD/TDD and Functional Requirements Specification are preserved
here unchanged as historical sources. This note identifies the areas
superseded by approved decisions; it does not rewrite the original files.
When a conflict exists, use the [decision register](../decisions.md) and the
current requirements and design documents.

## Areas superseded by DR-01 through DR-18

* **Business and lifecycle rules:** DR-01 through DR-08 set Donor completion,
  the scheduled-pickup plus 15-minute no-show cutoff, partial reservations,
  the development worker topology, MVP distribution statistics, readiness
  behavior, the canonical current API, and the no-show penalty/dispute policy.
* **Security and listing state:** DR-09 through DR-13 limit AI to
  Donor-authored food facts, defer login throttling to the production gate,
  require a single development origin with Secure cookies and Origin
  validation, keep `CANCELLED` terminal, and block Donor cancellation when
  active reservations exist. CSRF protection is a production gate.
* **AI scope and privacy:** DR-14 through DR-17 require an AI notice, no
  prompt logging, and verified provider retention before publication; keep
  Recipient recommendations in MVP subject to those gates; and defer Donor
  AI drafting.
* **Development deployment:** DR-18 approves Azure for Students, one
  FastAPI-plus-React container on Azure Container Apps, Azure SQL free offer,
  and GHCR for development only. AKS, Redis, ACR, and Static Web Apps are
  excluded from this target. It does not approve production deployment.

## Archived files

* [BRD and Technical Design](./FoodLoop%20%E2%80%93%20Food%20Waste%20Redistribution%20Platform%20%281%29.docx)
* [Functional Requirements Specification](./FoodLoop_Functional_Requirements_Specification.docx)
* [Superseded decision review](./decision-review.md)
