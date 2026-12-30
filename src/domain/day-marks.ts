import { toISODateInTZ } from '@/lib/format'
import type { BeautyProduct, BeautyUse, BodyCheckin, Book, CalendarEvent, FinBill, FinExpense, FinIncome, FitLog, FoodItem, FoodMeal, HealthEpisode, HealthItem, HealthVaccine, HealthSituation, Hobby, JournalDay, JournalPage, Place, PlaceItem, Poem, ReadingEntry, ShopList, SpiritualConnection, TherapyEntry, TherapySession, Title, WardrobeLook, WardrobePlan, WishlistItem } from './entities'
import { eventsOn } from './day'

/**
 * Tudo o que cada dia teve ou tem, juntado das outras páginas (28/12): look, diários, filmes, leitura, hobbies, treino, contas…
 * Nada é copiado: é só a leitura do que já existe em cada lugar. Vira os iconezinhos do Calendário e a parte “Também neste dia”.
 */
export type MarkKind =
  | 'look' | 'diario' | 'terapeutico' | 'filme' | 'serie' | 'leitura' | 'hobby' | 'treino' | 'lugar' | 'provei' | 'mercado' | 'consulta' | 'vacina' | 'saude'
  | 'conta' | 'entrada' | 'gasto' | 'estudo' | 'poema' | 'beleza' | 'refeicao' | 'medidas' | 'encomenda' | 'espiritual'

/** O nome, o ícone e a cor de cada um, na ordem em que aparecem no dia. */
export const MARKS: Record<MarkKind, { label: string; icon: string; color: string }> = {
  consulta: { label: 'Saúde', icon: 'stethoscope', color: '#b8860b' },
  mercado: { label: 'Mercado', icon: 'shopping-basket', color: '#3f8f6b' },
  look: { label: 'Look', icon: 'shirt', color: '#b04a78' },
  diario: { label: 'Diário', icon: 'notebook-pen', color: '#6b4ea0' },
  terapeutico: { label: 'Diário terapêutico', icon: 'heart-handshake', color: '#8a5bb5' },
  leitura: { label: 'Leitura', icon: 'book-open', color: '#7a5338' },
  filme: { label: 'Filme', icon: 'clapperboard', color: '#a8433f' },
  serie: { label: 'Série', icon: 'tv', color: '#3b6fb0' },
  hobby: { label: 'Hobby', icon: 'palette', color: '#c2643c' },
  treino: { label: 'Treino', icon: 'dumbbell', color: '#c0392b' },
  lugar: { label: 'Lugar', icon: 'map-pin', color: '#2e8b57' },
  provei: { label: 'Provei', icon: 'cake-slice', color: '#c9709b' },
  estudo: { label: 'Estudo', icon: 'graduation-cap', color: '#4778d0' },
  poema: { label: 'Poema', icon: 'feather', color: '#7d5fa8' },
  espiritual: { label: 'Espiritualidade', icon: 'moon-star', color: '#5a4b9a' },
  beleza: { label: 'Beleza', icon: 'sparkles', color: '#d0679d' },
  refeicao: { label: 'Refeições', icon: 'utensils', color: '#5f8f3f' },
  encomenda: { label: 'Encomenda', icon: 'package', color: '#8a6a4a' },
  conta: { label: 'Conta', icon: 'receipt-text', color: '#2f7f79' },
  entrada: { label: 'Entrada', icon: 'banknote', color: '#2e8b57' },
  gasto: { label: 'Gasto', icon: 'wallet', color: '#6f7a3a' },
  vacina: { label: 'Vacina', icon: 'syringe', color: '#b5533c' },
  saude: { label: 'Ocorrência', icon: 'activity', color: '#b5533c' },
  medidas: { label: 'Medidas', icon: 'ruler', color: '#4f7f9a' },
}
export const MARK_ORDER = Object.keys(MARKS) as MarkKind[]

/** `open`: a paginazinha da coisa; `to`: o endereço, quando a página dela é outra. */
export interface MarkEntry { title: string; note?: string; open?: { tipo: string; id: string; aba?: string }; to?: { to: string; search?: Record<string, unknown>; params?: Record<string, string> } }
export interface DayMark { kind: MarkKind; items: MarkEntry[] }

