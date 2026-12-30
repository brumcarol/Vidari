import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'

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

/** A conta que já entrou neste aparelho. Sem internet, o Supabase não consegue renovar a entrada; com isto o app abre com a cópia daqui. */
export function storedSession(): Session | null {
  try {
    const k = `sb-${new URL(url!).hostname.split('.')[0]}-auth-token`
    const s = JSON.parse(localStorage.getItem(k) ?? 'null') as Session | null
    return s?.user?.id ? s : null
  } catch {
    return null
  }
}
