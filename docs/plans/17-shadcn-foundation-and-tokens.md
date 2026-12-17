# 17 · shadcn/ui foundation, Direction A tokens and self-hosted Geist

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** Treasury is initialized with `shadcn/ui` (Radix primitives, `lucide-react` icons, `sonner` toasts, `vaul` bottom drawers), self-hosted **Geist** variable font files for offline PWA precaching, and the approved **Direction A · Linear Compact** semantic OKLCH token set in `src/styles.css`. All skeuomorphic 3D button/slot/readout shadows and convex gradients are flattened immediately so existing screens stay usable and readable during steps 18–22 without broken imports.

**Prerequisites:** [01](01-design-direction.md)–[16](16-deploy-docker-tunnel.md), and the approved v2 design system in [DESIGN.md](../design/DESIGN.md) ([v2/direction-approved.md](../design/v2/direction-approved.md)).

**Ends when:** `components.json` and the core compact `src/components/ui/*` components exist, Geist renders with `tabular-nums`, `THEME_COLOR` matches the v2 canvas tokens, `toast.show(...)` renders flat `sonner` toasts with Undo support, and `npm test` and `npm run typecheck` pass.

## Starting point

- `package.json` uses `@tailwindcss/vite` `^4.1.18`, `tailwindcss` `^4.1.18`, `react` `^19.2.0`, and `"imports": { "#/*": "./src/*" }`. No `shadcn/ui`, Radix, `lucide-react`, `sonner`, `vaul`, `clsx`, `tailwind-merge`, or `class-variance-authority` packages are installed yet.
- `tsconfig.json` maps both `"#/*": ["./src/*"]` and `"@/*": ["./src/*"]`, while repo convention ([00-README.md](00-README.md#conventions-for-every-step)) uses `#/` everywhere.
- `src/styles.css` defines Hanken Grotesk `@font-face` rules, v1 `--color-*` tokens, and skeuomorphic `@utility` classes (`plate`, `slot`, `readout`, `key`, `commit`, `ink`, `ink-danger`, `floating`, `unavailable`, `pad-key`, `pad-key-fn`, `option-on`, `slide-thumb`).
- `src/lib/settings/theme.ts` exports `THEME_COLOR = { light: '#e8e6e2', dark: '#252220' }` and sets `<html data-theme="light|dark">`.
- `src/features/feedback/toast-store.ts` and `src/features/feedback/Toaster.tsx` expose `toast.show({ message, action, durationMs })` and `<Toaster raised />`, which `EditEntryScreen`, `SyncProvider`, `BackupSection`, `TagsScreen`, and `src/test/render-app.tsx` rely on.
- `src/features/shell/use-is-tablet.ts` exports `TABLET_QUERY = '(min-width: 768px)'` and `useIsTablet()`.
- `scripts/build-sw.mjs` precaches `**/*.{js,css,html,svg,png,ico,webmanifest,woff2}` from `.output/public`.

Files to create or modify:

| Path | Change |
|---|---|
| `package.json`, `package-lock.json` | **modify**: add `lucide-react`, `sonner`, `vaul`, `clsx`, `tailwind-merge`, `class-variance-authority`, `@fontsource-variable/geist` (devDependency for copying `woff2` assets, or copy once), and the Radix packages added by `npx shadcn@latest add` |
| `components.json` | **new**: `shadcn/ui` Tailwind v4 configuration pointed at `src/styles.css` and `#/` aliases |
| `src/lib/utils.ts` | **new**: `cn(...inputs: ClassValue[])` (`twMerge(clsx(inputs))`) |
| `public/fonts/geist-latin-wght-normal.woff2`, `public/fonts/geist-latin-ext-wght-normal.woff2`, `public/fonts/OFL.txt` | **new** / **modify**: self-hosted variable Geist subsets and updated OFL notice |
| `src/styles.css` | **modify**: Geist `@font-face`, Direction A OKLCH `--background`/`--card`/`--primary`/`--income`/`--expense` tokens, `@theme inline` semantic mappings, and temporary flat compatibility aliases for `--color-*` and legacy utilities until step 22 removes them |
| `src/lib/settings/theme.ts`, `src/lib/settings/theme.test.ts`, `public/manifest.webmanifest` | **modify**: update `THEME_COLOR` to `{ light: '#efede9', dark: '#131210' }` matching v2 `--background` |
| `src/components/ui/{button,badge,card,dialog,drawer,dropdown-menu,field,input,input-group,label,popover,select,separator,skeleton,sonner,table,toggle,toggle-group,tooltip}.tsx` | **new**: added via `npx shadcn@latest add` and tuned to compact density (`h-8` desktop controls, `rounded-md` `6px` controls, `rounded-lg` `8px` cards/dialogs, `1px` borders, zero 3D shadows) |
| `src/features/feedback/Toaster.tsx`, `src/features/feedback/Toaster.test.tsx` | **modify**: restyle `<Toaster />` (or wrap `sonner`) with flat compact `shadcn` popover tokens (`bg-popover text-popover-foreground border-border shadow-lg`) while keeping the `toast.show` / `toast.dismiss` contract intact for Undo tests |
| `src/features/shell/use-is-tablet.ts` | **modify**: add `DESKTOP_QUERY = '(min-width: 1024px)'`, `useIsDesktop()`, and `useViewportTier(): 'phone' | 'tablet' | 'desktop'` alongside `useIsTablet()` |

## Design

1. **`shadcn/ui` project configuration (`components.json` and `src/lib/utils.ts`).** Configure `shadcn/ui` for Tailwind v4 (`config: ""`) and `#/` aliases so every generated component follows the repo's import convention:

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "src/styles.css",
    "baseColor": "stone",
    "cssVariables": true,
    "prefix": ""
  },
  "iconLibrary": "lucide",
  "aliases": {
    "components": "#/components",
    "utils": "#/lib/utils",
    "ui": "#/components/ui",
    "lib": "#/lib",
    "hooks": "#/hooks"
  }
}
```

```ts
// src/lib/utils.ts (new)
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
```

   Add the required registry components with `npx shadcn@latest add button badge card dialog drawer dropdown-menu field input input-group label popover select separator skeleton sonner table toggle toggle-group tooltip`, then inspect every generated file in `src/components/ui/` to ensure `#/` imports, compact sizing (`Button` default `h-8 px-3 text-[13px] rounded-md`, `size="sm"` `h-7 px-2.5 text-xs`, `size="lg"` `h-10 px-4 text-sm` for mobile drawers; `Input` `h-9 md:h-8 text-base md:text-sm rounded-md`), and `SelectItem` inside `SelectGroup` compliance.

