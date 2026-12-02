# Main Street — Design System Documentation

A production-ready, visually ambitious design system for **Main Street**, a
community-owned local commerce hub that replaces delivery-app "platform tax"
(25–35%) with zero-commission same-day pickup.

Built entirely with semantic HTML5 + CSS. No CSS-in-JS, no inline styles
(except dynamically added by JS for theme tokens), no frameworks.

---

## File structure

```
main-street/
├── index.html                      # Landing page (Main Street hub)
├── pages/
│   ├── dashboard.html              # Merchant dashboard
│   ├── shop-detail.html            # Individual shop storefront
│   ├── product-detail.html         # Product page w/ flip card
│   ├── checkout.html               # Multi-step checkout
│   ├── data-table.html             # Sortable orders table
│   ├── empty-states.html           # Empty & loading states showcase
│   ├── onboarding.html             # Multi-step onboarding
│   ├── profile.html                # User profile + activity feed
│   ├── settings.html               # Settings (themes, notifications)
│   ├── help-center.html            # FAQ accordions
│   ├── 404.html                    # Error page
│   └── 500.html                    # Server error page
├── css/
│   ├── main.css                    # Entry: layers all sheets (critical + non-critical)
│   ├── reset.css                   # Low-specificity reset
│   ├── variables.css               # Design tokens (light mode defaults)
│   ├── typography.css              # Type scale, display/body/mono
│   ├── layout.css                  # Grid, containers, header, drawer, mega-menu, breadcrumbs, pagination
│   ├── animations.css              # Keyframes + motion utilities (respects prefers-reduced-motion)
│   ├── utilities.css               # Single-purpose utilities
│   ├── components/
│   │   ├── buttons.css             # btn (primary, secondary, ghost, danger, icon, loading, split)
│   │   ├── forms.css               # form-field, inputs, selects, toggles, file, range, date
│   │   ├── cards.css               # product/shop/stat/feature cards w/ photography treatment
│   │   ├── nav.css                 # bottom nav, stepper, dropdowns, drawer nav
│   │   ├── modals.css              # modal, drawer-panel, popover, tooltip
│   │   ├── feedback.css            # toasts, alerts, banners, empty/error/loading states, progress
│   │   └── data.css                # tables, timeline, chart containers, activity feed, stat row
│   ├── themes/
│   │   ├── dark.css
│   │   ├── high-contrast.css
│   │   ├── brand-warm-bakery.css
│   │   ├── brand-village-pharmacy.css
│   │   ├── brand-rustic-hardware.css
│   │   ├── brand-fresh-market.css
│   │   └── brand-civic-blue.css
│   └── ...
├── js/
│   ├── theme-toggle.js             # Theme switching + persistence
│   ├── main.js                     # Drawer, accordions, reveal-on-scroll, toasts
│   └── forms.js                    # Qty stepper, add-to-cart, onboarding stepper, checkout validation
└── DESIGN_SYSTEM.md
```

---

## 1. Design token system

All tokens live in `css/variables.css` as CSS custom properties on `:root`.
Themes override them via `[data-theme="..."]` on `<html>`.

### Colors

| Token group | Example variables |
|-------------|-------------------|
| Neutral | `--color-neutral-50` … `--color-neutral-950` |
| Primary | `--color-primary-50` … `--color-primary-950` |
| Secondary | `--color-secondary-50` … `--color-secondary-950` |
| Semantic | `--color-success-500/600/700`, `--color-warning-…`, `--color-error-…`, `--color-info-…` |
| Surface | `--color-surface-body`, `--color-surface-card`, `--color-surface-input`, `--color-surface-overlay` |
| Inverse | `--color-inverse-text`, `--color-inverse-surface`, `--color-inverse-border` |
| Aliases | `--color-text-primary`, `--color-border`, `--color-bg-card`, `--color-focus-ring`, … |

### Typography

- `--font-family-body` — "Clark" (humanist sans, warm)
- `--font-family-display` — "Playfair Display" (editorial serif for headlines)
- `--font-family-mono` — "IBM Plex Mono"
- Weights: 400 / 500 / 600 / 700 / 800
- Scale: `--font-size-2xs` (10px) through `--font-size-8xl` (96px), fluid via `clamp()` in typography.css
- Line heights: tight / snug / normal / relaxed / loose

### Spacing grid (4px base)

