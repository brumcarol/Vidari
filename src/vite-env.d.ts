/// <reference types="vite/client" />
declare const __APP_VERSION__: string

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
  /** nome antigo, aceito por compatibilidade */
  readonly VITE_SUPABASE_ANON_KEY?: string
}
/** Quando esta versão foi publicada (ISO). */
declare const __BUILD_DATE__: string
