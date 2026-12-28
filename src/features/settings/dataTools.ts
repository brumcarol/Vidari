import { getAdapter } from '@/data'
import { supabase } from '@/data/supabase-client'
import { pageByKey, type PageDef } from '@/config/navigation'
import { TRASHABLE } from './trash'

/** Lê de seis em seis, para não disparar tudo de uma vez. */
export async function inBatches<T, R>(list: T[], fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = []
  for (let i = 0; i < list.length; i += 6) out.push(...(await Promise.all(list.slice(i, i + 6).map(fn))))
  return out
}

const top = (p: PageDef | undefined): string => (!p ? 'Outros' : p.parent ? top(pageByKey(p.parent)) : p.label)

/** Quantos itens há em cada parte do app (os que ela cadastra; registros do dia a dia ficam de fora). */
export async function countItems() {
  const by = new Map<string, number>()
  await inBatches(TRASHABLE, async (k) => {
    for (const row of await getAdapter().list(k.c)) {
      const name = top(pageByKey(k.page(row as never)))
      by.set(name, (by.get(name) ?? 0) + 1)
    }
  })
  return [...by].sort((a, b) => b[1] - a[1])
}

/** Espaço das fotos e arquivos dela no armazenamento. Sem a nuvem, `null`. */
export async function mediaSize(): Promise<{ files: number; bytes: number } | null> {
  const user = (await supabase?.auth.getSession())?.data.session?.user.id
  if (!supabase || !user) return null
  let files = 0
  let bytes = 0
  const walk = async (path: string, depth: number): Promise<void> => {
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await supabase!.storage.from('midia').list(path, { limit: 100, offset })
      if (error) throw error
      for (const f of data) {
        if (f.id) {
          files++
          bytes += Number(f.metadata?.size ?? 0)
        } else if (depth < 4) await walk(`${path}/${f.name}`, depth + 1)
      }
      if (data.length < 100) return
    }
  }
  await walk(user, 0)
  return { files, bytes }
}

/** Quanto o banco demora para responder, em milissegundos. */
export async function pingDatabase() {
  const t = performance.now()
  await getAdapter().list('views')
  return Math.round(performance.now() - t)
}

/** Apaga só o que o app guardou para abrir rápido (letras e sons já ouvidos). Nada dela mora aqui. */
export async function clearTemporary() {
  if (!('caches' in window)) return
  for (const k of ['vidari-fonts', 'vidari-sons']) await caches.delete(k)
}

export const formatBytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`)