2. **Self-hosted Geist font and Direction A OKLCH tokens (`src/styles.css`).** Copy `geist-latin-wght-normal.woff2` and `geist-latin-ext-wght-normal.woff2` from `@fontsource-variable/geist/files/` into `public/fonts/` with their exact `unicode-range` blocks so offline PWA builds never hit a CDN. Wire semantic tokens in `src/styles.css` keyed to `[data-theme=dark]`:

```css
/* src/styles.css (modify) */
@import "tailwindcss";

@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));

@font-face {
  font-family: "Geist";
  font-style: normal;
  font-display: swap;
  font-weight: 100 900;
  src: url(/fonts/geist-latin-wght-normal.woff2) format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}

:root {
  color-scheme: light;
  --radius: 0.375rem;
  --background: oklch(0.955 0.005 85);
  --foreground: oklch(0.19 0.008 70);
  --card: oklch(0.988 0.003 85);
  --card-foreground: oklch(0.19 0.008 70);
  --popover: oklch(0.988 0.003 85);
  --popover-foreground: oklch(0.19 0.008 70);
  --primary: oklch(0.80 0.14 86);
  --primary-foreground: oklch(0.19 0.02 70);
  --secondary: oklch(0.928 0.006 85);
  --secondary-foreground: oklch(0.19 0.008 70);
  --muted: oklch(0.928 0.006 85);
  --muted-foreground: oklch(0.41 0.010 70);
  --accent: oklch(0.920 0.007 85);
  --accent-foreground: oklch(0.19 0.008 70);
  --destructive: oklch(0.46 0.15 32);
  --destructive-foreground: oklch(0.98 0.003 85);
  --border: oklch(0.855 0.008 85);
  --input: oklch(0.840 0.009 85);
  --ring: oklch(0.32 0.012 70);
  --sidebar: oklch(0.940 0.006 85);
  --sidebar-foreground: oklch(0.19 0.008 70);
  --sidebar-accent: oklch(0.988 0.003 85);
  --sidebar-accent-foreground: oklch(0.19 0.008 70);
  --sidebar-border: oklch(0.855 0.008 85);
  --income: oklch(0.41 0.095 150);
  --expense: oklch(0.44 0.14 32);
  --transfer-muted: oklch(0.940 0.022 86);
  --expense-muted: oklch(0.940 0.025 32);
  --sa-top: env(safe-area-inset-top, 0px);
  --sa-bottom: env(safe-area-inset-bottom, 0px);
}

[data-theme=dark] {
  color-scheme: dark;
  --background: oklch(0.185 0.006 70);
  --foreground: oklch(0.94 0.008 85);
  --card: oklch(0.220 0.007 70);
  --card-foreground: oklch(0.94 0.008 85);
  --popover: oklch(0.230 0.007 70);
  --popover-foreground: oklch(0.94 0.008 85);
  --primary: oklch(0.79 0.14 86);
  --primary-foreground: oklch(0.19 0.02 70);
  --secondary: oklch(0.265 0.007 70);
  --secondary-foreground: oklch(0.94 0.008 85);
  --muted: oklch(0.265 0.007 70);
  --muted-foreground: oklch(0.74 0.012 80);
  --accent: oklch(0.275 0.008 70);
  --accent-foreground: oklch(0.94 0.008 85);
  --destructive: oklch(0.56 0.16 32);
  --destructive-foreground: oklch(0.98 0.003 85);
  --border: oklch(0.315 0.007 70);
  --input: oklch(0.330 0.008 70);
  --ring: oklch(0.85 0.05 85);
  --sidebar: oklch(0.165 0.006 70);
  --sidebar-foreground: oklch(0.94 0.008 85);
  --sidebar-accent: oklch(0.235 0.007 70);
  --sidebar-accent-foreground: oklch(0.94 0.008 85);
  --sidebar-border: oklch(0.295 0.007 70);
  --income: oklch(0.79 0.09 152);
  --expense: oklch(0.77 0.11 36);
  --transfer-muted: oklch(0.265 0.024 86);
  --expense-muted: oklch(0.255 0.032 32);
}

@theme inline {
  --font-sans: "Geist", system-ui, -apple-system, "Segoe UI", sans-serif;
  --radius-sm: calc(var(--radius) - 2px);
  --radius-md: var(--radius);
  --radius-lg: calc(var(--radius) + 2px);
  --radius-xl: calc(var(--radius) + 6px);
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-income: var(--income);
  --color-expense: var(--expense);
  --color-transfer-muted: var(--transfer-muted);
  --color-expense-muted: var(--expense-muted);
  /* Transitional aliases removed in step 22 after all screens migrate */
  --color-bg: var(--background);
  --color-surface: var(--card);
  --color-fg: var(--foreground);
  --color-fg-muted: var(--muted-foreground);
  --color-focus: var(--ring);
}
```

   Note a critical naming collision: v1 used `bg-accent` (`--color-accent`) for the mustard commit colour, whereas `shadcn/ui` uses `--accent` for neutral hover states and `--primary` for the commit colour. Keep legacy `.commit` mapped directly to `background: var(--primary); color: var(--primary-foreground)` and flatten `.key`, `.plate`, `.slot`, and `.readout` to flat `1px solid var(--border)` rules with `box-shadow: none; background-image: none` until step 22 deletes those transitional utilities.

