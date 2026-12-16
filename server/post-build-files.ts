import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { HTTPError, defineHandler } from 'nitro'

/**
 * Serves the files written into `.output/public` after Nitro has bundled the
 * server: `/_shell.html` (Start's SPA prerender) and `/sw.js`
 * (`scripts/build-sw.mjs`). Nitro's static handler serves only the files in
 * the manifest it embeds at bundle time, so without this both answer 404
 * (ADR-0005). Registered for production builds only.
 */
const TYPES: Record<string, string> = {
  '/sw.js': 'text/javascript; charset=utf-8',
  '/_shell.html': 'text/html; charset=utf-8',
}

// The server entry, `.output/server/index.mjs`, which Nitro's own static
// handler also reads public files relative to, so `../public` stays right
// wherever `.output` is copied.
const entry = (globalThis as { __nitro_main__?: string }).__nitro_main__ ?? import.meta.url

export default defineHandler(async (event) => {
  const { pathname } = event.url
  const type = TYPES[pathname]
  if (!type) throw new HTTPError({ status: 404 })
  let body: string
  try {
    body = await readFile(fileURLToPath(new URL(`../public${pathname}`, entry)), 'utf8')
  } catch {
    throw new HTTPError({ status: 404 })
  }
  event.res.headers.set('content-type', type)
  return body
})
