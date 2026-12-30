import type { Book, Hobby, JournalDay, JournalPage, PlaceItem, Poem, PoemFragment, ReadingEntry, Review, SpiritNode, SpiritRecord, SpiritualConnection, StudyNote, StudyTopic, TherapyEntry, TherapySession } from '@/domain/entities'
import { answered } from '@/domain/journal'
import { answeredList } from '@/domain/review-questions'
import { AREA_NAME, areaOfBook, isWritten, nodeRoute, recordRoute, SPIRIT_ROOT } from '@/domain/spirit'
import { logEntries } from '@/domain/spirit-log'
import { localDayOf } from '@/lib/format'
import { archiveOf } from '../diary/archive'

/** De onde vem cada texto de “Tudo que escrevi”, na ordem em que aparecem no dia. */
export const WRITING_SOURCES = {
  diario: { label: 'Diário', color: '#6b4c9a' },
  terapeutico: { label: 'Diário terapêutico', color: '#b0486b' },
  leitura: { label: 'Diário de leitura', color: '#3d6a9c' },
  avaliacao: { label: 'Avaliações', color: '#8a5a3c' },
  sonho: { label: 'Sonhos', color: '#4b5bb0' },
  conexao: { label: 'Conexão espiritual', color: '#9b3f96' },
  sombras: { label: 'Livro das Sombras', color: '#4a2f7d' },
  grimorio: { label: 'Grimório', color: '#7d5bb5' },
  tiragem: { label: 'Tiragens', color: '#2c6a80' },
  poema: { label: 'Poemas', color: '#a8553c' },
  hobby: { label: 'Diário dos hobbies', color: '#4f7d46' },
  estudo: { label: 'Estudos', color: '#2f7a72' },
} as const
export type WritingSource = keyof typeof WRITING_SOURCES
export const isWritingSource = (v: unknown): v is WritingSource => typeof v === 'string' && Object.hasOwn(WRITING_SOURCES, v)

type Go = { to: string; search?: Record<string, unknown>; params?: Record<string, string> }
export type Writing = { key: string; day: string; time: string; src: WritingSource; title: string; parts: { q?: string; a: string }[]; go: Go }

export type WritingsInput = {
  days: JournalDay[]; pages: JournalPage[]; entries: TherapyEntry[]; sessions: TherapySession[]; readings: ReadingEntry[]; books: Book[]; reviews: Review[]; reviewName: (r: Review) => string
  items: PlaceItem[]; records: SpiritRecord[]; free: SpiritualConnection[]; nodes: SpiritNode[]; poems: Poem[]; fragments: PoemFragment[]; hobbies: Hobby[]; notes: StudyNote[]; topics: StudyTopic[]
}

const alive = <T extends { deletedAt?: string | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt)
const page = (n: number | null | undefined) => (n ? `página ${n}` : null)

/** Uma sessão de jornada pode ter respostas de dias diferentes: cada dia fica com as suas. */
function sessionsByDay(all: TherapySession[]): { day: string; s: TherapySession }[] {
  return alive(all).flatMap((s) => {
    const by = new Map<string, TherapySession['answers']>()
    for (const [id, a] of Object.entries(s.answers ?? {})) {
      if (!a.a.trim()) continue
      const d = localDayOf(a.at ?? s.lastAt)
      by.set(d, { ...(by.get(d) ?? {}), [id]: a })
    }
    return [...by].map(([day, answers]) => ({ day, s: { ...s, answers } }))
  })
}

