import { supabase } from '@/data/supabase-client'
import { openJSON, sealJSON } from './crypto'

/**
 * As fotos dos documentos no Cofre (28/12). Mesmas regras dos acessos: cifradas no aparelho com a chave do Cofre,
 * fora da fila, da busca, da Lixeira e das notificações. O servidor só vê a qual documento cada uma pertence.
 */
export type VaultFileRow = { id: string; owner_id: string; iv: string; ct: string; created_at: string }
export type VaultFile = { name: string; type: 'image/jpeg' | 'application/pdf'; data: string }
/** 4 MB: cifrada, cresce perto de 1,8 vez. */
export const VAULT_FILE_MAX = 4 * 1024 * 1024
const LS = 'vidari:cofre-fotos'
const COLS = 'id,owner_id,iv,ct,created_at'
const fail = (what: string) => new Error(`Não foi possível ${what}. Verifique a conexão e tente de novo.`)
const read = (): VaultFileRow[] => {
  try {
    return JSON.parse(localStorage.getItem(LS) ?? '[]') as VaultFileRow[]
  } catch {
    return []
  }
}
// a foto fica presa ao documento dela: trocada de lugar no servidor, não abre
const aad = (id: string, owner: string) => `cofre-foto:${id}:${owner}`

export async function listVaultFiles(owner: string): Promise<VaultFileRow[]> {
  if (!supabase) return read().filter((f) => f.owner_id === owner)
  const { data, error } = await supabase.from('vault_files').select(COLS).eq('owner_id', owner).order('created_at')
  if (error) throw fail('abrir as fotos')
  return data as VaultFileRow[]
}
/** Todas, sem abrir nenhuma (para a cópia de segurança). */
export async function allVaultFiles(): Promise<VaultFileRow[]> {
  if (!supabase) return read()
  const { data: ids, error } = await supabase.from('vault_files').select('id').order('created_at')
  if (error) throw fail('ler as fotos do Cofre')
  const out: VaultFileRow[] = []
  for (const { id } of ids as { id: string }[]) {
    const { data, error: e } = await supabase.from('vault_files').select(COLS).eq('id', id).maybeSingle()
    if (e) throw fail('ler as fotos do Cofre')
    if (data) out.push(data as VaultFileRow)
  }
  return out
}
/** Quais documentos têm foto (só os números, para mostrar na lista). */
export async function vaultFileOwners(): Promise<Record<string, number>> {
  const count = (xs: { owner_id: string }[]) => xs.reduce<Record<string, number>>((m, x) => ({ ...m, [x.owner_id]: (m[x.owner_id] ?? 0) + 1 }), {})
  if (!supabase) return count(read())
  const { data, error } = await supabase.from('vault_files').select('owner_id')
  if (error) throw fail('ler o Cofre')
  return count(data as { owner_id: string }[])
}
export async function putVaultRow(row: Omit<VaultFileRow, 'created_at'>) {
  if (!supabase) return localStorage.setItem(LS, JSON.stringify([...read().filter((f) => f.id !== row.id), { ...row, created_at: new Date().toISOString() }]))
  const { error } = await supabase.from('vault_files').insert(row)
  if (error) throw fail('guardar a foto')
}
export async function saveVaultFile(key: CryptoKey, owner: string, file: VaultFile) {
  const id = crypto.randomUUID()
  await putVaultRow({ id, owner_id: owner, ...(await sealJSON(key, file, aad(id, owner))) })
}
export const openVaultFile = (key: CryptoKey, row: VaultFileRow) => openJSON<VaultFile>(key, { iv: row.iv, ct: row.ct }, aad(row.id, row.owner_id))
export async function deleteVaultFile(id: string) {
  if (!supabase) return localStorage.setItem(LS, JSON.stringify(read().filter((f) => f.id !== id)))
  const { error } = await supabase.from('vault_files').delete().eq('id', id)
  if (error) throw fail('excluir a foto')
}
