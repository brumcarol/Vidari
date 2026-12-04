import { cleanIsbn, isIsbn } from '@/domain/books'

/**
 * Busca os dados de um livro pelo ISBN ou pelo título: primeiro no Google Livros, depois no Open Library.
 * Só vai para fora o que ela digitou na busca (o ISBN ou o título), nada mais.
 */
export interface FoundBook {
  key: string
  title: string
  author: string | null
  publisher: string | null
  year: number | null
  isbn: string | null
  pages: number | null
  cover: string | null
  synopsis: string | null
  language: string | null
  source: 'Google Livros' | 'Open Library'
}

const LANG: Record<string, string> = { pt: 'Português', 'pt-BR': 'Português', por: 'Português', en: 'Inglês', eng: 'Inglês', es: 'Espanhol', spa: 'Espanhol', fr: 'Francês', fre: 'Francês', it: 'Italiano', ita: 'Italiano', de: 'Alemão', ger: 'Alemão' }
const https = (u: string | undefined | null) => (u ? u.replace(/^http:\/\//, 'https://').replace('&edge=curl', '') : null)
const yearOf = (s: string | number | undefined | null) => {
  const y = Number(String(s ?? '').slice(0, 4))
  return y > 0 && y <= 2200 ? y : null
}
const clip = (s: string | null | undefined, n: number) => (s ? s.trim().slice(0, n) || null : null)

async function getJson(url: string, ms = 9000): Promise<unknown> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
    if (!r.ok) throw new Error(String(r.status))
    return await r.json()
  } finally {
    clearTimeout(t)
  }
}

type GVolume = { id?: string; volumeInfo?: { title?: string; subtitle?: string; authors?: string[]; publisher?: string; publishedDate?: string; description?: string; pageCount?: number; language?: string; industryIdentifiers?: { type: string; identifier: string }[]; imageLinks?: { thumbnail?: string; smallThumbnail?: string } } }

async function google(q: string, isbn: boolean): Promise<FoundBook[]> {
  const query = isbn ? `isbn:${cleanIsbn(q)}` : q
  const data = (await getJson(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=8&printType=books`)) as { items?: GVolume[] }
  return (data.items ?? [])
    .filter((v) => v.volumeInfo?.title)
    .map((v) => {
      const i = v.volumeInfo!
      const ids = i.industryIdentifiers ?? []
      const isbnFound = ids.find((x) => x.type === 'ISBN_13')?.identifier ?? ids.find((x) => x.type === 'ISBN_10')?.identifier ?? null
      return {
        key: `g:${v.id ?? i.title}`,
        title: clip([i.title, i.subtitle].filter(Boolean).join(': '), 300)!,
        author: clip(i.authors?.join(', '), 300),
        publisher: clip(i.publisher, 200),
        year: yearOf(i.publishedDate),
        isbn: isbnFound,
        pages: i.pageCount && i.pageCount > 0 ? Math.min(i.pageCount, 30000) : null,
        cover: https(i.imageLinks?.thumbnail ?? i.imageLinks?.smallThumbnail)?.replace('zoom=5', 'zoom=1') ?? null,
        synopsis: clip(i.description?.replace(/<[^>]+>/g, ''), 6000),
        language: i.language ? (LANG[i.language] ?? i.language) : null,
        source: 'Google Livros' as const,
      }
    })
}

type OLDoc = { key?: string; title?: string; subtitle?: string; author_name?: string[]; publisher?: string[]; first_publish_year?: number; isbn?: string[]; number_of_pages_median?: number; cover_i?: number; language?: string[] }

async function openLibrary(q: string, isbn: boolean): Promise<FoundBook[]> {
  const fields = 'key,title,subtitle,author_name,publisher,first_publish_year,isbn,number_of_pages_median,cover_i,language'
  const param = isbn ? `isbn=${cleanIsbn(q)}` : `q=${encodeURIComponent(q)}`
  const data = (await getJson(`https://openlibrary.org/search.json?${param}&limit=8&fields=${fields}`)) as { docs?: OLDoc[] }
  return (data.docs ?? [])
    .filter((d) => d.title)
    .map((d) => {
      const isbnFound = isbn ? cleanIsbn(q) : (d.isbn?.find((x) => x.length === 13) ?? d.isbn?.[0] ?? null)
      return {
        key: `o:${d.key ?? d.title}`,
        title: clip([d.title, d.subtitle].filter(Boolean).join(': '), 300)!,
        author: clip(d.author_name?.slice(0, 3).join(', '), 300),
        publisher: clip(d.publisher?.[0], 200),
        year: yearOf(d.first_publish_year),
        isbn: isbnFound,
        pages: d.number_of_pages_median ? Math.min(d.number_of_pages_median, 30000) : null,
        cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : isbn ? `https://covers.openlibrary.org/b/isbn/${cleanIsbn(q)}-L.jpg?default=false` : null,
        synopsis: null,
        language: d.language?.[0] ? (LANG[d.language[0]] ?? d.language[0]) : null,
        source: 'Open Library' as const,
      }
    })
}

export class LookupError extends Error {}

/** Até 8 resultados. Erro só quando os dois serviços falharam (sem internet, por exemplo). */
export async function lookupBook(query: string): Promise<FoundBook[]> {
  const q = query.trim().slice(0, 200)
  if (!q) return []
  const byIsbn = isIsbn(q)
  let failed = 0
  for (const source of [google, openLibrary]) {
    try {
      const found = await source(q, byIsbn)
      if (found.length) return found
    } catch {
      failed++
    }
  }
  if (failed === 2) throw new LookupError('Não deu para buscar agora. Confira a internet e tente de novo, ou preencha à mão.')
  return []
}
