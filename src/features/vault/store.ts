import { supabase } from '@/data/supabase-client'
import type { VaultKeysRecord } from './crypto'

/**
 * Onde o Cofre guarda as coisas (21/12). Fica de propósito FORA das coleções do app:
 * não passa pela fila de gravação, pela busca, pela Lixeira, pelos blocos nem pelas notificações.
 * Tudo que chega aqui já está cifrado. Excluir apaga de vez.
 *  - Com o Supabase: tabelas vault_keys e vault_items (RLS: só a dona).
 *  - No modo local temporário: no navegador, também só cifrado.
 */
export type VaultItemRow = { id: string; meta_iv: string; meta_ct: string; secret_iv: string; secret_ct: string; created_at: string; updated_at: string }

export interface VaultStore {
  readonly kind: 'supabase' | 'local'
  getKeys(): Promise<VaultKeysRecord | null>
  saveKeys(r: VaultKeysRecord, isNew: boolean): Promise<void>
  listItems(): Promise<VaultItemRow[]>
  saveItem(row: Omit<VaultItemRow, 'created_at' | 'updated_at'>, isNew: boolean): Promise<void>
  deleteItem(id: string): Promise<void>
}

const KEY_COLS = 'version,kdf,iterations,salt,wrap_iv,wrap_ct,rec_salt,rec_iv,rec_ct,cats_iv,cats_ct'
const ITEM_COLS = 'id,meta_iv,meta_ct,secret_iv,secret_ct,created_at,updated_at'
// mensagens genéricas: nunca repassar detalhes (que poderiam carregar dados) para a tela ou o console
const fail = (what: string) => new Error(`Não foi possível ${what}. Verifique a conexão e tente de novo.`)

function supabaseStore(): VaultStore {
  const db = supabase!
  return {
    kind: 'supabase',
    async getKeys() {
      const { data, error } = await db.from('vault_keys').select(KEY_COLS).maybeSingle()
      if (error) throw fail('abrir o cofre')
      return (data as VaultKeysRecord | null) ?? null
    },
    async saveKeys(r, isNew) {
      const now = new Date().toISOString()
      const { error } = isNew ? await db.from('vault_keys').insert({ ...r }) : await db.from('vault_keys').update({ ...r, updated_at: now }).not('user_id', 'is', null)
      if (error) throw fail('guardar o cofre')
    },
    async listItems() {
      const { data, error } = await db.from('vault_items').select(ITEM_COLS).order('created_at')
      if (error) throw fail('carregar os acessos')
      return (data ?? []) as VaultItemRow[]
    },
    async saveItem(row, isNew) {
      const { error } = isNew ? await db.from('vault_items').insert(row) : await db.from('vault_items').update({ ...row, updated_at: new Date().toISOString() }).eq('id', row.id)
      if (error) throw fail('salvar o acesso')
    },
    async deleteItem(id) {
      const { error } = await db.from('vault_items').delete().eq('id', id)
      if (error) throw fail('excluir o acesso')
    },
  }
}

const LS = 'vidari:cofre'
type LocalData = { keys: VaultKeysRecord | null; items: VaultItemRow[] }
const read = (): LocalData => {
  try {
    const v = JSON.parse(localStorage.getItem(LS) ?? 'null') as LocalData | null
    return v && Array.isArray(v.items) ? v : { keys: null, items: [] }
  } catch {
    return { keys: null, items: [] }
  }
}
const write = (d: LocalData) => localStorage.setItem(LS, JSON.stringify(d))

function localStore(): VaultStore {
  return {
    kind: 'local',
    getKeys: async () => read().keys,
    saveKeys: async (r) => write({ ...read(), keys: r }),
    listItems: async () => read().items,
    async saveItem(row, isNew) {
      const d = read()
      const now = new Date().toISOString()
      const old = d.items.find((x) => x.id === row.id)
      write({ ...d, items: isNew || !old ? [...d.items, { ...row, created_at: now, updated_at: now }] : d.items.map((x) => (x.id === row.id ? { ...x, ...row, updated_at: now } : x)) })
    },
    deleteItem: async (id) => write({ ...read(), items: read().items.filter((x) => x.id !== id) }),
  }
}

export const getVaultStore = (): VaultStore => (supabase ? supabaseStore() : localStore())

/**
 * Confere a senha da conta no Supabase (de verdade: o servidor responde se a senha está certa).
 * Usa o e-mail da sessão aberta. No modo local não há conta: devolve true e a conferência fica só na criptografia.
 */
export async function verifyAccountPassword(password: string): Promise<boolean> {
  if (!supabase) return true
  const { data } = await supabase.auth.getSession()
  const email = data.session?.user.email
  if (!email) return false
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  return !error
}
