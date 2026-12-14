# Design System Master File — PulseClass+

> **LOGIC:** When refining or building a specific route or component (`/` Landing, `/class/[code]` Teacher Command Center & Projector HUD, `/join/[code]` Mobile Student Room), strictly follow this Master file unless a page-specific override exists in `design-system/pages/[page-name].md`.
>
> **Generated & Adapted via:** `ui-ux-pro-max` + PulseClass+ Semantic Token System
> **Visual Direction:** **Dark Mode + Bento Grid + Glassmorphism** (with WCAG AA High-Contrast Light Mode toggle)

---

## 1. Visual Architecture & Aesthetic

- **Primary Theme (Default):** Dark Command-Center Glassmorphism (`#070b17` deep indigo-slate canvas, translucent glass bento cards, `1px` luminous borders, electric indigo → cyan → violet gradients).
- **Secondary Theme (`[data-theme="light"]`):** Crisp daylight SaaS (`#f3f6ff` canvas, frosted white cards, `>= 4.5:1` WCAG AA contrast tokens).
- **Layout Pattern:** **Bento Grid Showcase** on desktop (`1440px` / `1024px`) collapsing cleanly to a single-column vertical thumb-friendly stack on mobile (`375px` / `390px`), zero horizontal overflow.
- **Status Ambient Glows:**
  - **On Track:** Emerald-Teal (`#6ee7b7` / `--pill-emerald-*`)
  - **Watch / Caution:** Amber-Gold (`#fde68a` / `--pill-amber-*`)
  - **Group Alert:** Coral-Rose (`#fecdd3` / `--pill-rose-*`)

---

## 2. Color & Semantic Token Palette

### Dark Mode (`:root, [data-theme="dark"]`)
| Role | Value | CSS Variable |
|------|-------|--------------|
| Canvas Background | `#070b17` | `--bg-canvas` |
| Glass Surface | `rgba(15, 23, 42, 0.82)` | `--bg-surface` |
| Solid Surface | `#0f172a` | `--bg-surface-strong` |
| Elevated Surface | `rgba(30, 41, 59, 0.78)` | `--bg-elevated` |
| Subtle Border | `rgba(148, 163, 184, 0.24)` | `--border-subtle` |
| Luminous Glow Border | `rgba(99, 102, 241, 0.45)` | `--border-glow` |
| Primary Text | `#f8fafc` | `--text-primary` |
| Secondary Text | `#cbd5e1` | `--text-secondary` |
| Muted Text | `#94a3b8` | `--text-muted` |
| Primary Accent (Indigo) | `#a5b4fc` | `--accent-indigo` |
| Live Accent (Cyan) | `#67e8f9` | `--accent-cyan` |
| Healthy Accent (Emerald) | `#6ee7b7` | `--accent-emerald` |
| AI Accent (Violet) | `#ddd6fe` | `--accent-violet` |
| Caution Accent (Amber) | `#fde68a` | `--accent-amber` |
| Alert Accent (Rose) | `#fecdd3` | `--accent-rose` |

### Light Mode (`[data-theme="light"]`, WCAG AA >= 4.5:1)
| Role | Value | CSS Variable |
|------|-------|--------------|
| Canvas Background | `#f3f6ff` | `--bg-canvas` |
| Frosted Surface | `rgba(255, 255, 255, 0.96)` | `--bg-surface` |
| Elevated Surface | `#eef2ff` | `--bg-elevated` |
| Subtle Border | `rgba(15, 23, 42, 0.16)` | `--border-subtle` |
| Primary Text | `#0f172a` | `--text-primary` |
| Secondary Text | `#1e293b` | `--text-secondary` |
| Muted Text | `#475569` | `--text-muted` |
| Contrast Accents | `#3730a3`, `#0e7490`, `#047857`, `#5b21b6`, `#92400e`, `#9f1239` | `--accent-*` |

---

## 3. Typography (`next/font/google`)

- **Display / Body Font:** `Plus Jakarta Sans` (`--font-sans`)
- **Numeric / Code / Room ID Font:** `JetBrains Mono` (`--font-mono`, `.font-mono-code`)
- **Rule:** Use `tabular-nums` on all live counters (Class Strength, countdown ring seconds, percentages, difficulty scores) to avoid layout jitter during real-time SSE ticks.

---

## 4. Bento Grid, Glassmorphism & Surface Specs

```css
/* Primary Bento Glass Surface */
.glass-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow:
    inset 0 1px 0 0 rgba(255, 255, 255, 0.08),
    0 14px 36px -14px rgba(2, 6, 23, 0.55);
}

/* Interactive Bento Hover Lift (GPU-only, zero layout shift) */
.bento-interactive {
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
              border-color 220ms ease,
              box-shadow 220ms ease;
}
.bento-interactive:hover {
  transform: translateY(-2px);
  border-color: var(--border-glow);
}
```

- **Bento Card Hierarchy:**
  1. **Spotlight Hero / Command Card:** Subtle gradient top-edge highlight + radial ambient glow (`pointer-events-none`).
  2. **Telemetry Tile:** Compact padding (`p-4` / `p-5`), uppercase micro-label + `tabular-nums` metric + status pill.
  3. **Action Tile (Student Mobile):** Minimum `44x44px` hit target (target `>= 72px` height), crisp `lucide-react` vector icon, distinct hue + icon + label (never color-only).

---

## 5. Motion & Micro-Interactions (`prefers-reduced-motion`)

- **GPU-Only Properties:** Animate only `transform` and `opacity` (plus `box-shadow` / `border-color` transitions `150–300ms`), never animating layout geometry (`width`, `height`, `top`, `left`).
- **Reduced Motion Compliance:** Every custom keyframe animation (`bento-shimmer`, `pulse-ring`, ambient beacon) MUST be disabled inside `@media (prefers-reduced-motion: reduce)`.

---

## 6. Pre-Delivery Checklist (Strict Gate)

- [ ] **Zero Emojis as UI Icons:** All icons use `lucide-react` or semantic inline SVG (`aria-hidden="true"`).
- [ ] **Clickable Feedback:** Every interactive button, card, and link has `cursor-pointer` and crisp hover/active states.
- [ ] **WCAG AA Contrast:** Both `[data-theme="dark"]` and `[data-theme="light"]` maintain `>= 4.5:1` text contrast.
- [ ] **Keyboard & Focus:** Visible `:focus-visible` outlines (`>= 2px`), focus-trapped dialogs (`role="dialog"`, `aria-modal="true"`, `Escape` closes).
- [ ] **Responsive Integrity:** Verified at `375px` mobile and `1440px` desktop with zero horizontal scroll (`scrollWidth <= innerWidth`).
- [ ] **Zero Business Logic Changes:** Routes, API calls, Zod validators, privacy shield math, 7s Undo Ring timing, and SSE handlers remain 100% intact.