export interface MarkSources {
  looks: WardrobeLook[]; plans: WardrobePlan[]; journalDays: JournalDay[]; journalPages: JournalPage[]; therapy: TherapyEntry[]; sessions: TherapySession[]
  titles: Title[]; books: Book[]; readings: ReadingEntry[]; hobbies: Hobby[]; fitLogs: FitLog[]; places: Place[]; placeItems: PlaceItem[]; shopLists: ShopList[]; health: HealthItem[]; vaccines?: HealthVaccine[]
  episodes: HealthEpisode[]; situations: HealthSituation[]; bills: FinBill[]; incomes: FinIncome[]; expenses: FinExpense[]; poems: Poem[]; uses: BeautyUse[]; products: BeautyProduct[]
  meals: FoodMeal[]; foodItems: FoodItem[]; body: BodyCheckin[]; wishes: WishlistItem[]; spiritual: SpiritualConnection[]
}

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const alive = <T extends { deletedAt?: string | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt)
const hasText = (s: string | null | undefined) => !!s?.trim()
const time = (h: number | null | undefined) => (h ? (h >= 60 ? `${Math.floor(h / 60)}h${h % 60 ? String(h % 60).padStart(2, '0') : ''}` : `${h} min`) : undefined)

/** Um índice por dia com tudo o que aconteceu ou está marcado. Os compromissos que repetem (mercado, estudo) entram por `marksOn`. */
export function buildDayMarks(s: MarkSources): Map<string, DayMark[]> {
  const days = new Map<string, Map<MarkKind, MarkEntry[]>>()
  const add = (day: string | null | undefined, kind: MarkKind, entry: MarkEntry) => {
    if (!day) return
    const iso = day.slice(0, 10)
    const d = days.get(iso) ?? new Map<MarkKind, MarkEntry[]>()
    const list = d.get(kind) ?? []
    // a mesma coisa não entra duas vezes no dia (ex.: 3 episódios da mesma série somam na mesma linha)
    if (entry.open && list.some((x) => x.open?.tipo === entry.open!.tipo && x.open.id === entry.open!.id)) return
    d.set(kind, [...list, entry])
    days.set(iso, d)
  }

  const looks = new Map(s.looks.map((l) => [l.id, l]))
  for (const p of alive(s.plans)) {
    const l = p.lookId ? looks.get(p.lookId) : undefined
    if (l && !l.deletedAt) add(p.date, 'look', { title: l.name || 'Look', note: p.status === 'usado' ? 'usado' : 'planejado', open: { tipo: 'look', id: l.id } })
  }
  // o diário conta quando tem algo escrito: um dia só aberto não ganha ícone
  const pages = new Map<string, number>()
  for (const p of alive(s.journalPages)) if (hasText(p.plain) || hasText(p.title)) pages.set(p.day, (pages.get(p.day) ?? 0) + 1)
  const wrote = new Map<string, string | null>()
  for (const d of alive(s.journalDays)) if (hasText(d.title) || hasText(d.freeText) || Object.keys(d.answers ?? {}).length) wrote.set(d.day, d.title?.trim() || null)
  for (const day of new Set([...pages.keys(), ...wrote.keys()])) add(day, 'diario', { title: wrote.get(day) || 'Diário escrito', note: pages.get(day) ? `${pages.get(day)} ${pages.get(day) === 1 ? 'página' : 'páginas'}` : undefined, to: { to: '/palavras/meu-diario/dia', search: { d: day } } })
  // o conteúdo do terapêutico não aparece no Calendário: só que ela escreveu
  const inner = new Map<string, number>()
  const count = (day: string | null | undefined) => day && inner.set(day, (inner.get(day) ?? 0) + 1)
  for (const e of alive(s.therapy)) count(e.day ?? toISODateInTZ(new Date(e.at)))
  for (const x of alive(s.sessions)) count(x.completedAt ? toISODateInTZ(new Date(x.completedAt)) : null)
  for (const [day, n] of inner) add(day, 'terapeutico', { title: n === 1 ? '1 registro' : `${n} registros`, to: { to: '/palavras/diario' } })

  for (const t of alive(s.titles)) {
    const open = { tipo: 'titulo', id: t.id }
    if (t.kind === 'serie') {
      const by = new Map<string, number>()
      for (const se of t.seasons ?? []) for (const e of se.episodes ?? []) if (e.watched && e.watchedOn) by.set(e.watchedOn, (by.get(e.watchedOn) ?? 0) + 1)
      for (const [day, n] of by) add(day, 'serie', { title: t.title, note: `${n} ${n === 1 ? 'episódio' : 'episódios'}`, open })
      add(t.finishedOn, 'serie', { title: t.title, note: 'terminei', open })
    } else {
      for (const w of t.watchLog ?? []) add(w.date, 'filme', { title: t.title, note: w.withWhom ? `com ${w.withWhom}` : undefined, open })
      add(t.finishedOn, 'filme', { title: t.title, note: 'visto', open })
    }
  }

  const books = new Map(s.books.map((b) => [b.id, b]))
  for (const b of alive(s.books)) if (b.finishedOn) add(b.finishedOn, 'leitura', { title: b.title, note: 'terminei', open: { tipo: 'livro', id: b.id } })
  for (const r of alive(s.readings)) {
    const b = books.get(r.bookId)
    if (!b || b.deletedAt) continue
    const n = r.page != null && r.pageFrom != null ? Math.max(0, r.page - r.pageFrom) : 0
    add(r.date, 'leitura', { title: b.title, note: [n ? `${n} páginas` : null, time(r.minutes)].filter(Boolean).join(' · ') || undefined, open: { tipo: 'livro', id: b.id } })
  }
  for (const b of alive(s.books)) for (const l of b.readingLog ?? []) add(l.date, 'leitura', { title: b.title, note: `até a página ${l.page}`, open: { tipo: 'livro', id: b.id } })

  for (const h of alive(s.hobbies)) for (const l of h.journal ?? []) add(l.date, 'hobby', { title: h.name, note: time(l.minutes), open: { tipo: 'hobby', id: h.id } })
  for (const l of alive(s.fitLogs)) add(l.date, 'treino', { title: l.sessionName || 'Treino', note: ['feito', time(l.seconds ? Math.round(l.seconds / 60) : null)].filter(Boolean).join(' · '), ...(l.sessionId ? { open: { tipo: 'treino', id: l.sessionId } } : { to: { to: '/corpo/treinos' } }) })
  for (const p of alive(s.places)) {
    const open = { tipo: 'lugar', id: p.id, aba: 'visitas' }
    for (const v of p.visits ?? []) add(v.date, 'lugar', { title: p.name, note: v.withWhom ? `com ${v.withWhom}` : 'fui', open })
    if (p.status === 'visitado') add(p.visitedOn, 'lugar', { title: p.name, note: 'fui', open })
  }
  for (const i of alive(s.placeItems)) if (i.status === 'experimentei') add(i.triedOn, 'provei', { title: i.name, note: i.rating ? `nota ${String(i.rating).replace('.', ',')}` : undefined, open: { tipo: 'item', id: i.id } })

  for (const l of alive(s.shopLists)) {
    const to = { to: '/pilares/financas/compras/listas', search: { lista: l.id } }
    if (l.status === 'concluida') add(l.doneOn, 'mercado', { title: l.name, note: 'comprada', to })
    else add(l.plannedFor, 'mercado', { title: l.name, note: 'para comprar', to })
  }
  for (const h of alive(s.health)) if (h.status !== 'cancelado' && !h.eventId) add(h.date, 'consulta', { title: h.name, note: [h.time?.replace(':', 'h'), h.status === 'realizado' ? 'feito' : null].filter(Boolean).join(' · ') || undefined, open: { tipo: 'consulta', id: h.id } })
  for (const v of alive(s.vaccines ?? [])) {
    const to = { to: '/pilares/saude/remedios' }
    add(v.nextOn, 'vacina', { title: v.name, note: 'próxima dose', to })
    add(v.date, 'vacina', { title: v.name, note: v.dose || undefined, to })
  }
  const sit = new Map(s.situations.map((x) => [x.id, x.name]))
  for (const e of alive(s.episodes)) add(e.startDate, 'saude', { title: sit.get(e.situationId) ?? 'Ocorrência', note: e.intensity ? `intensidade ${e.intensity}` : undefined, open: { tipo: 'episodio', id: e.id } })

  for (const b of alive(s.bills)) add(b.dueDate, 'conta', { title: b.name, note: `${brl(b.amount)} · ${b.status === 'paga' ? 'paga' : 'vence'}`, open: { tipo: 'conta', id: b.id } })
  for (const i of alive(s.incomes)) add(i.status === 'recebido' ? (i.receivedDate ?? i.expectedDate) : i.expectedDate, 'entrada', { title: i.description, note: `${brl(i.amount)} · ${i.status === 'recebido' ? 'recebido' : 'previsto'}`, open: { tipo: 'entrada', id: i.id } })
  for (const e of alive(s.expenses)) add(e.date, 'gasto', { title: e.description, note: [brl(e.amount), (e.parcels ?? 1) > 1 ? `parcela ${e.parcel} de ${e.parcels}` : null].filter(Boolean).join(' · '), open: { tipo: 'gasto', id: e.id } })

  for (const p of alive(s.poems)) if (!p.archived) add(toISODateInTZ(new Date(p.createdAt)), 'poema', { title: p.title?.trim() || 'Sem título', note: 'escrito', to: { to: '/palavras/poemas/poema/$id', params: { id: p.id } } })
  const products = new Map(s.products.map((p) => [p.id, p]))
  for (const u of alive(s.uses)) {
    const p = products.get(u.productId)
    if (p && !p.deletedAt) add(u.date, 'beleza', { title: p.name, note: 'usei', open: { tipo: 'produto', id: p.id } })
  }
  const foods = new Map(s.foodItems.map((f) => [f.id, f.name]))
  for (const m of alive(s.meals)) if (m.title || m.items.length) add(m.day, 'refeicao', { title: m.title?.trim() || m.items.map((x) => foods.get(x.id)).filter(Boolean).join(' + ') || 'Refeição', note: m.done ? 'feita' : 'planejada', to: { to: '/corpo/alimentacao/refeicoes' } })
  for (const b of alive(s.body)) add(b.date, 'medidas', { title: b.weight ? `${String(b.weight).replace('.', ',')} kg` : 'Medidas do corpo', to: { to: '/corpo/treinos/evolucao' } })
  for (const w of alive(s.wishes)) if (w.status === 'caminho') add(w.arrivesOn, 'encomenda', { title: w.title, note: 'chega', open: { tipo: 'desejo', id: w.id } })
  for (const c of alive(s.spiritual)) add(c.date, 'espiritual', { title: c.title || c.type, note: time(c.durationMinutes), to: { to: '/pilares/espiritualidade/conexao-espiritual' } })

  const out = new Map<string, DayMark[]>()
  for (const [iso, m] of days) out.set(iso, MARK_ORDER.filter((k) => m.has(k)).map((kind) => ({ kind, items: m.get(kind)! })))
  return out
}

