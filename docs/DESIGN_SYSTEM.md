# Sellexplore Design System
**Version 1.2.0** | **Enterprise E-commerce Platform**

*This is the current, authoritative version. It resolves prior internal contradictions (the 12px text floor vs. an 11px exception, and "mobile-first" vs. "embrace density") and adds a canonical token-naming table (Section 10A) and a mobile density rule (Section 3) so implementations — human or AI-assisted — stay consistent.*

---

## 1. DESIGN PHILOSOPHY

To design a world-class platform like Sellexplore, we must reject the superficial. We are not designing a consumer social app, nor are we designing a flashy marketing page. We are building the operational nervous system for businesses.

Our philosophy is rooted in **Invisible Competence**. The interface should retreat, allowing the user's data, inventory, and operations to take center stage. Every design decision must minimize cognitive load, utilizing familiar interaction models refined to their absolute purest forms. We achieve elegance not through decoration, but through subtraction. When you remove everything that is unnecessary, what remains is inherently beautiful, confident, and highly usable. We build for longevity, avoiding transient design trends to create a timeless, enterprise-ready environment.

---

## 2. BRAND PHILOSOPHY

Sellexplore is a premium, enterprise-ready tool. Trust is our most valuable metric. Businesses are trusting us with their livelihood, their revenue, and their customers.

Our brand philosophy communicates stability, precision, and calm. We do not use bright colors to shout at the user; we use deliberate structure to guide them quietly. The brand is felt through the speed of the interface, the absolute predictability of the interactions, and the flawless execution of complex data presentation. Sellexplore feels like a quiet, well-lit room where serious work gets done efficiently.

---

## 3. MOBILE-FIRST PHILOSOPHY

The modern merchant does not sit at a desk all day; they manage their business from the warehouse floor, in transit, and during off-hours. Sellexplore begins strictly on the phone. Desktop is treated as a high-bandwidth expansion of the mobile experience, never the baseline.

**Core Mobile Directives:**
* **The Thumb Zone:** Every primary action, navigation element, and form submission must be easily reachable with a single thumb. Core navigation lives at the bottom or lower-middle of the viewport.
* **Intelligent Adaptation over Stacking:** We do not simply collapse desktop grids into single columns. Tables transform into scannable key-value list cards. Complex analytics switch from multi-axis charts to swipeable, single-metric trend lines.
* **Information Density:** We reject oversized mobile components. We use small, crisp typography and tight spacing to ensure users can see meaningful amounts of data without endless scrolling.
* **Touch Targets:** Interactive elements maintain a strict minimum hit area (44x44 points) invisibly, even if the visual element is smaller and more refined.

**NEW — Density Degradation Rule (v1.2.0):**
High-density desktop components (the product variant matrix, category trees, analytics tables) do not have a single mobile equivalent — they degrade through three tiers depending on available width and task:
1. **Full Density (≥ 960px):** Full matrix/table as specified in Section 12.
2. **Reduced Density (600–959px, e.g. tablet):** Table collapses non-critical columns behind a "+N more" expandable cell; primary columns (name, price, stock) remain visible.
3. **Card Density (< 600px, phone):** Each row becomes a key-value card per the existing Section 3 rule. For the variant matrix specifically, bulk-edit is replaced by a "Select variants" mode that surfaces a bottom sheet with the shared fields to bulk-apply — bulk actions are never lost on mobile, only re-housed.

This rule exists so "mobile dictates the logic" and "embrace density" stop being read as contradictory: density is preserved as *information*, not as *layout*, when the viewport shrinks.

---

## 4. TYPOGRAPHY PHILOSOPHY

Typography is the interface. It is our primary tool for hierarchy, wayfinding, and data comprehension. We do not rely on colorful backgrounds or heavy shadows to separate information; we rely on font weight, size, and color contrast.