3. **Three-tier viewport hook (`src/features/shell/use-is-tablet.ts`).** Extend the existing media-query hook so steps 18–22 can branch cleanly between Phone (`< 768px`), Tablet (`768–1023px`), and Desktop (`>= 1024px`):

```ts
// src/features/shell/use-is-tablet.ts (modify)
export const TABLET_QUERY = '(min-width: 768px)'
export const DESKTOP_QUERY = '(min-width: 1024px)'
export type ViewportTier = 'phone' | 'tablet' | 'desktop'

export function useIsTablet(): boolean // true >= 768px (phone vs Dialog/Table split)
export function useIsDesktop(): boolean // true >= 1024px (expanded collapsible Sidebar)
export function useViewportTier(): ViewportTier
```

4. **Compact flat Toaster (`src/features/feedback/Toaster.tsx`).** Keep `toast.show({ message, action, durationMs })` in `toast-store.ts` unchanged so every caller and test keeps working, while rendering the notification with compact `shadcn` styling (`rounded-lg border border-border bg-popover px-3.5 py-2.5 text-sm text-popover-foreground shadow-lg`, action rendered with `<Button size="sm" variant="outline">`) positioned `bottom-[calc(64px+var(--sa-bottom))]` on phones and `md:right-4 md:bottom-4 md:w-[340px]` on tablet/desktop.

## Tests

| File | Interface under test | Setup → action → expected |
|---|---|---|
| `src/lib/utils.test.ts` (**new**) | `cn()` | `cn('px-3 py-2', false && 'hidden', 'px-2')` resolves Tailwind conflict to `'py-2 px-2'`. |
| `src/lib/settings/theme.test.ts` (**modify**) | `THEME_COLOR`, `applyTheme` | Light updates `<meta name="theme-color">` to `'#efede9'`, dark to `'#131210'`. |
| `src/features/shell/use-is-tablet.test.ts` (**new**) | `useIsTablet`, `useIsDesktop`, `useViewportTier` | Mock `matchMedia` at `<768`, `800`, and `1280` → `'phone'`, `'tablet'`, and `'desktop'`. |
| `src/features/feedback/Toaster.test.tsx` (**modify**) | `Toaster`, `toast.show` | Showing a toast with an Undo action renders the message and action button; clicking Undo invokes `onAction` and dismisses the toast. |

```bash
npm test && npm run typecheck
```

**Manual check (`npm run dev`):**
1. Open `http://localhost:3000` in Light and Dark themes. Inspect `<body>` in DevTools: computed `font-family` starts with `Geist`, `font-variant-numeric` is `tabular-nums`, and no button or card renders a 3D convex gradient or thick bottom lip shadow.

## Done when

1. `components.json`, `src/lib/utils.ts`, and the compact `src/components/ui/*` primitives exist with `#/` imports and zero 3D skeuomorphic shadows.
2. Self-hosted `geist-latin-wght-normal.woff2` and `geist-latin-ext-wght-normal.woff2` load from `public/fonts/` with `tabular-nums` on `body`.
3. Direction A OKLCH tokens apply in both `:root` (light) and `[data-theme=dark]` (dark), and `THEME_COLOR` updates `<meta name="theme-color">` accordingly.
4. `useViewportTier()` distinguishes `'phone'`, `'tablet'`, and `'desktop'`.
5. `npm test` and `npm run typecheck` pass.