/** Os ícones de um dia: o que está no índice mais os compromissos de mercado e de estudo, que podem repetir. */
export function marksOn(index: Map<string, DayMark[]>, events: CalendarEvent[], iso: string): DayMark[] {
  const base = index.get(iso) ?? []
  const extra = events.filter((e) => e.kind === 'mercado' || e.kind === 'estudo')
  if (!extra.length) return base
  const by = new Map(base.map((m) => [m.kind, m.items]))
  for (const e of eventsOn(extra, iso)) {
    const kind: MarkKind = e.kind === 'mercado' ? 'mercado' : 'estudo'
    by.set(kind, [{ title: e.title, note: e.startTime ? e.startTime.slice(0, 5).replace(':', 'h') : 'marcado', open: { tipo: 'compromisso', id: e.id } }, ...(by.get(kind) ?? [])])
  }
  return MARK_ORDER.filter((k) => by.has(k)).map((kind) => ({ kind, items: by.get(kind)! }))
}

/** Os dias em que uma coisa (livro, série, hobby, lugar, receita…) apareceu, do mais novo para o mais antigo. */
export function seenDays(index: Map<string, DayMark[]>, tipo: string, id: string): string[] {
  const out: string[] = []
  for (const [day, marks] of index) if (marks.some((m) => m.items.some((x) => x.open?.tipo === tipo && x.open.id === id))) out.push(day)
  return out.sort().reverse()
}
