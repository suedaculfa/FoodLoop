---
name: "FoodLoop Design System"
description: "Warm, trustworthy, and accessible light-mode design system for FoodLoop, a surplus food redistribution platform connecting donors, charities, and administrators."
---

## Overview

FoodLoop connects restaurants, markets, and cafeterias with local charities to rescue surplus food before it goes to waste. The interface is built to feel **warm, trustworthy, simple, and social-impact focused**—replacing cold enterprise clutter with stepped warm off-white surfaces, natural forest green primaries, and warm harvest orange accents. Every role (Donor, Recipient, Admin) operates inside a consistent, calm, desktop-first responsive workspace with clear status semantics and WCAG AA accessibility.

## Colors

The palette pairs a grounded **natural green** primary (`#11562A` / `#2E6F40`) for primary actions and trust signals with a **warm orange** secondary accent (`#9E4300` / `#D96B27` / `#FF8843`) for highlights and key alerts, resting on stepped warm off-white tonal surfaces (`#F7FBF0` canvas, `#F1F5EB` sidebar, `#FFFFFF` elevated cards).

Status badges are strictly standardized across every screen and role:
- **Open**: Green (`#E6F4EA` fill, `#11562A` text)
- **Reserved**: Blue (`#E8F1FC` fill, `#1558B0` text)
- **Confirmed**: Navy (`#E6EAF5` fill, `#1A2B6D` text)
- **Completed**: Gray-green (`#E7ECE8` fill, `#354739` text)
- **Expired**: Gray (`#EFEFEF` fill, `#4A4E4A` text)
- **Cancelled**: Red (`#FCE8E6` fill, `#A51D1A` text)
- **No-show**: Orange (`#FFF0E5` fill, `#9E4300` text)
- **Dispute pending**: Yellow (`#FEF6D8` fill, `#735100` text)

Every foreground and background pair clears WCAG AA (4.5:1 minimum for text, 3:1 for UI controls and focus rings). Never rely on color alone for status—pair every status badge with its explicit label and, where helpful, a status dot or icon.

```yaml
colors:
  accent: "#D96B27"
  focus-ring: "#11562A"
  success: "#11562A"
  on-success: "#FFFFFF"
  success-container: "#E6F4EA"
  on-success-container: "#11562A"
  warning: "#735100"
  on-warning: "#FFFFFF"
  warning-container: "#FEF6D8"
  on-warning-container: "#735100"
  info: "#1558B0"
  on-info: "#FFFFFF"
  info-container: "#E8F1FC"
  on-info-container: "#1558B0"
  status-open-bg: "#E6F4EA"
  status-open-text: "#11562A"
  status-open-border: "#A8D5B5"
  status-reserved-bg: "#E8F1FC"
  status-reserved-text: "#1558B0"
  status-reserved-border: "#B3D1F5"
  status-confirmed-bg: "#E6EAF5"
  status-confirmed-text: "#1A2B6D"
  status-confirmed-border: "#B4C0E3"
  status-completed-bg: "#E7ECE8"
  status-completed-text: "#354739"
  status-completed-border: "#BFCAC1"
  status-expired-bg: "#EFEFEF"
  status-expired-text: "#4A4E4A"
  status-expired-border: "#C9CCC9"
  status-cancelled-bg: "#FCE8E6"
  status-cancelled-text: "#A51D1A"
  status-cancelled-border: "#F2B8B5"
  status-noshow-bg: "#FFF0E5"
  status-noshow-text: "#9E4300"
  status-noshow-border: "#F5C6A5"
  status-dispute-bg: "#FEF6D8"
  status-dispute-text: "#735100"
  status-dispute-border: "#EBD58C"
  light:
    primary: "#11562A"
    on-primary: "#FFFFFF"
    primary-container: "#2E6F40"
    on-primary-container: "#FFFFFF"
    secondary: "#9E4300"
    on-secondary: "#FFFFFF"
    secondary-container: "#FF8843"
    on-secondary-container: "#4A1B00"
    tertiary: "#7A3346"
    on-tertiary: "#FFFFFF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD5"
    on-error-container: "#930009"
    background: "#F7FBF0"
    on-background: "#181D17"
    surface: "#F7FBF0"
    surface-dim: "#D7DCD1"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F1F5EB"
    surface-container: "#EBEFE5"
    surface-container-high: "#E5EADF"
    surface-container-highest: "#E0E4DA"
    on-surface: "#181D17"
    surface-variant: "#DCE5D9"
    on-surface-variant: "#404940"
    outline: "#70796F"
    outline-variant: "#C0C9BD"
    inverse-surface: "#2D322B"
    inverse-on-surface: "#EEF2E8"
```

## Typography

FoodLoop uses a three-role Google Fonts system: **Archivo** for clear, approachable headlines, **Lato** for warm, highly legible body copy and form labels, and **Spline Sans Mono** for status codes, tabular portion counts, and timestamps. All numbers in metrics, tables, and badges use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Archivo"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Archivo"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Archivo"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Archivo"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Archivo"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Lato"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Lato"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0.1px
  body-sm:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.2px
  label-lg:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.4px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.3px
```

## Layout & Spacing

FoodLoop uses a **desktop-first responsive application shell**: a persistent `256px` left role-based navigation sidebar on desktop (`lg:` and above) that collapses into a mobile drawer trigger on smaller screens, paired with a `64px` top header bar displaying the active organization name, role pill, and user menu. Inside the main content area, a fluid 12-column CSS Grid with generous `24px` gutters and `32px` page padding (`16px` on mobile) keeps cards airy and scannable on an 8px spacing rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 32px
```

## Elevation & Depth

Hierarchy relies on **tonal surface stepping** (`#F7FBF0` page background → `#F1F5EB` sidebar/header → `#FFFFFF` cards) reinforced by subtle `1px` `outline-variant` (`#C0C9BD`) hairline borders and soft ambient shadows (`0 1px 3px rgba(24, 29, 23, 0.06)`). Interactive focus states always render a crisp `2px` `focus-ring` (`#11562A`) outline with a `2px` offset so keyboard navigation is unmistakable.

## Shapes

Cards, alert banners, and containers use generous **rounded corners** (`16px` for cards and panels, `12px` for inputs and alerts, `8px` for buttons, `9999px` pill radius for status badges and role chips) to reinforce an approachable, community-first feel.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are calm and purposeful—`150ms` `ease-out` on button hovers, focus rings, and badge states; `220ms` `cubic-bezier(0.2, 0, 0, 1)` for mobile drawer and menu transitions. Never animate layout properties, and always respect `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice**: Warm, clear, and action-oriented. Speak plainly about surplus food, portions, pickup windows, and organizations without jargon.
- **Capitalisation**: Sentence case for headings, form labels, alert messages, and button labels; concise title case for navigation items and status badges.
- **Terminology**: Use *Donor*, *Recipient*, *Admin*, *Listing*, *Reservation*, *Portions*, *Pickup window*, and *Dispute*.
- **Button labels**: Verb-first outcome labels (*Create Listing*, *Reserve Portions*, *Approve Organization*), never vague *Submit* or *OK*.
- **Accessibility & errors**: Every form input has a visible `<label>`, helper text when needed, and a specific inline error message paired with `aria-invalid` and `aria-describedby`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Alert** → `@components/alert.html` — `alert-info`
- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