`--space-0` … `--space-32` (0 to 128px), plus `--space-px`.

### Border radius

`--radius-none`, `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `full`.

### Shadow elevations

`--shadow-xs` … `--shadow-3xl`, plus `--shadow-inner`, `--shadow-focus`, `--shadow-glow`.

### Motion

Easings: `--ease-standard`, `--ease-in`, `--ease-out`, `--ease-spring`, `--ease-bounce`, `--ease-expo`, `--ease-soft`.
Durations: `--duration-instant` … `--duration-slowest`.

### Breakpoints (mobile-first)

`--breakpoint-xs` 320px … `--breakpoint-5xl` 2560px. Media queries use `--mq-sm` … `--mq-5xl`.

### Z-index layers

`--z-base` (0) … `--z-toast` (800): base, above, dropdown, sticky, fixed, overlay, modal, popover, tooltip, toast.

---

## 2. Themes

Applied by setting `data-theme` on `<html>`:

| Theme | Use |
|-------|-----|
| `light` | Default (base in variables.css) |
| `dark` | Full dark-mode inversion |
| `high-contrast` | Black/white, 4px focus, solid borders |
| `brand-warm-bakery` | Butter gold / cinnamon |
| `brand-village-pharmacy` | Sage green / apothecary lavender |
| `brand-rustic-hardware` | Charcoal / copper |
| `brand-fresh-market` | Crisp green / citrus |
| `brand-civic-blue` | Deep blue / municipal gold |

Each brand theme overrides primary/secondary/surface and adds brand-specific
flourishes (logo-mark color, button gradients, feature-icon backgrounds).

### Adding a new theme

1. Create `css/themes/brand-yourname.css` following `brand-warm-bakery.css`.
2. Override the tokens you want to change (primary, secondary, surface, focus).
3. Add optional brand flourishes scoped to `[data-theme="brand-yourname"]`.
4. Import it in `css/main.css` and preload it in each HTML page.
5. Add a `<button data-theme="brand-yourname">` to your settings/theme UI;
   `js/theme-toggle.js` auto-handles any `[data-theme]` button.

### Switching themes (JS)

`js/theme-toggle.js` toggles through all themes on click, persists to
`localStorage` under `mainstreet-theme`, respects `prefers-color-scheme`, and
updates `aria-pressed` on buttons.

---

## 3. Layout & responsive architecture

- **Containers**: `.container`, `.container-sm|md|lg|xl|full`
- **Grid**: `.grid`, `.grid-cols-1|2|3|4|5|6|12` with responsive
  `.grid-cols-md-*`, `.grid-cols-lg-*`, `.grid-cols-xl-*`
- **Auto-fit product grid**: `.grid-auto-products` (responsive columns from 320px to 4K)
- **Flex**: `.flex`, `.flex-col`, `.items-*`, `.justify-*`, `.gap-*`
- **Spacing**: `.m-*`, `.p-*`, `.mt-*`, `.mb-*`, `.px-*`, `.py-*`
- **Sizing**: `.w-full`, `.w-1/2`, `.max-w-xs`…`max-w-6xl`, `.aspect-square|4-3|16-9|3-2`
- **Header**: `.site-header` (sticky), `.header-inner`, `.logo`, `.header-nav`, `.header-actions`, `.icon-button`, `.cart-badge`, `.mobile-menu-toggle`
- **Off-canvas drawer**: `.drawer-overlay`, `.drawer`, `.drawer-header`, `.drawer-nav`, `.drawer-close`, `.drawer-actions`
- **Sidebar**: `.sidebar`, `.sidebar-section`, `.sidebar-title`, `.sidebar-nav a`
- **Mega-menu**: `.mega-menu`, `.mega-menu-panel`, `.mega-menu-grid`, `.mega-menu-group`
- **Breadcrumbs**: `.breadcrumbs`, `.breadcrumbs-separator`, `.breadcrumbs-current`
- **Pagination**: `.pagination`, `.pagination a|button`, `.pagination-ellipsis`
- **Sections**: `.section`, `.section-sm|lg|xl`, `.section-header`, `.eyebrow`
- **Skip link**: `.skip-link` (keyboard-first, top of every page)

---

## 4. Component library (BEM naming)

Every component is fully styled in CSS with hover/focus/active/disabled
states. `focus-visible` is used throughout for WCAG 2.1 AA keyboard
navigation.

### Buttons — `css/components/buttons.css`

| Class | Description |
|-------|-------------|
| `.btn` | Base |
| `.btn--primary` | Primary action |
| `.btn--secondary` | Secondary |
| `.btn--ghost` | Outline |
| `.btn--danger` | Destructive |
| `.btn--icon` | Circular icon-only |
| `.btn--loading` | Spinner state |
| `.btn--sm / --lg / --xl` | Sizes |
| `.btn--block` | Full width |
| `.btn--ripple` | Ripple micro-interaction |
| `.btn-group` + `.btn-split-toggle` | Split button |
| `.btn__icon`, `.btn__spinner`, `.btn__ripple` | Parts |

Usage:
```html
<button class="btn btn--primary btn--lg">Add to order</button>
<button class="btn btn--icon" aria-label="Favorite">
  <svg class="btn__icon">…</svg>