**Core Typography Directives:**
* **Scale and Restraint:** The UI will utilize a restricted, relatively small typographic scale (12px to 14px as workhorses). We achieve a dense, "pro-tool" feel by prioritizing readability.
* **Operational Text Floor (revised):** We enforce a **12px minimum for all operational UI text** — any text a merchant reads to make a decision (prices, quantities, stock levels, statuses, dates, form labels, table cells). This is a hard floor, not a guideline, and exists for accessibility across cheap devices and older demographics.
* **Narrow non-operational exception:** Text that is purely orientational rather than decision-bearing — chart axis ticks, software version numbers, and legal/footer microcopy — may drop to 11px ("Tiny Text," Section 9). This exception is intentionally narrow: if an engineer is unsure whether a string counts as "operational," it does, and the 12px floor applies.
* **System Fonts:** We leverage native system fonts (San Francisco, Inter, Segoe UI) to guarantee zero-latency rendering, absolute familiarity, and perfect legibility at micro-sizes.
* **Hierarchy through Contrast:** Primary data is high-contrast (near black/white depending on mode). Metadata, timestamps, and secondary labels drop back to precise shades of gray.
* **Whitespace as Punctuation:** Margins and padding dictate relationships. Tight spacing groups related data; generous spacing separates distinct operational modules.

---

## 5. BRAND PERSONALITY

Sellexplore is the seasoned operational partner.

* **Confident:** We do not second-guess the user or clutter the screen with unnecessary onboarding pop-ups once they are experts.
* **Calm:** We never use alarming colors or chaotic animations. State changes are subtle.
* **Timeless:** We ignore Dribbble trends, glassmorphism, and neobrutalism. We design interfaces that will look as professional in ten years as they do today.
* **Professional:** We use precise language, exact numbers, and unambiguous iconography.

---

## 6. VISUAL LANGUAGE

Our visual language is structural and inherently minimalist. We design for high data density without feeling rigid or unforgiving.

* **Shape & Corner Philosophy:** We utilize a slightly softened, modernized premium radius scale. Inputs and buttons feature an 8px radius, cards use 12px, and dialogs use 16px. This strikes the perfect balance between serious enterprise capability and approachable, modern SaaS. Badges are fully rounded (pill-shaped) to distinguish them instantly from actionable buttons.
* **Border Philosophy:** We rely on hairline borders (1px solid, low-contrast grays) to define spatial boundaries.
* **Shadow Philosophy:** We employ a highly restrained, subtle elevation system. Default cards possess an almost imperceptible baseline shadow to separate them from the background. We use slightly stronger (but still diffuse) shadows for hovered cards, sticky headers, dropdowns, and modals to clearly establish z-index without creating a "floating" interface.
* **Data Density & Tables:** Tables use strict horizontal alignment (numbers right-aligned, text left-aligned). We strip out vertical dividers, relying on generous horizontal whitespace and subtle row-hover states for scannability. Row-hover uses `--color-row-hover` (see Section 10A) in both light and dark mode — never a hardcoded gray, since the correct hover tint differs by theme.

---

## 7. COLOR STRATEGY

Color is a functional tool for usability and accessibility. Neutral colors do 95% of the heavy lifting.

* **The Role of Neutrals:** A meticulously calibrated grayscale forms the structural foundation. Backgrounds, borders, text, and disabled states rely entirely on these grays to establish hierarchy without overwhelming the user's eyes.
* **The Role of Orange (Brand):** Orange is used with extreme restraint. It dictates the primary path of action (the "happy path"), active navigation states, and primary focus rings. **Orange must account for less than 5% of the interface.**
* **Accessibility:** Every color pairing must exceed WCAG AA standards. The interface must remain usable even if viewed in pure grayscale.

**Recommended Brand Palette: "Terracotta"**
We utilize a Terracotta orange (`#BC5633`). Pure, saturated oranges trigger psychological responses associated with cheapness or urgency. Terracotta's deep, earthy base subverts this, feeling incredibly mature and financially secure, while guaranteeing superior WCAG accessibility contrast against white text.

