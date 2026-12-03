---
name: figma-screen
description: How to build or restyle a screen or UI component of this app from the Figma file "Komerza New" — where each screen and component lives in Figma, which Figma MCP calls to make and in what order, how Figma variables map to theme tokens and Figma components to code components, how to bring icons and assets in, what to ignore from Figma, and how to verify the result on the emulator. Use before implementing any screen, tab, sheet, card or component from a Figma design, or when the user shares a figma.com link for this app.
---

# Building screens from Figma

The design source is the Figma file **"Komerza New"**, file key `MlDYIN257yfSO4m4HTqlrz`. The design system is already implemented (see "Design system" in `AGENTS.md`): your job is to **compose existing components and tokens**, and only add a component when Figma has one that the code doesn't.

Screens are built one at a time, **with their functionality** (queries, forms, navigation), not as static mockups. Load the other skills the screen needs: `forms` for any form, `valibot` for schemas.

## 1. Where things are in Figma

Pages (pass the id as `nodeId`; `get_metadata` without `nodeId` lists them all):

| Page | Node id | Contents |
| --- | --- | --- |
| App 📱 → Login - Home - alertas - Perfil | `445:49873` | Login, Home variants, alerts, profile. Also the **App-components** section `4828:68644` (app-only components) |
| App 📱 → Ventas | `449:25556` | Loans tab ("Ventas" in Figma, see glossary below) |
| App 📱 → Recaudos | `576:54370` | Collections tab |
| App 📱 → Operaciones | `698:8368` | Operations tab |
| App 📱 → Más | `1779:19024` | More tab |
| COMPONENTS → Colors / Typography / Spacing | `22:4`, `22:5`, `22:8` | Foundations (already in `src/shared/theme/`) |
| COMPONENTS → Icons y logo | `22:6` | Icon library (frame `77:2627`), logos (`4103:1437`), empty-state illustrations |
| COMPONENTS → Buttons / Inputs / Modal / Status | `22:34`, `100:1007`, `22:37`, `22:46` | Already implemented, see the component map |
| COMPONENTS → Accordion, Checkbox, Radio, Switch, Stepper, Tooltip, Tabs, Data viz | `22:53`, `22:24`, `22:52`, `22:30`, `22:45`, `22:44`, `22:56`, `127:1362` | Radio and Tabs implemented (see the component map); the rest not yet |

Pages under **Web 🖥️** are the web app: never implement those for mobile. Inside a component set, use the **`Device=app`** or **`app-*`** variants when they exist (`modal / Device=app`, `app-input`), not the web ones.

## 2. MCP workflow (in this order)

1. **`create_session`** with the file key and a one-line task description. Pass its `sessionId` on every later call.
2. **`get_metadata`** on the page to find the screen frames (`frame name="home"`, 390×844) and the component instances they use. Page dumps can be huge: when the result is saved to a file, grep it with `jq -r '.[0].text' file | grep -E '^\s{0,6}<(frame|symbol|instance)'` instead of reading it whole.
3. **`get_screenshot`** of the whole screen frame: that's the visual target. Look at every variant of the screen (empty, loading, error, filled) — Figma often has several frames with the same name.
4. **Load the design-to-code guidance first** (`get_figma_skill` → `skill://figma/figma-design-to-code/SKILL.md`), then **`get_design_context`** on each *section* or *component instance* of the screen (not the whole 390×844 frame: too big and too generic). Pass `skillNames: "resource:figma-design-to-code"`, `clientFrameworks: "react-native,expo"`, `clientLanguages: "typescript"`.
5. **`get_variable_defs`** on a node when you need to know which token a color/size is (it fails on a whole page or with nothing selected; use a frame or section id).

The code `get_design_context` returns is **React + Tailwind reference only**. Never paste it: read the spacing, sizes, colors and variable names out of it (`var(--spacing\/medium-16,16px)` → `theme.spacing.md`) and write project code with the components and tokens below. Asset URLs in it are temporary: never reference them from code.

## 3. Figma → code mapping

### Tokens

Figma variables are in the class names as `var(--group\/name, fallback)`. Map by **name**, not by hex value:

| Figma variable | Code |
| --- | --- |
| `Text/*` (default, headings, muted, disabled, inverse, success, error, info) | `color` prop of `Text` (`color="muted"`) or `theme.colors.text.*` |
| `Surface/*` (white, default (50), subtle (100), strong (200), inverse-contrast, blue) | `theme.colors.surface.*` (`inverse-contrast` → `surface.inverse`) |
| `Border/*` | `theme.colors.border.*` (`border/focus` 3px ring → `border.focus` + `sizes.border.focus`) |
| `Icon/*` | `color` prop of `Icon` (`color="active"`) |
| `States/*` (active, default press, brand-press, blue-press, …-subtle) | `theme.colors.state.*` |
| `Brand/*` | `theme.colors.brand.*` (only for brand art: logos, tab bar, splash) |
| `Spacing/xsmall-4, small-8, small-12, medium-16, regular-24, large-32, xlarge-48, 4xl-80` | `theme.spacing.xs, sm, sm2, md, lg, xl, xxl, xxxxl` |
| Radius `xs-4, sm-8, md-16, lg-24, full` | `theme.radius.*` |
| `Shadow/elevation-1`, `elevation-4`, `glass/thin` | `theme.shadows.elevation1`, `elevation4`, `glass` |
| Text styles `h2`, `h3`, `Label`, `Body large/medium/small/xsmall` + `/regular, semibold, bold, light` | `<Text variant="h2" weight="bold">` (`Label` → `label`, `Body medium` → `bodyMedium`, …) |

