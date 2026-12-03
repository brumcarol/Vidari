import type { DataAdapter } from './adapter'
import { LocalDevAdapter } from './local-dev-adapter'
import { SupabaseAdapter } from './supabase-adapter'
import { supabase } from './supabase-client'

let adapter: DataAdapter | null = null

/** Escolhe o adaptador: Supabase quando configurado; senão, o modo local temporário. */
export function getAdapter(): DataAdapter {
  if (!adapter) adapter = supabase ? new SupabaseAdapter(supabase) : new LocalDevAdapter()
  return adapter
}

/** Usado em testes para injetar um adaptador. */
export function setAdapter(a: DataAdapter) {
  adapter = a
}

export type { DataAdapter } from './adapter'
export * from './collections'