---

## 8. DESIGN PRINCIPLES EVERY DESIGNER MUST FOLLOW

1. **Mobile Dictates the Logic:** Do not draw a single desktop frame until the mobile flow is entirely resolved and tested with a thumb.
2. **Typography Over Decoration:** If a layout feels confusing, fix the typography. Do not add borders or backgrounds. Adjust weight, size, and proximity.
3. **Respect the Data:** The user's store data is the hero. Our interface is merely the frame.
4. **Zero Arbitrary Spacing:** Every margin and padding value must adhere to a strict 4pt/8pt grid system.
5. **Use Orange as a Scalpel, Not a Paintbrush:** Brand color is for primary wayfinding only.
6. **Accessibility is Non-Negotiable:** If a state, color, or interaction cannot be easily perceived or navigated via keyboard and screen reader, it does not ship.
7. **Embrace Density, Preserve It On Mobile:** Professional users prefer seeing more information over scrolling excessively. On small viewports, density is re-housed per the Density Degradation Rule (Section 3) — never simply deleted.

---

## 9. TYPOGRAPHY SYSTEM

* **Primary UI Font:** Inter (Open-source, tall x-height, tabular figures).
* **Code & Data Font:** JetBrains Mono (For API keys, IDs, Code).

### Display & Headings
* **Display XL:** Inter SemiBold 36px/40px. Hero metrics.
* **H1:** Inter SemiBold 24px/32px. Page-level titles.
* **H2:** Inter SemiBold 18px/24px. Section-level titles, card headers.
* **H3:** Inter Medium 16px/24px. Sub-section titles inside complex cards.
* **H4:** Inter Medium 14px/20px. Minor data grouping headers.

### Core UI & Reading
* **Body Large:** Inter Regular 16px/24px. Long-form reading, documentation.
* **Body Default:** Inter Regular 14px/20px. Standard interface text.
* **Body Small:** Inter Regular 13px/18px. High-density data views.
* **Caption:** Inter Regular 12px/16px. Metadata, timestamps. The floor for operational UI text.
* **Tiny Text:** Inter Medium 11px/14px. *Strict, narrow exception only:* graph axis labels or software version numbers — never operational data, never anything a merchant uses to make a decision (see Section 4).

### Functional & Interactive
* **Labels:** Inter Medium 13px/18px. Categorical tagging.
* **Button Text:** Inter Medium 14px/20px. Primary call-to-action text.
* **Sidebar:** Inter Medium 14px/20px. Left-hand navigation panels.
* **Table Header:** Inter Medium 13px/18px. Data column definitions.
* **Table Cell:** Inter/JetBrains Mono Regular 13px/20px. Raw data display.
* **Input Text:** Inter Regular 14px/20px (Strictly 16px on Mobile).

---

## 10. COMPLETE COLOR SYSTEM

### Foundations
* **Primary:** Light `#BC5633` | Dark `#D4704E`
* **Primary Hover:** Light `#A34828` | Dark `#E08768`
* **Secondary:** Light `#F4F5F7` | Dark `#2A2B2D`
* **Accent:** Light `#4F46E5` | Dark `#6366F1` (Focus rings — Indigo)
* **Neutral:** Light `#E5E7EB` | Dark `#374151`

### Status (Semantic)
* **Success (Green):** Light `#10B981` | Dark `#059669`
* **Warning (Amber):** Light `#F59E0B` | Dark `#D97706`
* **Danger (Red):** Light `#EF4444` | Dark `#DC2626`
* **Info (Blue):** Light `#3B82F6` | Dark `#2563EB`

### NEW — Row / Hover State
* **Row Hover:** Light `#F9FAFB` | Dark `#26272A` — subtle, ~2–3% luminance shift from the base surface, never a semantic color.

---

## 10A. CANONICAL TOKEN NAMING (new in v1.2.0)

