import { createStart } from '@tanstack/react-start'

// Every route renders only in the browser (ADR-0005). The root shellComponent
// still renders on the server, so the document, <head> and scripts are served;
// route beforeLoad, loaders and components run in the browser.
export const startInstance = createStart(() => ({
  defaultSsr: false,
}))
