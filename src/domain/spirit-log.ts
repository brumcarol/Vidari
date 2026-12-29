import type { NoteBlock, SpiritNode, SpiritRecord, SpiritualConnection } from './entities'
import { moreOfRecord, unpackMoment, type MomentMore } from './connection'
import { dreamAsks, dreamSays } from './dreams'
import { howOf, planOf, type SheetBlock } from './sheet'
import { areaOfBook } from './spirit'
import { blocksToPlain } from './studies'
import { dateFriendly } from '@/lib/format'
import { moonDay } from '@/lib/moon'
import { matchesQuery } from '@/lib/search'

type Text = [key: string, label: string, hint?: string]
/** Os campos de escrever de cada tipo de registro. */
export const RECORD_TEXTS: Record<SpiritRecord['kind'], Text[]> = {
  realizacao: [['preparo', 'Preparo'], ['alteracoes', 'O que mudei desta vez'], ['experiencia', 'Como foi a experiência'], ['observacoes', 'Observações'], ['resultados', 'Resultados percebidos'], ['diferente', 'O que faria diferente na próxima vez']],
  ano: [['intencao', 'O que pretendo realizar'], ['como', 'Como foi realizada'], ['relato', 'Relato'], ['observacoes', 'Observações']],
  tiragem: [['pergunta', 'Pergunta'], ['interpretacao', 'Interpretação'], ['resultado', 'Resultado'], ['relato', 'Relato']],
  sonho: [['descricao', 'O sonho'], ['interpretacao', 'Interpretação pessoal']],
}

/** Os Registros (29/12): o caderno do que foi feito em cada dia. Só lê o que já está guardado nas outras páginas. */
export type LogPart = { q: string; a: string }
export type LogEntry = { id: string; date: string; time: string; title: string; what: string; area: string | null; parts: LogPart[]; tags: string[]; photos: string[]; cards: { node: SpiritNode; position: string; note: string; reversed: boolean }[]; node?: SpiritNode; rec?: SpiritRecord; free?: SpiritualConnection }

const str = (x: unknown) => (typeof x === 'string' ? x.trim() : '')
const ofSheet = (blocks: SheetBlock[]): LogPart[] => blocks.map((b) => ({ q: b.title, a: b.kind === 'texto' ? str(b.text) : (b.items ?? []).map((i) => (b.kind === 'lista' && i.ok ? `${i.t} ✓` : i.t)).join(', ') })).filter((p) => p.a)
const ofMore = (m: MomentMore): { parts: LogPart[]; tags: string[] } => ({ parts: m.intencao ? [{ q: 'Intenção', a: m.intencao }] : [], tags: [m.antes && `cheguei ${m.antes.toLowerCase()}`, m.depois && `saí ${m.depois.toLowerCase()}`, ...m.usei].filter(Boolean) })
const WHAT: Record<SpiritRecord['kind'], string> = { realizacao: 'Prática', ano: 'Celebração', tiragem: 'Tiragem', sonho: 'Sonho' }

function partsOf(r: SpiritRecord): LogPart[] {
  if (r.kind === 'sonho') return ofSheet([...dreamAsks(r), ...dreamSays(r)])
  if (r.kind === 'ano') return ofSheet([...planOf(r).filter((b) => b.kind === 'texto'), ...howOf(r)])
  const own = RECORD_TEXTS[r.kind].map(([k, q]) => ({ q, a: str(r.data[k]) })).filter((p) => p.a)
  const page = r.kind === 'tiragem' && Array.isArray(r.data.texto) ? blocksToPlain(r.data.texto as NoteBlock[]).trim() : ''
  return page ? [...own, { q: 'Anotações', a: page }] : own
}

/** Tudo o que ela fez, do mais antigo para o mais novo. O que está só marcado para fazer não entra. */
export function logEntries(records: SpiritRecord[], free: SpiritualConnection[], byId: Map<string, SpiritNode>): LogEntry[] {
  return [
    ...records.flatMap((r): LogEntry[] => {
      if (r.deletedAt || !r.date || (!r.done && (r.kind === 'realizacao' || r.kind === 'ano'))) return []
      const node = byId.get(r.nodeId ?? '')
      const more = ofMore(moreOfRecord(r.data))
      return [{
        id: r.id, date: r.date, time: r.time ?? '', title: r.title || node?.title || WHAT[r.kind], what: WHAT[r.kind], area: r.area ?? (node ? areaOfBook(node.book) : null), node, rec: r, photos: r.photos,
        parts: [...more.parts.filter((p) => r.kind === 'realizacao' && p.a), ...partsOf(r)],
        tags: r.kind === 'realizacao' ? [...new Set([...more.tags, ...r.materials.map((m) => m.name)])] : [],
        cards: r.cards.flatMap((c) => { const n = byId.get(c.cardId ?? ''); return n ? [{ node: n, position: c.position, note: str(c.note), reversed: !!c.reversed }] : [] }),
      }]
    }),
    ...free.filter((c) => !c.deletedAt).map((c): LogEntry => {
      const m = unpackMoment(c.extraNotes)
      const more = ofMore(m)
      return { id: c.id, date: c.date, time: c.time ?? '', title: c.title || c.type, what: 'Conexão espiritual', area: null, free: c, photos: [], cards: [], tags: more.tags, parts: [...more.parts, ...[{ q: 'Como foi', a: str(c.notes) }, { q: 'Observações', a: m.notes }].filter((p) => p.a)] }
    }),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
}

/** Os dias que têm alguma coisa, em ordem. */
export const logDays = (list: LogEntry[]) => [...new Set(list.map((e) => e.date))]

/** Procura pelo nome, pelo que ela escreveu, pelas cartas, pela Lua do dia e pela data (28/12, 28/12/2026, 28 de dezembro, dezembro). */
export function logMatches(e: LogEntry, q: string): boolean {
  const [y, m, d] = e.date.split('-') as [string, string, string]
  const long = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${e.date}T12:00:00Z`))
  return matchesQuery([e.title, e.what, ...e.tags, ...e.parts.map((p) => p.a), ...e.cards.flatMap((c) => [c.node.title, c.position, c.note]), moonDay(e.date).name, `${d}/${m}/${y}`, `${Number(d)}/${Number(m)}/${y}`, long, dateFriendly(e.date)].join(' '), q)
}
