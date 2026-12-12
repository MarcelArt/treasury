# 02 · Test tooling and browser-only rendering

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** the project has a working test runner (Vitest + Testing Library + `fake-indexeddb`) and a type-check script. Every route renders only in the browser (`defaultSsr: false`), so later steps can use IndexedDB, `localStorage` and the Google script inside routes without server crashes. Nitro stays as the server ([ADR-0005](../adr/0005-nitro-with-client-only-rendering.md)).

**Prerequisites:** none.

**Ends when:** `npm test` and `npm run typecheck` pass, and the server HTML for `/` no longer contains the page's content, while the browser still shows it.

## Starting point

- `package.json`: scripts are `dev` (`vite dev --port 3000`), `build`, `preview` and `generate-routes`. There is no test runner. The package manager is **npm** (`package-lock.json`). Ignore the leftover `pnpm` block.
- `vite.config.ts`: plugins are `devtools()`, `nitro({ rollupConfig: { external: [/^@sentry\//] } })`, `tailwindcss()`, `tanstackStart()`, `viteReact()`, with `resolve: { tsconfigPaths: true }`.
- `tsconfig.json`: strict mode with `noUnusedLocals` and `noUnusedParameters`, and path alias `#/*` → `./src/*` (also `@/*`).
- `src/router.tsx`: `getRouter()` creates the router with the `queryClient` context from `src/integrations/tanstack-query/root-provider.tsx`.
- `src/routes/__root.tsx`: `createRootRouteWithContext<MyRouterContext>()` with a `shellComponent` (`RootDocument`) that renders the devtools. The title is "TanStack Start Starter".
- There is no `src/start.ts`. By default every route is server-rendered.
- The `intent` CLI that `AGENTS.md` mentions is **not installed** (`npm exec --no -- intent list` fails). Read the vendored skills directly instead:
  - `node_modules/@tanstack/start-client-core/skills/start-core/deployment/SKILL.md` (section "Default SSR")
  - `node_modules/@tanstack/start-client-core/skills/start-core/execution-model/SKILL.md`

Files:

| Path | Change |
|---|---|
| `package.json` | add scripts and dev dependencies |
| `vitest.config.ts` | **new** |
| `src/test/setup.ts` | **new** |
| `src/test/render.tsx` | **new**: render helper with a memory router |
| `src/test/harness.test.ts` | **new** |
| `src/start.ts` | **new** |
| `src/routes/__root.tsx` | change the title to "Treasury" |

## Design

1. **Install** dev dependencies. Use npm and take the latest versions: Vitest 5 pairs with jest-dom 8.

```bash
npm install -D vitest jsdom @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom fake-indexeddb
```

2. **Scripts** in `package.json`:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit"
  }
}
```

3. **A separate Vitest config.** It keeps the Start, Nitro and devtools plugins out of tests and reuses only React and the tsconfig path aliases.

```ts
// vitest.config.ts (new)
import { defineConfig } from 'vitest/config'
import viteReact from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [viteReact()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.{ts,mjs}'],
    restoreMocks: true,
  },
})
```

```ts
// src/test/setup.ts (new)
import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
})
```

4. **Router test helper.** Components that use `<Link>` or `useNavigate` need a router. `renderWithRouter` mounts the given element inside a minimal route tree with memory history. Later steps add their providers (i18n, ledger, services) through the `wrapper` option.

```tsx
// src/test/render.tsx (new)
import { render } from '@testing-library/react'
import {
  RouterProvider, createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet,
} from '@tanstack/react-router'
import type { ReactElement, ReactNode } from 'react'

export async function renderWithRouter(
  ui: ReactElement,
  {
    path = '/',                 // route pattern where `ui` renders, e.g. '/signin'
    url = path,                 // initial URL, may carry a query string
    extraPaths = [] as string[], // other patterns; each renders a <div data-testid="route:<pattern>">
    wrapper: Wrapper = ({ children }: { children: ReactNode }) => <>{children}</>,
  } = {},
) {
  const root = createRootRoute({ component: () => <Wrapper><Outlet /></Wrapper> })
  const routes = [...new Set(['/', path, ...extraPaths])].map((p) =>
    createRoute({ getParentRoute: () => root, path: p, component: () => (p === path ? ui : <div data-testid={`route:${p}`} />) }),
  )
  const router = createRouter({
    routeTree: root.addChildren(routes),
    history: createMemoryHistory({ initialEntries: [url] }),
  })
  const result = render(<RouterProvider router={router} />)
  await router.load()
  return { ...result, router }
}
```

   **Convention used by every later step:** feature screens never import a file route's `Route` object. A route file reads its params and search with `Route.useParams()` / `Route.useSearch()` and passes them to the screen as props, together with an `onSearchChange(next, { replace? })` callback that calls `navigate`. Tests then render screens directly with props, and `renderWithRouter` only has to provide working `<Link>` and `useNavigate`.

5. **Render routes only in the browser.** Start picks up `src/start.ts` by convention.

```ts
// src/start.ts (new)
import { createStart } from '@tanstack/react-start'

export const startInstance = createStart(() => ({
  defaultSsr: false,
}))
```

   The `shellComponent` in `__root.tsx` still renders on the server, so the HTML document, `<head>` and scripts are still served. Only route `beforeLoad`, loaders and components move to the browser.

6. In `src/routes/__root.tsx`, change the `title` meta to `Treasury`. Leave the devtools alone: the `devtools()` Vite plugin removes them from production builds.

## Tests

`src/test/harness.test.ts` (**new**) checks the harness itself, so later steps can trust it:

| Case | Setup | Action | Expected |
|---|---|---|---|
| IndexedDB available | none | `indexedDB.open('probe')` | the request succeeds (`onsuccess` fires) |
| jest-dom matchers | render `<button disabled>x</button>` | `expect(screen.getByRole('button')).toBeDisabled()` | passes |
| Router helper | `renderWithRouter(<p>hello</p>)` | `await screen.findByText('hello')` | found |
| Helper navigation | `renderWithRouter(<Link to="/x">go</Link>, { extraPaths: ['/x'] })` | click "go" | `findByTestId('route:/x')` is found |
| Storage reset | `localStorage.setItem('a','1')` in one test | read it in the next test | `null` |

Commands:

```bash
npm test
```

```bash
npm run typecheck
```

**Manual check (browser-only rendering):** run `npm run dev`, then:

```bash
curl -s http://localhost:3000/ | grep -c 'Welcome to TanStack Start'
```

The output should be `0`. The page still shows the heading at `http://localhost:3000/`.

## Done when

1. `npm test` runs and the five harness tests pass. `npm run typecheck` passes.
2. `src/start.ts` sets `defaultSsr: false`. The server HTML for `/` lacks the route content, which still appears in the browser.
3. `npm run build` still succeeds and `node .output/server/index.mjs` serves the app.
4. The browser tab title reads "Treasury".
