import { getAdapter } from './index'
import { COLLECTION_TABLES, type CollectionName } from './collections'

export const TRASH_DAYS = 30
const KEY = 'vidari:lixeira-limpa-em'

/** Uma vez por dia, apaga definitivamente o que está na Lixeira há mais de 30 dias. */
export async function purgeOldTrash() {
  try {
    const today = new Date().toISOString().slice(0, 10)
    if (localStorage.getItem(KEY) === today) return
    const limit = new Date(Date.now() - TRASH_DAYS * 86_400_000).toISOString()
    for (const c of Object.keys(COLLECTION_TABLES) as CollectionName[]) await getAdapter().purgeDeletedBefore(c, limit)
    localStorage.setItem(KEY, today)
  } catch {
    // sem conexão: tenta de novo na próxima abertura
  }
}