To keep multiple engineers — and AI coding agents working across separate PRs — from inventing divergent variable names for the same concept, all implementations must use these exact token names. This is the single source of truth; component code should never hardcode hex values.

| Token | Purpose |
|---|---|
| `--color-primary` / `--color-primary-hover` | Terracotta brand action color |
| `--color-secondary` | Secondary surface/background |
| `--color-accent` | Indigo focus ring |
| `--color-neutral` | Structural grayscale borders/dividers |
| `--color-success` / `--color-warning` / `--color-danger` / `--color-info` | Semantic status colors |
| `--color-row-hover` | Table row hover tint |
| `--color-muted` | Disabled-state background |
| `--color-secondary-text` | Currency symbols, metadata, timestamps |
| `--radius-sm` (4px) / `--radius-md` (8px) / `--radius-lg` (12px) / `--radius-xl` (16px) / `--radius-pill` (9999px) | Radius scale per Section 11 |
| `--shadow-xs` / `--shadow-sm` / `--shadow-md` / `--shadow-lg` | Elevation scale per Section 11 |
| `--space-1` (4px) through `--space-6` (32px) | Spacing scale per Section 11 |

---

## 11. SPACING, RADIUS & ELEVATION SYSTEM

### Spacing Scale (8pt Grid)
* **4px (Tiny) — `--space-1`:** Label to input gap.
* **8px (XXS) — `--space-2`:** Inline component gap.
* **12px (XS) — `--space-3`:** Component padding.
* **16px (SM) — `--space-4`:** Base structural padding.
* **24px (MD) — `--space-5`:** Distinct group separation.
* **32px (LG) — `--space-6`:** Major structural separation.

### Radius System (Modernized Premium)
* **4px — `--radius-sm`:** Checkboxes, internal micro-components.
* **8px — `--radius-md`:** Inputs, Buttons, small standalone UI elements.
* **12px — `--radius-lg`:** Cards, Dropdown menus, Popovers.
* **16px — `--radius-xl`:** Dialogs, Modals, Drawers.
* **9999px — `--radius-pill`:** Badges, Tags, Notification dots.

### Shadow & Elevation System
* **XS (Resting) — `--shadow-xs`:** `0 1px 2px rgba(0,0,0,0.03)`. Extremely subtle separation for base cards.
* **SM (Hover/Sticky) — `--shadow-sm`:** `0 4px 6px -1px rgba(0,0,0,0.05)`. Hovered interactive cards, sticky table headers.
* **MD (Floating) — `--shadow-md`:** `0 10px 15px -3px rgba(0,0,0,0.1)`. Dropdowns, command palettes, toasts.
* **LG (Overlay) — `--shadow-lg`:** `0 20px 25px -5px rgba(0,0,0,0.1)`. Standard dialogs, modals.

---

## 12. COMPONENT SYSTEM

### E-Commerce Specific Components
Sellexplore requires dedicated, hardened e-commerce patterns beyond standard SaaS components.

* **Product Media Galleries:** Large main image (4:3 or 1:1) with a scrollable thumbnail rail below. Must support drag-and-drop reordering. Include a dedicated "Crop/Edit" overlay button on hover.
* **Product Variants:** Displayed as a dense matrix/table nested within the product edit page. Must include bulk-edit checkboxes to apply prices or SKUs to multiple variants simultaneously. On mobile, follows the Density Degradation Rule (Section 3): bulk actions surface via a bottom sheet rather than disappearing.
* **SKU Display:** Always rendered in JetBrains Mono. Must feature a "click-to-copy" micro-interaction on hover.
* **Pricing Layouts:** Currency symbols use `--color-secondary-text` (muted), while the integer is primary text. Decimals are smaller or tabularly aligned.
* **Inventory Badges:** Color-coded urgency. "In Stock" (Muted Gray), "Low Stock" (Warning Amber), "Out of Stock" (Danger Red).
* **Category Trees:** Nested, collapsible lists using an 8px left border indent per tier. Drag handles visible on hover for easy reorganization.
* **Store Builder / Theme Editor:** A two-pane layout. The left pane is a dense, 320px wide settings panel (using compact typography); the right pane is a scalable, live-updating iframe preview of the storefront.

