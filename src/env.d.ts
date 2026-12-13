/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * The OAuth client ID from Google Cloud (docs/setup/google-cloud.md). It is
   * public and read at build time; the app has no client secret.
   */
  readonly VITE_GOOGLE_CLIENT_ID?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