A Figma value with **no variable** (raw hex or px): use the closest existing token if it's clearly the same role; if it's a real new value used in more than one place, add it to `palette.ts` → `colors.ts` (or `sizes.ts`) with a Figma-style name. One-off layout numbers become a named module-level constant in the screen file. Never inline a hex or a `fontSize`.

### Components

| Figma component | Code |
| --- | --- |
| `button` (primary / secondary / thertiary) | `Button` `variant="primary" \| "secondary" \| "tertiary"` |
| `icon-button` (white, gray, outline, light green, blue, yellow × small/medium/large) | `IconButton` `variant="white" \| "gray" \| "outline" \| "primary" \| "tertiary" \| "warning"`, `size="sm" \| "md" \| "lg"` |
| `app-input` text / textarea | `Input` (`multiline` for textarea), `PasswordInput`; in forms `FormInput` |
| `app-input` select | `Select` / `FormSelect` |
| `app-input` with calendar | `DatePicker` / `FormDatePicker` |
| `app-overlay` (bottom sheet with title + close) | `Sheet` |
| `modal / Device=app` | `Dialog`, or `await confirm({ title, description })` |
| `status-tag` | `Tag` `tone="success" \| "neutral" \| "warning" \| "info" \| "error"` |
| count bubble on a card | `CountBadge` |
| `avatar` | `Avatar` |
| containers with white bg + elevation-1 | `Card` (`onPress` makes it pressable) |
| `app-menu` (tab bar) | `AppTabBar` (already wired in `(tabs)/_layout.tsx`) |
| `app/main-page-header` | `MainPageHeader title` inside `Screen`: module name + notifications/profile buttons (`HeaderActions`, also used by Home next to the logo) |
| `app/secondary-page-header` | `AppHeader` (automatic for screens pushed on the `(app)` Stack; set `title` / `headerRight` in the Stack options) |
| logos | `Logo` `variant="horizontal" \| "vertical" \| "isotype"` |
| `movement-card` | `MovementCard` (direction tile, type, amount, date or status `tag`, view icon; with `details` + `expanded` it's the expandable row of a loan's history) |
| `sell-card` | `SellCard` (customer header + `DataRow`s + actions row; buttons there use `flex`); its header alone is `SellCardHeader` (loan detail's client card, forms) |
| icon rows of cards and details (16px icon tile, label, value) | `DataRow` (`strong` for the total line; `leading` for an `IconState`) |
| `progress-bar` | `ProgressBar` |
| `app-add-input` (number with − / + buttons) | `StepperInput` / `FormStepperInput` |
| semaphore `icon-state` (generic, ahead, aproaching, past due) | `IconState size="sm"` with `tone="neutral" \| "info" \| "success" \| "warning" \| "error"` (see `SEMAPHORE_LOOK` in `src/features/sales/sale-look.ts`) |
| filter chips (no Figma component) | `Chip` |
| `selection-button` / `button-group` (exclusive choices in a row) | `SelectionButtons` |
| `icon-state` | `IconState` `tone="success" \| "error" \| "neutral"` |
| `app-shortcut` | `Shortcut` (icon over label; lay out in a row; `badge` for the count bubble) |
| `movement` (compact activity line, Home) | `MovementRow` (icon, title, subtitle, amount tinted by `tone`, date) |
| `Card menu` | `CardMenu` (outlined row: icon, label, chevron; sits in `<Link asChild>`) |
| `Grafica` (cash-close card with donut) | `CashSummaryCard` in `src/features/cash/` (bound to the cash summary) |
| `tabs` (underlined, scrollable) | `Tabs` |
| `data-text` | `DataText` (label over value, or custom children) |
| `app-stepper` / `app-stepepr` (bottom action bar) | `ActionBar` `tone="inverse" \| "light"`, with `ActionBarSummary`, `ActionBarSteps` ("Paso 1 de 2" + step bars) and `ActionBarLink` |
| `alert-toast` / `notificacion` | `showToast(message)` (host mounted in `(app)/_layout.tsx`) |
| Radio / `radio text` | `Radio` |
| empty states | `EmptyState` (icon, title, message, optional action) |
| `photos` + "Adjuntar foto" (+ `float-menu` Fototeca/Cámara) | `PhotoInput` / `FormPhotoInput` (the menu is a `Sheet`); read-only thumbnails: `PhotoStrip` (tap → full-screen `PhotoViewer`) |

**Not implemented yet** (build them when a screen first needs one, as a shared component in `src/components/ui/` following the Figma component of the same name, then add it to this table and to the barrel `src/components/ui/index.ts`): `app-overview-data`, `option-card`, `float-menu` (anchored menu; `@expo/ui` has no universal one yet, a `Sheet` stands in), `colors` (segmented bar), Accordion, Checkbox, Switch, Tooltip.

A component is **shared** (`src/components/ui/`) when Figma defines it as a component or it appears on more than one screen; otherwise it stays in the feature folder (`src/features/<feature>/`). Variants become props named after the Figma properties (`Style=` → `variant`, `Size=` → `size`, `State=` is internal state, not a prop).

### Icons and images

- Figma icons are Material Symbols from the "Icons y logo" page. `<Icon name="…">` only knows the SVGs in `assets/icons/` (typed). If the icon you need isn't there: `get_design_context` on the icon library frame `77:2627` (or on the instance), download that icon's SVG with `curl -L` into `assets/icons/<material_name>.svg` (Figma layer name = Material name), and run `pnpm icons`. Never use a different icon set, and never redraw an icon.
- Icon sizes come from Figma (16 / 20 / 24 / 32 → `size="xs" | "sm" | "md" | "lg"`).
- Illustrations and photos: download from `download_assets` / the design-context URLs into `assets/images/`, render with `expo-image`. Logos always go through `Logo`.

## 4. What to ignore from Figma

- **Font family:** Figma uses Plus Jakarta Sans; the app uses the system font on purpose. Take size, line height and weight only.
- **Line height "100" / "normal"** on headings: the theme's `h2`/`h3` line heights already handle it.
- **Absolute positions and fixed widths** (`w-[390px]`, `absolute left-…`): translate to flex layout. Screens are full width with `Screen` padding (16).
- **Status bar, home indicator, keyboard** drawn in frames: they're the system's.
- **Translucent header backgrounds** (`rgba(238,240,238,0.65)`): headers use the opaque `surface.default`.
- **Copy:** Figma text is placeholder Spanish and sometimes contradicts the product glossary. Every user-visible string goes through `@/shared/i18n` in `es`, `en` and `pt-BR`, following `docs/i18n/GLOSSARY.md`: Figma's "Ventas" is **Créditos / Loans**, "ruta" is **Unidad**, etc. Run `pnpm i18n:check`.
- **Hover states**: no hover on mobile. `State=press` → the `pressed` style of `Pressable`.

## 5. Building the screen

1. Route file in `src/app/(paired)/(app)/…` stays thin: it composes feature components and calls the feature's hooks (see "Data layer" in `AGENTS.md`; screens never touch repositories or the DB).
2. Start from `Screen` (tab roots, with `MainPageHeader` or the Home logo row) or a plain `ScrollView`/`LegendList` with `surface.default` background (pushed screens, which already get `AppHeader`). Lists use `LegendList`, never `.map()` in a `ScrollView`.
3. Build every state Figma shows **and** the ones it doesn't: loading (`ActivityIndicator` with `theme.colors.icon.muted`), empty, error, offline.
4. Interactions: to open a screen, wrap the card or button in `<Link href asChild>` (never `router.push`; see "Opening screens" in `AGENTS.md`). Otherwise `Card onPress` / `Pressable` with a pressed style, haptics (`expo-haptics`, see "Haptics" in `AGENTS.md`), `confirm()` for destructive decisions, `Sheet` for pickers and option lists.
5. Accessibility: `role`, `accessibilityLabel` on icon-only controls (`IconButton` requires it), `accessibilityState` for selected/disabled.

## 6. Verify

1. `pnpm exec tsc --noEmit`, `pnpm expo lint`, `pnpm test`, `pnpm i18n:check`.
2. No hardcoded styles: `grep -rnE '#[0-9a-fA-F]{3,8}\b|fontSize|fontWeight' src | grep -v src/shared/theme` must only show `text.tsx` / `field.ts`.
3. **On the emulator.** Screens under `(paired)` are only reachable after pairing, unlocking and opening the cash against the dev API. Start Metro **without** `CI=1` (CI mode doesn't watch files):
   ```bash
   pnpm start --clear
   ```
   Then open the screen, take `adb exec-out screencap -p > shot.png`, and compare it side by side with the `get_screenshot` of the Figma frame: spacing, sizes, colors, icon choice, text styles, every state. Fix differences that come from your code; list differences that come from intended deviations (font, glossary copy).
4. For animations, record with `adb shell screenrecord` and check frames. Never trigger React state from Reanimated animation-end callbacks (they don't reliably reach React here): decide on the UI thread with `useAnimatedReaction`, or use a JS timer.
5. When a new shared component was added, update the component tables here and in `AGENTS.md` ("Design system").