### Data Visualization & Analytics
* **Chart Palette Rules:** Use a maximum of **6 colors** simultaneously on any single chart to prevent visual chaos. Ensure contrasting luminosities.
* **Legends:** Placed above the chart on mobile, or right-aligned on desktop. Clickable to toggle data series.
* **Tooltips:** Must follow the user's cursor but remain pinned within the chart bounding box. Show the exact timestamp (X) and value (Y).
* **Touch Gestures:** Mobile charts must support pinch-to-zoom and horizontal swiping for timeline panning.
* **Loading/Empty Analytics:** Provide a skeleton grid matching the chart axes. Empty states must explain *why* there is no data (e.g., "Waiting for your first sale") rather than showing a flat line.

---

## 13. EXHAUSTIVE STATE MANAGEMENT

Every interactive component in Sellexplore must explicitly define and support the following 16 states:

1. **Default:** The resting, base component styling.
2. **Hover:** Subtle background darkening or shadow elevation (SM).
3. **Focus:** Keyboard navigation engaged. Always utilizes the Indigo 2px offset ring (`--color-accent`).
4. **Pressed:** Mouse down / Touch down. Elements scale to `0.98` and backgrounds darken.
5. **Selected:** Checkbox checked, tab active. Usually adopts the Primary (Terracotta) color.
6. **Loading:** Original content is hidden (opacity 0), replaced by a perfectly centered spinner matching the text color. The component's dimensions *must not* change.
7. **Disabled:** Opacity 50%, background `--color-muted`, cursor `not-allowed`. Removes all hover/focus behaviors. **Not interactive at all** — see State 12 for the distinction from Read-only.
8. **Error:** Border shifts to `--color-danger`. Includes an error icon and descriptive helper text.
9. **Warning:** Border/background shifts to `--color-warning`. Used for "Soft" blocks (e.g., missing non-critical data).
10. **Success:** Temporary state (e.g., 2000ms checkmark after a save). Uses `--color-success`.
11. **Skeleton:** Gray shimmer effect matching the exact layout dimensions of the unloaded content.
12. **Read-only:** Visually similar to default, but slightly muted background, and text remains selectable/copyable. **Disambiguation from Disabled:** Read-only means "you cannot edit this, but you can still see, select, and copy it" (e.g. a locked order total); Disabled means "this control is entirely inert" (e.g. a save button while a required field is empty). If the user should ever want to copy or inspect the value, use Read-only, not Disabled.
13. **Dragging:** Elevated shadow (LG), cursor `grabbing`, slightly reduced opacity to see drop targets behind it.
14. **Dropping (Target):** Border becomes solid Indigo (`--color-accent`), background takes a 5% Indigo tint.
15. **Expanded:** Accordions/Dropdowns. Chevron icon rotates 180 degrees.
16. **Collapsed:** The default state for nested content.

---

## 14. ACCESSIBILITY & UX PHILOSOPHY

* **Keyboard First:** Full operability without a mouse. Modals trap focus.
* **Screen Readers:** Semantic HTML, `aria-live` for dynamic changes.
* **Progressive Disclosure:** Show essentials by default; hide complex edge cases behind logical reveals.
* **Forgiving Inputs:** The system never blames the user. Errors are specific and actionable.
* **Speed is Trust:** A fast UI feels secure. We use optimistic updates for toggles and settings.

---

## 15. DESIGN REVIEW WORKFLOW & CHECKLISTS

To prevent design drift and maintain enterprise quality, every PR that touches the UI must clear these checklists. Where possible, items are now written as binary pass/fail rather than subjective judgment calls (v1.2.0).

