import { fold } from '@/lib/search'

/**
 * A busca geral (17/12): procura em tudo do app, no próprio aparelho.
 * Ignora acentos e maiúsculas; todas as palavras precisam aparecer (no nome, no detalhe ou no texto).
 */
export type SearchDoc = { key: string; group: string; title: string; sub?: string; text?: string | null }
export type SearchHit<D extends SearchDoc = SearchDoc> = D & { score: number; snippet: string | null }

/** Um trecho do texto em volta da primeira palavra achada (“…voltei a agachar sem dor…”). */
export function snippetOf(text: string, words: string[], size = 90): string | null {
  const f = fold(text)
  let at = -1
  for (const w of words) {
    const i = f.indexOf(w)
    if (i >= 0 && (at < 0 || i < at)) at = i
  }
  if (at < 0) return null
  const start = Math.max(0, at - Math.floor(size / 3))
  const end = Math.min(text.length, start + size)
  const clean = text.slice(start, end).replace(/\s+/g, ' ').trim()
  return `${start > 0 ? '…' : ''}${clean}${end < text.length ? '…' : ''}`
}

export function searchAll<D extends SearchDoc>(docs: D[], query: string, limit = 200): SearchHit<D>[] {
  const words = fold(query).split(/\s+/).filter((w) => w.length > 0)
  if (!words.length) return []
  const hits: SearchHit<D>[] = []
  for (const d of docs) {
    const t = fold(d.title)
    const s = fold(d.sub ?? '')
    const x = d.text ? fold(d.text) : ''
    if (!words.every((w) => t.includes(w) || s.includes(w) || x.includes(w))) continue
    let score = 0
    for (const w of words) {
      if (t.startsWith(w)) score += 6
      else if (new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t)) score += 4
      else if (t.includes(w)) score += 3
      else if (s.includes(w)) score += 2
      else score += 1
    }
    if (t === fold(query).trim()) score += 10
    const inTitle = words.every((w) => t.includes(w) || s.includes(w))
    hits.push({ ...d, score, snippet: !inTitle && d.text ? snippetOf(d.text, words) : null })
  }
  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'pt-BR')).slice(0, limit)
}

/** O texto em pedaços, com os que casam com a busca marcados (sem acento e sem maiúscula, como a busca). */
export function markParts(text: string, query: string): { t: string; hit: boolean }[] {
  const words = [...new Set(fold(query).split(/\s+/).filter(Boolean))].sort((a, b) => b.length - a.length)
  const f = fold(text)
  // letras que mudam de tamanho sem acento (raras) fariam o destaque sair do lugar
  if (!words.length || f.length !== text.length) return [{ t: text, hit: false }]
  const re = new RegExp(words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g')
  const out: { t: string; hit: boolean }[] = []
  let at = 0
  for (const m of f.matchAll(re)) {
    if (m.index > at) out.push({ t: text.slice(at, m.index), hit: false })
    out.push({ t: text.slice(m.index, m.index + m[0].length), hit: true })
    at = m.index + m[0].length
  }
  if (at < text.length) out.push({ t: text.slice(at), hit: false })
  return out
}

/** Agrupa os resultados mantendo a ordem dos grupos pelo melhor resultado de cada um. */
export function groupHits<H extends SearchHit>(hits: H[]): { group: string; hits: H[] }[] {
  const out: { group: string; hits: H[] }[] = []
  for (const h of hits) {
    const g = out.find((x) => x.group === h.group)
    if (g) g.hits.push(h)
    else out.push({ group: h.group, hits: [h] })
  }
  return out
}