</button>
```

### Forms — `css/components/forms.css`

| Class | Description |
|-------|-------------|
| `.form-field` | Wrapper (label + control + hint + error) |
| `.form-label` | Label (`.form-label--required`) |
| `.form-hint` | Helper text |
| `.form-error` | Inline validation (`.form-field--invalid` shows it) |
| `.form-control` | Base input/select/textarea |
| `.form-select`, `.form-textarea`, `.form-file` | Type-specific |
| `.form-checkbox`, `.form-radio` | Checkbox/radio with custom markers |
| `.form-toggle` | Switch toggle |
| `.form-range` | Range slider |
| `.form-date` | Date picker (native enhanced) |
| `.form-input-group` | Prepend/append addons |
| `.validation-message--error|--success` | Field-level validation |

### Cards — `css/components/cards.css`

| Class | Description |
|-------|-------------|
| `.card` | Base (border, shadow, hover lift) |
| `.card--product` | Commerce product card |
| `.card--shop` | Shop storefront card |
| `.card--stat` | Stat card |
| `.card--feature` | Feature card |
| `.card--flat` | Borderless |
| `.card--interactive` | Hover lift cursor |
| `.card--elevated` | Extra shadow |
| Parts: `.card__body`, `.card__media`, `.card__title`, `.card__subtitle`, `.card__price`, `.card__tags`, `.card__tag`, `.card__actions`, `.card__media-overlay`, `.card__quick-add` |

Photography treatment: `.card__media` uses `object-fit: cover`, hover scales
the image 1.05×, and a gradient overlay fades in on hover.

### Navigation — `css/components/nav.css`

| Class | Description |
|-------|-------------|
| `.bottom-nav` | Mobile bottom tab bar |
| `.stepper`, `.stepper--horizontal` | Multi-step progress |
| `.step`, `.step__marker`, `.step__title`, `.step__desc` | Step parts |
| `.step__connector`, `.step__connector--done` | Connector line |
| `.nav__dropdown`, `.nav__dropdown-trigger`, `.nav__dropdown-menu` | Dropdown |
| `.nav-list`, `.nav-list__item`, `.nav-list__link` | Drawer/sidebar list |

### Modals & overlays — `css/components/modals.css`

| Class | Description |
|-------|-------------|
| `.modal__overlay`, `.modal__container` | Dialog |
| `.modal__header`, `.modal__title`, `.modal__body`, `.modal__footer`, `.modal__close` | Parts |
| `.modal--sm|lg|xl|full` | Sizes |
| `.drawer-panel`, `.drawer-panel--left` | Off-canvas panel |
| `.popover`, `.popover__item`, `.popover__arrow` | Popover |
| `.tooltip`, `.tooltip__content`, `.tooltip__arrow` | Tooltip |

### Feedback — `css/components/feedback.css`

| Class | Description |
|-------|-------------|
| `.toast-container`, `.toast`, `.toast--success|error|warning|info` | Toasts |
| `.alert`, `.alert--info|success|warning|error` | Inline alerts |
| `.banner`, `.banner--info|success|warning|error|promo` | Full-width banners |
| `.empty-state`, `.empty-state--illustration` | Empty states |
| `.error-state` | Error pages |
| `.loading-state`, `.loading-page` | Loading states / skeletons |
| `.progress`, `.progress__bar`, `.progress--indeterminate|success|warning|error` | Progress bars |
| `.activity-item` | Feed row |

### Data — `css/components/data.css`

| Class | Description |
|-------|-------------|
| `.table-wrap`, `.table` | Table (sticky header, hover rows) |
| `.table th.sortable`, `--asc|--desc` | Sortable columns |
| `.table-badge`, `--pending|paid|failed|shipped|delivered` | Status badges |
| `.table-actions` | Row action buttons |
| `.timeline`, `.timeline-item`, `.timeline__marker`, `.timeline__date` | Timeline |
| `.chart-container`, `--tall|--wide` | Chart wrapper |
| `.chart-legend`, `.chart-legend__item`, `.chart-legend__swatch` | Legend |
| `.activity-feed`, `.activity-item` | Activity feed |
| `.stat-row`, `.stat`, `.stat__label`, `.stat__value`, `.stat__delta` | Stat row |

---

## 5. Interactivity & motion — `css/components/animations.css`

Keyframes: `fadeIn`, `fadeInDown`, `fadeInUp`, `slideUp`, `scaleIn`, `popIn`,
`pulse`, `shimmer`, `spin`, `bounce`, `flip-in-x/y`, `reveal`, `toast-slide-in`,
`accordion-down/up`, `ripple`, `skeleton-pulse`, `marquee`, `float`.

Animation classes: `.animate-fade-in`, `.animate-slide-up`, `.animate-scale-in`,
`.animate-pulse`, `.animate-spin`, `.animate-bounce`, `.animate-float`,
`.animate-shimmer`, `.animate-marquee`.

Reveal-on-scroll: `.reveal` + `.revealed` (added by IntersectionObserver in
`js/main.js`); `.reveal-stagger` for staggered lists with delay classes
`.reveal-delay-1`…`.reveal-delay-4`.

Micro-interactions: `.btn--ripple` ripple circles, `.toggle-thumb` spring
transition, `.accordion-content` height expansion, `.card-flip-inner` 3D flip.

`prefers-reduced-motion` disables all animations and transitions globally.

---

## 6. WCAG 2.1 AA

- Semantic HTML5 (`<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`, `<article>`, `<aside>`, `<figure>`)
- Skip link (`.skip-link`) on every page
- `focus-visible` outlines on all interactive elements
- 44px minimum touch targets (`.btn`, `.icon-button`, `.bottom-nav__item`)
- ARIA attributes: `aria-expanded`, `aria-controls`, `aria-label`, `aria-live="polite"` on toasts, `role="alert"`
- Keyboard navigation: drawer opens/closes with Escape; all controls reachable via Tab
- Screen-reader text: `.visually-hidden` / `.sr-only`
- High-contrast theme with 4px focus indicators and solid borders
- Color never used as the only means of conveying information
- Contrast ratios meet AA (and AAA in high-contrast theme)

---

## 7. Performance

- `css/main.css` loads critical sheets first (reset, variables, typography, layout, utilities); non-critical components load via `@import` in cascade order.
- Theme sheets are preloaded but applied via `data-theme` swap — no duplicate CSS.
- Low specificity throughout; BEM keeps selectors shallow; minimal `!important`.
- Dead selectors avoided; every class is consumed by at least one page.
- `loading="lazy"` on below-the-fold images; `loading="eager"` on hero images.
- System font stack with fallback to Google Fonts (Clark, Playfair Display, IBM Plex Mono) preloaded.

---

## 8. Extending the system

### Add a component variant
```css
/* In the relevant components/*.css */
.btn--newvariant {
  background: var(--color-secondary-600);
  color: #fff;
}
.btn--newvariant:hover { background: var(--color-secondary-700); }
```

### Add a theme
See "Adding a new theme" above. Then wire a `<button data-theme="brand-x">` —
`theme-toggle.js` handles activation, persistence, and `aria-pressed`.

### Add a page
1. Copy an existing page shell (head preloads + footer + scripts).
2. Link `../css/main.css` and theme sheets.
3. Use layout + component classes; add `reveal` classes for scroll animation.
4. Include `../js/theme-toggle.js`, `../js/main.js`, and `../js/forms.js` as needed.

---

## 9. Browser support

Modern evergreen browsers (Chrome, Edge, Safari, Firefox). Graceful fallbacks:
- CSS custom properties fall back to hardcoded values in `var()` fallbacks.
- `clamp()` type scale falls back to the base value.
- `backdrop-filter` falls back to solid background.
- `prefers-reduced-motion` respected everywhere.
