/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional absolute API URL. Leave unset to call /api on the same origin. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
