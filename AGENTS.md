# Sellexplore — Agent Instructions

## Design System
`docs/DESIGN_SYSTEM.md` is the authoritative source for all colors, radii,
spacing, typography, and component states. `tokens.css` and
`tailwind.config.js` are its compiled implementation — reference tokens
(`bg-brand-primary`, `rounded-lg`, `shadow-md`, `p-6`, etc.), never
hardcoded hex/px values.

## taste-skill
Use `design-taste-frontend` for coherence enforcement only (one accent per
page, one radius family, no mid-page theme flips, above-the-fold hero
fit). It does not choose colors, type, or spacing here — the design system
above overrides any default it would otherwise infer. This is a dense
admin/e-commerce product, not a landing page — treat dashboards and data
tables as the "defer to existing system" case, not the freeform case.

## Before marking any UI task done
Run the checklist in `docs/DESIGN_SYSTEM.md` Section 15 (Designer,
Developer, Accessibility, Performance, Responsive, Dark Mode, Touch,
Visual Regression) and report which items were verified.