### 1. Designer Checklist
* [ ] Every text style used maps to a named style in Section 9 (no arbitrary font-size values in the file).
* [ ] No operational text renders below 12px; any 11px text is limited to chart axis labels or version strings only.
* [ ] Terracotta (`--color-primary`) appears on no more than one primary action per view.
* [ ] All 16 states from Section 13 are shown in the handoff file, including the Read-only vs. Disabled distinction where relevant.
* [ ] Empty state and error state mockups exist for this specific flow (not a generic placeholder).

### 2. Developer Checklist
* [ ] No hardcoded hex codes, px values, or shadow strings — only the tokens defined in Section 10A.
* [ ] Interactive components are built on accessible primitives (e.g., Headless UI / Radix).
* [ ] Tailwind (or equivalent) config is generated from Section 10A tokens, not extended with ad hoc values.
* [ ] Form inputs use correct semantic `type`/`inputmode` attributes (e.g. `type="email"`, `inputmode="numeric"`).
* [ ] Dense components (variant matrix, category tree, analytics tables) implement the three-tier Density Degradation Rule (Section 3), not a plain CSS collapse.

### 3. Accessibility Checklist
* [ ] The entire flow can be completed using only `Tab`, `Enter`, `Space`, and Arrow keys — verified by manual keyboard-only pass, not assumed.
* [ ] Every text/background pair measured at ≥ 4.5:1 contrast (tool-verified, e.g. axe or Stark).
* [ ] Indigo focus rings (`--color-accent`) are visible on every interactive element in both light and dark mode.
* [ ] Every error message is linked to its input via `aria-describedby`.

### 4. Performance Checklist
* [ ] Every `<img>`/media element has explicit width/height (or aspect-ratio) to prevent CLS.
* [ ] Skeleton components (State 11) match the pixel dimensions of their loaded counterpart within 2px.
* [ ] Charts and analytics widgets are lazy-loaded or loaded asynchronously, verified in the network waterfall.

### 5. Responsive Checklist
* [ ] Layout reflows using the Density Degradation Rule (Section 3) rather than uniform shrinking — verified at 375px, 768px, and 1280px.
* [ ] Every data table has a confirmed mobile card-view equivalent.
* [ ] Forms are capped at a maximum readable width (e.g. `max-w-xl`) on desktop.

### 6. Dark Mode Checklist
* [ ] Every surface uses `--bg-elevated`-style elevation tokens, not shadow-only separation.
* [ ] Primary buttons meet 4.5:1 contrast against the dark background, tool-verified.
* [ ] Pure black (`#000000`) is not used for any background surface.
* [ ] `--color-row-hover` (dark value) is present and distinct from the base surface color.

### 7. Touch Checklist
* [ ] Every touch target has a minimum 44×44px hit area (verified via computed hit-box, not just visual size).
* [ ] Primary navigation/actions are pinned within the bottom thumb zone on mobile.
* [ ] All text inputs render at exactly 16px on mobile viewports (prevents iOS auto-zoom).

### 8. Visual Regression Checklist
* [ ] Spacing values match the 8pt grid (`--space-1` through `--space-6`) with zero arbitrary values.
* [ ] Radii match Section 11 exactly (8px buttons, 12px cards, 16px modals, pill badges).
* [ ] Visual snapshot diff against Chrome, Safari, and Firefox shows no unintended shifts.

---

## NEXT STEPS: DESIGN_PATTERNS.MD

While this document governs the rules, tokens, and components of Sellexplore, the logical next step is the creation of a companion document: `DESIGN_PATTERNS.md`.

This subsequent document will define structural page templates, ensuring developers can replicate established, high-level layouts (e.g., "Add/Edit Product Pattern," "Analytics Dashboard Pattern," "Order Details Pattern") without redesigning page architecture from scratch — and should reference the Density Degradation Rule (Section 3) explicitly for every dense pattern it documents.
