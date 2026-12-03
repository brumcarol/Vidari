import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Conexão com o Supabase. Usa SOMENTE a chave pública (publishable/anon),
 * que pode ficar no navegador porque o acesso aos dados é protegido por RLS.
 * A chave secreta (secret/service_role) nunca deve ser usada no app.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const publicKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined

if (publicKey && /^sb_secret_|service_role/.test(publicKey)) {
  throw new Error('Configuração insegura: uma chave SECRETA do Supabase foi colocada no app. Use a chave pública (publishable).')
}

export const isSupabaseConfigured = Boolean(url && publicKey)

/** Cliente único do Supabase, criado apenas quando as variáveis de ambiente existem. */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, publicKey!, { auth: { persistSession: true, autoRefreshToken: true } })
  : null
