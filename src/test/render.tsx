import { render } from '@testing-library/react'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import type { ComponentType, ReactElement, ReactNode } from 'react'

export interface RenderWithRouterOptions {
  /** Route pattern where `ui` renders, e.g. '/signin'. Default '/'. */
  path?: string
  /** Initial URL; may carry a query string. Defaults to `path`. */
  url?: string
  /** Other patterns; each renders `<div data-testid="route:<pattern>">`. */
  extraPaths?: string[]
  /** Providers around the whole route tree (i18n, ledger, services). */
  wrapper?: ComponentType<{ children: ReactNode }>
}

function Passthrough({ children }: { children: ReactNode }) {
  return <>{children}</>
}

/**
 * Mounts `ui` inside a minimal route tree with memory history, so `<Link>` and
 * `useNavigate` work. A test asserts navigation by finding the
 * `route:<pattern>` test id of one of the `extraPaths`.
 */
export async function renderWithRouter(
  ui: ReactElement,
  {
    path = '/',
    url = path,
    extraPaths = [],
    wrapper: Wrapper = Passthrough,
  }: RenderWithRouterOptions = {},
) {
  const root = createRootRoute({
    component: () => (
      <Wrapper>
        <Outlet />
      </Wrapper>
    ),
  })
  const routes = [...new Set(['/', path, ...extraPaths])].map((p) =>
    createRoute({
      getParentRoute: () => root,
      path: p,
      component: () => (p === path ? ui : <div data-testid={`route:${p}`} />),
    }),
  )
  const router = createRouter({
    routeTree: root.addChildren(routes),
    history: createMemoryHistory({ initialEntries: [url] }),
  })
  const result = render(<RouterProvider router={router} />)
  await router.load()
  return { ...result, router }
}
