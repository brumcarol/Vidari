/** Tira acentos e deixa minúsculo: "Ação" e "acao" viram a mesma coisa. */
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Campos que não são texto da pessoa (ids, datas de sistema, ordem, cores). */
const SKIP = /^(id|userId|user_id|position|createdAt|updatedAt|deletedAt|created_at|updated_at|deleted_at|color|cor|icon|version)$|Ids?$|_ids?$/

/**
 * Todo o texto de uma coisa, até o que fica dentro de listas e respostas:
 * título, notas, direção, elenco, personagens, endereço, etiquetas...
 * Pula ids, fotos (data:) e campos de sistema.
 */
export function deepText(value: unknown, depth = 0): string {
  if (value == null || depth > 5) return ''
  if (typeof value === 'string') return value.startsWith('data:') || value.length > 4000 ? '' : value
  if (typeof value === 'number') return String(value)
  if (typeof value !== 'object') return ''
  if (Array.isArray(value)) return value.map((v) => deepText(v, depth + 1)).join(' ')
  let out = ''
  for (const [k, v] of Object.entries(value)) if (!SKIP.test(k)) out += ' ' + deepText(v, depth + 1)
  return out
}

/** Cada palavra da busca precisa aparecer em algum lugar ("nolan 2010" acha o filme). */
export function matchesQuery(text: string, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const hay = fold(text)
  return words.every((w) => hay.includes(w))
}

/** Atalho: a coisa (e textos extras, como nomes de gênero) combina com a busca? */
export const matchesItem = (item: unknown, query: string, ...extra: (string | null | undefined)[]) => !query.trim() || matchesQuery(`${deepText(item)} ${extra.filter(Boolean).join(' ')}`, query)