/** Tudo o que ela escreveu, com o dia de cada coisa. Só leitura: nada é copiado, e “Abrir” leva ao lugar de origem. */
export function writingsOf(x: WritingsInput): Writing[] {
  const out: Writing[] = []
  const add = (w: Omit<Writing, 'parts' | 'time'> & { time?: string; parts: { q?: string | null; a: string | null | undefined }[] }) => {
    const parts = w.parts.flatMap((p) => (p.a?.trim() ? [{ ...(p.q ? { q: p.q } : {}), a: p.a.trim() }] : []))
    if (parts.length) out.push({ ...w, time: w.time ?? '', parts })
  }

  for (const d of alive(x.days)) add({ key: `d-${d.id}`, day: d.day, src: 'diario', title: d.title?.trim() || 'Meu dia', parts: [...answered(d).map(([, v]) => ({ q: v.q, a: v.a })), { q: answered(d).length ? 'Escrita livre' : null, a: d.freeText }], go: { to: '/palavras/meu-diario/dia', search: { d: d.day } } })
  for (const p of alive(x.pages)) add({ key: `p-${p.id}`, day: p.day, time: '1', src: 'diario', title: p.title || 'Página extra', parts: [{ a: p.plain }], go: { to: '/palavras/meu-diario/dia', search: { d: p.day, aba: 'paginas', pg: p.id } } })

  for (const e of alive(x.entries))
    for (const r of archiveOf({ sessions: [], entries: [e] })) {
      const parts = r.blocks.map((b) => ({ q: b.label, a: b.text }))
      // a emoção escolhida sem nenhuma frase não é um texto
      add({ key: `t-${e.id}`, day: e.day ?? localDayOf(e.at), time: e.at.slice(11, 16), src: 'terapeutico', title: r.typeLabel, parts, go: { to: r.to, search: r.search } })
    }
  for (const { day, s } of sessionsByDay(x.sessions))
    for (const r of archiveOf({ sessions: [s], entries: [] })) add({ key: `s-${s.id}-${day}`, day, src: 'terapeutico', title: r.title, parts: r.blocks.map((b) => ({ q: b.label, a: b.text })), go: { to: r.to, search: r.search } })

  const books = new Map(alive(x.books).map((b) => [b.id, b]))
  for (const r of alive(x.readings)) {
    const b = books.get(r.bookId)
    if (!b) continue
    add({
      key: `r-${r.id}`, day: r.date, src: 'leitura', title: [b.title, r.chapter || page(r.page)].filter(Boolean).join(', '),
      parts: [{ a: r.body }, { q: 'Gostei', a: r.liked }, { q: 'Não gostei', a: r.disliked }, { q: 'Reflexões', a: r.reflections }, ...r.quotes.flatMap((q) => [{ q: ['Frase', page(q.page)].filter(Boolean).join(', '), a: `“${q.text}”` }])],
      go: { to: '/palavras/diario-de-leitura', search: { livro: b.id } },
    })
  }
  for (const b of books.values()) for (const l of b.readingLog ?? []) add({ key: `l-${b.id}-${l.id}`, day: l.date, src: 'leitura', title: [b.title, page(l.page)].filter(Boolean).join(', '), parts: [{ a: l.note }], go: { to: '/palavras/diario-de-leitura', search: { livro: b.id } } })

  for (const r of alive(x.reviews)) add({ key: `a-${r.id}`, day: localDayOf(r.createdAt), src: 'avaliacao', title: x.reviewName(r), parts: answeredList(r.targetType, r.answers), go: { to: '/ver/$tipo/$id', params: { tipo: 'avaliacao', id: r.id } } })
  for (const i of alive(x.items)) add({ key: `i-${i.id}`, day: i.triedOn ?? localDayOf(i.createdAt), src: 'avaliacao', title: i.name, parts: [{ a: i.comments }, { q: 'Gostei', a: i.pros }, { q: 'Não gostei tanto', a: i.cons }], go: { to: '/ver/$tipo/$id', params: { tipo: 'avaliacao', id: `item-${i.id}` } } })

  const byId = new Map(alive(x.nodes).map((n) => [n.id, n]))
  for (const e of logEntries(x.records, x.free, byId)) {
    const src: WritingSource = e.free ? 'conexao' : e.rec?.kind === 'sonho' ? 'sonho' : e.rec?.kind === 'tiragem' ? 'tiragem' : 'sombras'
    add({
      key: `e-${e.id}`, day: e.date, time: e.time, src, title: [e.title, src === 'sombras' && e.area ? AREA_NAME[e.area] : null].filter(Boolean).join(', '),
      parts: [...e.parts, ...e.cards.map((c) => ({ q: [c.node.title, c.position].filter(Boolean).join(', '), a: c.note }))],
      go: e.rec ? recordRoute(e.rec, byId) : { to: `${SPIRIT_ROOT}/conexao-espiritual`, search: { r: e.id } },
    })
  }
  // as folhas que ela escreveu nos livros; as que já vêm com o app não são texto dela
  for (const n of byId.values()) {
    const src = n.book.endsWith('-sombras') ? 'sombras' : n.book.endsWith('-grimorio') ? 'grimorio' : null
    if (!src || n.builtinKey || n.kind === 'livro' || n.kind === 'modelo' || !isWritten(n)) continue
    add({ key: `n-${n.id}`, day: localDayOf(n.createdAt), src, title: [n.title, AREA_NAME[areaOfBook(n.book) ?? '']].filter(Boolean).join(', '), parts: [{ a: n.summary }, { a: n.plain }, ...n.fields.map((f) => ({ q: f.label, a: f.value }))], go: nodeRoute(n) })
  }

  for (const p of alive(x.poems)) add({ key: `o-${p.id}`, day: localDayOf(p.createdAt), src: 'poema', title: p.title?.trim() || 'Sem título', parts: [{ a: p.body }], go: { to: '/palavras/poemas/poema/$id', params: { id: p.id } } })
  for (const f of alive(x.fragments)) add({ key: `f-${f.id}`, day: localDayOf(f.createdAt), src: 'poema', title: 'Fragmento', parts: [{ a: f.text }], go: { to: '/palavras/poemas/fragmentos' } })
  for (const h of alive(x.hobbies)) for (const l of h.journal ?? []) add({ key: `h-${h.id}-${l.id}`, day: l.date, src: 'hobby', title: h.name, parts: [{ a: l.note }, { q: 'O que aprendi', a: l.learned }, { q: 'Da próxima vez', a: l.next }], go: { to: '/ver/$tipo/$id', params: { tipo: 'hobby', id: h.id } } })
  const topics = new Map(alive(x.topics).map((t) => [t.id, t]))
  for (const n of alive(x.notes)) {
    const t = topics.get(n.topicId)
    if (t) add({ key: `u-${n.id}`, day: localDayOf(n.createdAt), src: 'estudo', title: t.title, parts: [{ a: n.plain }], go: { to: '/ver/$tipo/$id', params: { tipo: 'estudo', id: t.id } } })
  }

  const order = Object.keys(WRITING_SOURCES)
  return out.sort((a, b) => a.day.localeCompare(b.day) || order.indexOf(a.src) - order.indexOf(b.src) || a.time.localeCompare(b.time))
}
