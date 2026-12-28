import type { CollectionMap, CollectionName } from '@/data/collections'
import type { PeekKind } from '@/features/item/peek'
import { addDaysISO, dayMonth, formatCurrency, weekdayOfISO } from '@/lib/format'
import { occursOn } from '@/lib/recurrence'
import { currentPack, daysBetween, isNearEnd, productStats } from './beauty'
import { calendarItemsOn, type CalendarData, type CalendarItem } from './calendar'
import type { CalendarEvent, HouseTask, Review, ReviewTarget, StudyArea, Task } from './entities'
import { billStatus, incomeStatus } from './finance'
import { fmtQty, stockState } from './food'
import { describeHabit } from './habits'
import { blockOfTask, houseLate, lateLabel, type LinkKey } from './house'
import { HEALTH_STATUS_LABELS, healthGroup, isOverdue } from './health'
import { isOpen } from './hooks'
import { clashes, FULL_DAY, type PlanPeriod, type SnapItem } from './planning'
import { describeRoutineFull } from './routine'
import { celebrationsOn, RECORD_LABEL } from './spirit'
import { statusPatch as studyPatch } from './studies'
import { describeRepeat, isLate, isRecurring, nextOccurrence } from './tasks'
import { statusPatch, toWrite } from './watch'

/** As coleções que o Planejamento lê. Nada é copiado: cada linha é o registro original. */
export const PLAN_COLLECTIONS = ['tasks', 'events', 'habits', 'habit_logs', 'routine_blocks', 'routine_logs', 'house_tasks', 'house_rooms', 'goals', 'projects', 'places', 'place_items', 'inspirations', 'titles', 'franchises', 'reviews', 'hobbies', 'music_albums', 'music_links', 'books', 'sagas', 'genres', 'poems', 'poem_fragments', 'therapy_sessions', 'journal_pages', 'journal_days', 'fin_bills', 'fin_incomes', 'fin_expenses', 'fin_reserves', 'fin_investments', 'shop_items', 'shop_lists', 'wishlist_items', 'food_items', 'food_meals', 'fit_sessions', 'fit_logs', 'body_checkins', 'health_items', 'study_topics', 'study_materials', 'spirit_nodes', 'spirit_records', 'beauty_products', 'beauty_packs', 'beauty_uses', 'beauty_tasks', 'wardrobe_plans', 'wardrobe_looks', 'visual_panels'] as const satisfies readonly CollectionName[]
export type PlanCollection = (typeof PLAN_COLLECTIONS)[number]
export type PlanData = { [K in PlanCollection]: CollectionMap[K][] } & {
  cal: CalendarData
  today: string
  goalInfo: Record<string, string>
  /** é do grupo Casa no estoque (limpeza, banheiro, lavanderia…) */
  isHome: (id: string) => boolean
  budget: number | null
}

/** O que dá para fazer com a linha: mudar o próprio registro (`patch`) ou abrir algo do app (`run`). */
export type PlanAct = { label: string; done?: string; patch?: Record<string, unknown>; run?: 'organizar' | 'compromisso' | 'projeto' | 'data' | 'escolher' | 'prioridade' | 'comprar' | 'agendar' | 'visita' | 'editar' | 'abrir' | 'feita' | 'excluir'; field?: string; extra?: Record<string, unknown> }
export type PlanSec = 'decidir' | 'periodo' | 'aberto'
export type PlanRow = {
  key: string
  c: PlanCollection
  id: string
  title: string
  info: string
  sec: PlanSec
  sub?: string
  tipo?: PeekKind
  date?: string
  /** abre por aqui quando não tem paginazinha */
  to?: { to: string; search?: Record<string, string> }
  acts: PlanAct[]
}
const pick: PlanAct = { label: 'Quero neste período', done: 'Escolhido', run: 'escolher' }
const edit: PlanAct = { label: 'Editar', run: 'editar' }
const open: PlanAct = { label: 'Abrir', run: 'abrir' }
const plan: PlanAct = { label: 'Pôr no Calendário', done: 'No Calendário', run: 'agendar' }
const alive = <T extends { deletedAt?: string | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt)
const has = (iso: string | null | undefined, p: PlanPeriod) => !!iso && iso >= p.from && iso <= p.to
const join = (...xs: (string | null | undefined | false | 0)[]) => xs.filter(Boolean).join(', ')
const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`
const late = (d: string) => `atrasada desde ${dayMonth(d)}`
export const daysOf = (p: PlanPeriod) => Array.from({ length: daysBetween(p.from, p.to) + 1 }, (_, i) => addDaysISO(p.from, i))

/** Cada dia com o que está marcado (sem as coisas de todo dia, que não são decisão). */
export function agendaOf(d: PlanData, p: PlanPeriod): { iso: string; items: CalendarItem[] }[] {
  return daysOf(p).map((iso) => ({ iso, items: calendarItemsOn(d.cal, iso, 'semana').filter((i) => !i.everyday && i.kind !== 'plan') }))
}
export const snapOf = (d: PlanData, p: PlanPeriod): SnapItem[] =>
  agendaOf(d, p).flatMap(({ iso, items }) => items.filter((i) => ['event', 'task', 'care', 'spirit', 'workout'].includes(i.kind)).map((i) => ({ k: i.key, t: i.title.slice(0, 400), d: iso, s: i.start ?? '' }))).slice(0, 600)

/** A próxima vez que um compromisso cai a partir de um dia (até um ano à frente). */
function nextEvent(e: CalendarEvent, from: string): string | null {
  if (!e.recurrence) return e.date >= from ? e.date : null
  for (let d = e.date > from ? e.date : from, i = 0; i <= 366; i++, d = addDaysISO(d, 1)) if (occursOn(e, d)) return d
  return null
}
const TASK_ACTS: PlanAct[] = [
  { label: 'Feita', done: 'Feita', run: 'feita' },
  { label: 'Outro dia', run: 'data', field: 'dueDate' },
  { label: 'É prioridade', done: 'Virou prioridade', patch: { priority: 'alta' } },
  { label: 'Vira projeto', done: 'Virou projeto', run: 'projeto' },
  { label: 'Arquivar', done: 'Arquivada', patch: { status: 'cancelado' } },
  edit,
]
function taskRows(d: PlanData, p: PlanPeriod, keep: (t: Task) => boolean, sub?: (s: 'atrasadas' | 'prazo' | 'semdata') => string): PlanRow[] {
  return alive(d.tasks)
    .filter((t) => t.area !== 'inbox' && isOpen(t) && keep(t))
    .flatMap((t): PlanRow[] => {
      const base = { key: `t:${t.id}`, c: 'tasks' as const, id: t.id, title: t.title, tipo: 'tarefa' as const, acts: isRecurring(t) ? [edit] : TASK_ACTS }
      if (isLate(t, d.today)) return [{ ...base, info: late(t.dueDate!), date: t.dueDate!, sec: 'decidir', sub: sub?.('atrasadas') }]
      const next = isRecurring(t) ? nextOccurrence(t, p.from) : (t.dueDate ?? null)
      if (!next) return [{ ...base, info: 'sem data', sec: p.kind === 'mes' ? 'decidir' : 'aberto', sub: sub?.('semdata') }]
      if (next > p.to) return []
      return [{ ...base, info: join(next < p.from ? `vence em ${dayMonth(next)}` : fullDay(next), t.dueTime, describeRepeat(t)), date: next, sec: isRecurring(t) ? 'periodo' : next < p.from ? 'decidir' : 'periodo', sub: sub?.('prazo') }]
    })
    .sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'))
}
const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
export const fullDay = (iso: string) => `${WD[weekdayOfISO(iso)]}, ${dayMonth(iso)}`

/** Os cuidados de Casa e Beleza: os sem dia marcado e os que passaram sem check. */
function careRows(d: PlanData, list: HouseTask[], key: LinkKey, sub: string): PlanRow[] {
  const blocks = alive(d.routine_blocks)
  const [c, tipo] = key === 'houseTaskId' ? (['house_tasks', 'casa'] as const) : (['beauty_tasks', 'beleza'] as const)
  const lates = houseLate(list, blocks, d.routine_logs, d.today, key)
  return list.flatMap((t): PlanRow[] => {
    const b = blockOfTask(blocks, t.id, key)
    const l = lates.find((x) => x.task.id === t.id)
    const row = { key: `${key}:${t.id}`, c, id: t.id, title: t.title, tipo, sub, acts: [edit] }
    if (!b) return [{ ...row, info: 'ainda não está na rotina', sec: 'aberto' }]
    if (l) return [{ ...row, info: `passou sem check, ${lateLabel(l)}`, sec: 'decidir' }]
    return t.frequency === 'diario' ? [] : [{ ...row, info: describeRoutineFull(b), sec: 'periodo' }]
  })
}
const stockRows = (d: PlanData, home: boolean, sub: string): PlanRow[] =>
  alive(d.food_items)
    .filter((i) => (i.kind === 'ingrediente' || i.kind === 'produto') && d.isHome(i.id) === home && ['acabando', 'acabou'].includes(stockState(i)))
    .map((i) => {
      const listed = d.shop_items.some((s) => !s.deletedAt && s.itemId === i.id && s.status !== 'comprado' && s.status !== 'cancelado')
      return { key: `s:${i.id}`, c: 'food_items', id: i.id, title: i.name, info: join(stockState(i) === 'acabou' ? 'acabou' : `restam ${fmtQty(i.stock, i.unit)}`, listed && 'já está na lista'), sec: listed ? 'periodo' : 'decidir', sub, to: { to: home ? '/casa/estoque' : '/corpo/alimentacao/estoque' }, acts: listed ? [open] : [{ label: 'Pôr na lista', done: 'Na lista', run: 'comprar' }, open] }
    })

const reviewed = (reviews: Review[], type: ReviewTarget, id: string) => reviews.some((r) => !r.deletedAt && r.targetType === type && r.targetId === id && (r.status === 'feita' || !!r.rating))
function toReview(d: PlanData, sub: (k: 'filme' | 'livro' | 'lugar') => string | undefined, since?: string): PlanRow[] {
  const recent = (iso: string | null | undefined) => !since || (!!iso && iso >= since)
  const act: PlanAct[] = [{ label: 'Avaliar', run: 'abrir' }]
  return [
    ...alive(d.titles).filter((t) => t.status === 'finalizado' && recent(t.finishedOn) && !reviewed(d.reviews, t.kind, t.id)).map((t): PlanRow => ({ key: `av:${t.id}`, c: 'titles', id: t.id, title: t.title, info: join('visto', t.finishedOn && `em ${dayMonth(t.finishedOn)}`, 'sem avaliação'), sec: 'decidir', sub: sub('filme'), tipo: 'titulo', acts: act })),
    ...alive(d.books).filter((b) => b.status === 'lido' && recent(b.finishedOn) && !reviewed(d.reviews, 'livro', b.id)).map((b): PlanRow => ({ key: `av:${b.id}`, c: 'books', id: b.id, title: b.title, info: join('lido', b.finishedOn && `em ${dayMonth(b.finishedOn)}`, 'sem avaliação'), sec: 'decidir', sub: sub('livro'), tipo: 'livro', acts: act })),
    ...alive(d.places).filter((x) => x.status === 'visitado' && recent(x.visitedOn) && !x.rating).map((x): PlanRow => ({ key: `av:${x.id}`, c: 'places', id: x.id, title: x.name, info: join('visitado', x.visitedOn && `em ${dayMonth(x.visitedOn)}`, 'sem avaliação'), sec: 'decidir', sub: sub('lugar'), tipo: 'lugar', acts: act })),
  ]
}
const STUDY_PAGE: Record<StudyArea, string> = { idiomas: 'estudos-idiomas', pessoais: 'estudos-pessoais', curiosidades: 'estudos-curiosidades', paises: 'estudos-paises' }

type Maker = (d: PlanData, p: PlanPeriod) => PlanRow[]
/** O que cada etapa mostra. Uma página nova sem entrada aqui continua valendo: aparece com a explicação, as subpáginas e a agenda dela. */
export const STAGE_ROWS: Record<string, Maker> = {
  inbox: (d) =>
    alive(d.tasks)
      .filter((t) => t.area === 'inbox' && isOpen(t))
      .map((t) => ({ key: `t:${t.id}`, c: 'tasks', id: t.id, title: t.title, info: `anotado em ${dayMonth(t.createdAt.slice(0, 10))}`, sec: 'decidir', to: { to: '/caixa-de-entrada' }, acts: [{ label: 'Dar um lugar', run: 'organizar' }, { label: 'Vira compromisso', run: 'compromisso' }, { label: 'Vira projeto', done: 'Virou projeto', run: 'projeto' }, { label: 'Arquivar', done: 'Arquivado', patch: { status: 'cancelado' } }, { label: 'Excluir', done: 'Excluído', run: 'excluir' }] })),
  calendario: (d, p) => {
    const agenda = agendaOf(d, p)
    const rows: PlanRow[] = []
    for (const { iso, items } of agenda) {
      for (const [a, b] of clashes(items)) {
        const move = [a, b].find((i) => i.kind === 'event' || i.kind === 'task')
        if (move) rows.push({ key: `cf:${iso}:${a.key}:${b.key}`, c: move.kind === 'event' ? 'events' : 'tasks', id: move.id, title: `${a.title} e ${b.title}`, info: `${fullDay(iso)}, às ${b.start}`, sec: 'decidir', sub: 'compromissos', tipo: move.kind === 'event' ? 'compromisso' : 'tarefa', date: iso, acts: [{ label: `Mudar ${move.title}`, run: 'editar' }] })
      }
      if (items.length >= FULL_DAY) rows.push({ key: `cheio:${iso}`, c: 'events', id: iso, title: fullDay(iso), info: `dia cheio, ${items.length} coisas marcadas`, sec: 'decidir', sub: 'dias', to: { to: '/calendario', search: { visao: 'dia', data: iso } }, acts: [{ label: 'Ver o dia', run: 'abrir' }] })
    }
    for (const e of alive(d.events)) {
      const next = nextEvent(e, p.from)
      if (next && next <= p.to) rows.push({ key: `e:${e.id}`, c: 'events', id: e.id, title: e.title, info: join(fullDay(next), !e.allDay && e.startTime, describeRepeat({ recurrence: e.recurrence, dueDate: e.date })), date: next, sec: 'periodo', sub: e.recurrence ? 'repetidos' : 'compromissos', tipo: 'compromisso', acts: e.recurrence ? [edit] : [edit, { label: 'Outro dia', run: 'data', field: 'date' }] })
    }
    rows.push(...taskRows(d, p, (t) => !!t.dueDate).filter((r) => r.sec === 'periodo').map((r) => ({ ...r, sub: 'datas' })))
    for (const b of alive(d.fin_bills)) if (has(b.dueDate, p) && b.status !== 'paga') rows.push({ key: `b:${b.id}`, c: 'fin_bills', id: b.id, title: b.name, info: join(fullDay(b.dueDate), 'conta'), date: b.dueDate, sec: 'periodo', sub: 'datas', tipo: 'conta', acts: [edit] })
    const free = agenda.filter((x) => !x.items.length).map((x) => x.iso)
    if (free.length) rows.push({ key: 'livres', c: 'events', id: 'livres', title: n(free.length, 'dia livre', 'dias livres'), info: p.kind === 'semana' ? free.map(fullDay).join('; ') : free.map((x) => Number(x.slice(8))).join(', '), sec: 'aberto', sub: 'dias', acts: [] })
    return rows.sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'))
  },
  habitos: (d) => {
    const from = addDaysISO(d.today, -27)
    return [
      ...alive(d.habits).map((h): PlanRow => {
        const base = { key: `h:${h.id}`, c: 'habits' as const, id: h.id, title: h.name, sub: 'ativos', tipo: 'habito' as const }
        if (h.archived) return { ...base, info: 'descansando', sec: 'aberto', acts: [{ label: 'Voltar com ele', done: 'De volta', patch: { archived: false } }] }
        const start = h.createdAt.slice(0, 10) > from ? h.createdAt.slice(0, 10) : from
        const days = Math.max(1, daysBetween(start, d.today) + 1)
        const done = new Set(d.habit_logs.filter((l) => !l.deletedAt && l.habitId === h.id && l.done && l.date >= start && l.date <= d.today).map((l) => l.date)).size
        const asked = h.frequency === 'mensal' ? (h.target ?? 1) : Math.round(((h.weekdays.length || (h.frequency === 'semanal' ? (h.target ?? 1) : 7)) / 7) * days)
        const hard = days >= 14 && asked > 0 && done / asked < 0.5
        return { ...base, info: join(describeHabit(h), `${n(done, 'dia feito', 'dias feitos')} nos últimos ${days}`, hard && 'foi difícil'), sec: hard ? 'decidir' : 'periodo', acts: [{ label: 'Manter', done: 'Continua', patch: {} }, { label: 'Mudar os dias', run: 'editar' }, { label: 'Pausar ou encerrar', done: 'Descansando', patch: { archived: true } }] }
      }),
      ...alive(d.routine_blocks).filter((b) => !b.houseTaskId && !b.beautyTaskId && !b.onlyDate).map((b): PlanRow => ({ key: `r:${b.id}`, c: 'routine_blocks', id: b.id, title: b.title, info: join(describeRoutineFull(b), b.startTime), sec: 'periodo', sub: 'rotinas', tipo: 'atividade', acts: [edit] })),
    ]
  },
  pendencias: (d, p) => taskRows(d, p, () => true, (s) => s),
  casa: (d, p) => [
    ...stockRows(d, true, 'casa-estoque'),
    ...careRows(d, alive(d.house_tasks), 'houseTaskId', 'casa-rotina'),
    ...taskRows(d, p, (t) => t.area === 'casa'),
    ...alive(d.wishlist_items).filter((w) => w.area === 'casa' && w.status !== 'comprado').map((w): PlanRow => ({ key: `w:${w.id}`, c: 'wishlist_items', id: w.id, title: w.title, info: join('desejo da casa', w.price != null && formatCurrency(w.price)), sec: 'aberto', tipo: 'desejo', acts: [pick, edit] })),
  ],
  metas: (d, p) => [
    ...alive(d.projects).filter((x) => x.status !== 'concluido' && x.status !== 'cancelado').map((x): PlanRow => {
      const tasks = alive(d.tasks).filter((t) => t.projectId === x.id)
      const moved = [x.updatedAt, ...tasks.flatMap((t) => [t.updatedAt, t.completedAt ?? ''])].sort().pop()!.slice(0, 10)
      const still = daysBetween(moved, d.today)
      const next = tasks.filter(isOpen).sort((a, b) => (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9') || a.position - b.position)[0]
      const stuck = x.status !== 'pausado' && (still >= 21 || !next)
      return { key: `p:${x.id}`, c: 'projects', id: x.id, title: x.title, info: join(x.status === 'pausado' && 'em pausa', next ? `próximo passo: ${next.title}` : 'sem próximo passo', still >= 21 && `sem mudança há ${still} dias`, x.dueDate && `prazo ${dayMonth(x.dueDate)}`), sec: stuck ? 'decidir' : x.status === 'pausado' ? 'aberto' : 'periodo', sub: 'projetos', tipo: 'projeto', acts: [{ label: 'É prioridade', done: 'Nas prioridades', run: 'prioridade' }, edit, x.status === 'pausado' ? { label: 'Retomar', done: 'Retomado', patch: { status: 'em_andamento' } } : { label: 'Pausar', done: 'Em pausa', patch: { status: 'pausado' } }] }
    }),
    ...alive(d.goals).filter((g) => g.status !== 'cancelado' && (g.status !== 'concluido' || (g.updatedAt.slice(0, 10) >= addDaysISO(p.from, -31)))).map((g): PlanRow => ({ key: `g:${g.id}`, c: 'goals', id: g.id, title: g.title, info: join(g.status === 'concluido' ? 'concluída' : g.status === 'pausado' ? 'em pausa' : d.goalInfo[g.id], g.targetDate && `até ${dayMonth(g.targetDate)}`), sec: g.status === 'pausado' || g.status === 'concluido' ? 'aberto' : has(g.targetDate, p) || (!!g.targetDate && g.targetDate < d.today) ? 'decidir' : 'periodo', sub: 'metas', tipo: 'meta', acts: g.status === 'concluido' ? [edit] : [{ label: 'É prioridade', done: 'Nas prioridades', run: 'prioridade' }, { label: 'Atualizar', run: 'abrir' }, edit, g.status === 'pausado' ? { label: 'Retomar', done: 'Retomada', patch: { status: 'em_andamento' } } : { label: 'Pausar', done: 'Em pausa', patch: { status: 'pausado' } }] })),
    ...taskRows(d, p, (t) => t.area === 'projetos').map((r) => ({ ...r, sub: 'projetos' })),
  ],
  explorar: (d, p) => [
    ...alive(d.places).filter((x) => x.status !== 'visitado').map((x): PlanRow => {
      const ev = d.events.find((e) => e.id === x.visitEventId && !e.deletedAt)
      return { key: `l:${x.id}`, c: 'places', id: x.id, title: x.name, info: join(x.kind, x.city, ev ? `visita em ${dayMonth(ev.date)}` : 'quero conhecer'), date: ev?.date, sec: ev && has(ev.date, p) ? 'periodo' : 'aberto', tipo: 'lugar', acts: [pick, { label: ev ? 'Mudar a visita' : 'Escolher o dia', run: 'visita' }, edit] }
    }),
    ...toReview(d, () => 'explorar-avaliacoes').filter((r) => r.c === 'places'),
  ],
  inspiracoes: (d) => alive(d.inspirations).sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt)).map((i) => ({ key: `i:${i.id}`, c: 'inspirations', id: i.id, title: i.name, info: join(i.area, i.favorite && 'favorita') || 'inspiração', sec: 'aberto', tipo: 'inspiracao', acts: [pick, { label: 'Vira projeto', done: 'Virou projeto', run: 'projeto' }, edit] })),
  assistir: (d) => [
    ...alive(d.titles).filter((t) => t.status === 'assistindo' || t.status === 'quero' || t.status === 'pausado').sort((a, b) => a.status.localeCompare(b.status)).map((t): PlanRow => ({ key: `f:${t.id}`, c: 'titles', id: t.id, title: t.title, info: join(t.kind === 'serie' ? 'série' : 'filme', { assistindo: 'pela metade', quero: 'quero ver', pausado: 'em pausa' }[t.status as 'quero']), sec: t.status === 'assistindo' ? 'periodo' : 'aberto', sub: t.kind === 'serie' ? 'assistir-series' : 'assistir-filmes', tipo: 'titulo', acts: [pick, { label: 'Terminei', done: 'Visto', patch: statusPatch(t, 'finalizado', d.today) }, { label: 'Deixei de lado', done: 'De lado', patch: statusPatch(t, 'abandonado', d.today) }, plan, open] })),
    ...toWrite(alive(d.titles), alive(d.franchises), alive(d.reviews)).slice(0, 30).map((w): PlanRow | null => {
      const t = d.titles.find((x) => x.id === w.source.id)
      return t ? { key: `av:${t.id}:${w.label}`, c: 'titles', id: t.id, title: w.label, info: 'sem avaliação', sec: 'aberto', sub: 'assistir-avaliacoes', tipo: 'titulo', acts: [{ label: 'Avaliar', run: 'abrir' }] } : null
    }).filter((x): x is PlanRow => !!x),
  ],
  hobbies: (d) => alive(d.hobbies).map((h) => ({ key: `o:${h.id}`, c: 'hobbies', id: h.id, title: h.name, info: join({ praticando: 'praticando', quero: 'quero começar', pausado: 'em pausa' }[h.status], h.lastPracticed && `última vez em ${dayMonth(h.lastPracticed)}`), sec: h.status === 'praticando' ? 'periodo' : 'aberto', tipo: 'hobby', acts: [pick, plan, h.status === 'pausado' ? { label: 'Retomar', done: 'Retomado', patch: { status: 'praticando' } } : { label: 'Pausar', done: 'Em pausa', patch: { status: 'pausado' } }, open] })),
  ouvir: (d) => [
    ...alive(d.music_albums).filter((a) => !a.rating && !reviewed(d.reviews, 'album', a.id)).map((a): PlanRow => ({ key: `m:${a.id}`, c: 'music_albums', id: a.id, title: a.title, info: join('álbum', a.artist, 'sem nota'), sec: 'aberto', sub: 'musica', tipo: 'album', acts: [pick, plan, open] })),
    ...alive(d.music_links).map((a): PlanRow => ({ key: `m:${a.id}`, c: 'music_links', id: a.id, title: a.name, info: 'playlist', sec: 'aberto', sub: 'musica', tipo: 'playlist', acts: [pick, plan, open] })),
  ],
  biblioteca: (d) => [
    ...alive(d.books).filter((b) => b.status === 'lendo' || b.status === 'quero').sort((a, b) => a.status.localeCompare(b.status)).map((b): PlanRow => ({ key: `k:${b.id}`, c: 'books', id: b.id, title: b.title, info: join(b.author, b.status === 'lendo' ? (b.pages ? `página ${b.currentPage ?? 0} de ${b.pages}` : 'lendo') : 'quero ler'), sec: b.status === 'lendo' ? 'periodo' : 'aberto', sub: 'biblioteca-livros', tipo: 'livro', acts: [pick, plan, open] })),
    ...alive(d.sagas).map((s): PlanRow => {
      const mine = alive(d.books).filter((b) => b.sagaId === s.id)
      return { key: `sg:${s.id}`, c: 'sagas', id: s.id, title: s.name, info: `saga, ${mine.filter((b) => b.status === 'lido').length} de ${s.totalBooks ?? mine.length} lidos`, sec: 'aberto', sub: 'biblioteca-sagas', tipo: 'saga', acts: [pick, open] }
    }),
    ...toReview(d, () => 'biblioteca-avaliacoes').filter((r) => r.c === 'books').map((r) => ({ ...r, sec: 'aberto' as const })),
    ...alive(d.genres).filter((g) => g.favorite).map((g): PlanRow => ({ key: `gn:${g.id}`, c: 'genres', id: g.id, title: g.name, info: 'gênero favorito', sec: 'aberto', sub: 'generos', tipo: 'genero', acts: [pick, open] })),
  ],
  poemas: (d) => [
    ...alive(d.poems).filter((x) => x.status === 'rascunho' && !x.archived).map((x): PlanRow => ({ key: `po:${x.id}`, c: 'poems', id: x.id, title: x.title?.trim() || 'Poema sem título', info: `rascunho, mexido em ${dayMonth(x.editedAt.slice(0, 10))}`, sec: 'periodo', sub: 'poemas-biblioteca', to: { to: `/palavras/poemas/poema/${x.id}` }, acts: [{ ...pick, label: 'Quero continuar' }, plan, open] })),
    ...alive(d.poem_fragments).filter((x) => x.status === 'desenvolvimento').map((x): PlanRow => ({ key: `pf:${x.id}`, c: 'poem_fragments', id: x.id, title: x.text.split('\n')[0]!.slice(0, 70), info: 'fragmento em desenvolvimento', sec: 'aberto', sub: 'poemas-fragmentos', to: { to: '/palavras/poemas/fragmentos' }, acts: [{ ...pick, label: 'Quero continuar' }, open] })),
  ],
  avaliacoes: (d, p) => {
    const since = addDaysISO(p.from, -62)
    return [
      ...toReview(d, () => undefined, since),
      ...alive(d.reviews).filter((r) => r.status === 'rascunho').map((r): PlanRow => ({ key: `rv:${r.id}`, c: 'reviews', id: r.id, title: 'Avaliação começada', info: `rascunho de ${dayMonth(r.createdAt.slice(0, 10))}`, sec: 'aberto', to: { to: `/ver/avaliacao/${r.id}` }, acts: [{ label: 'Continuar', run: 'abrir' }] })),
      ...alive(d.reviews).filter((r) => r.status === 'feita' && (r.finishedOn ?? r.createdAt.slice(0, 10)) >= addDaysISO(p.from, -31) && (r.finishedOn ?? r.createdAt.slice(0, 10)) < p.from).map((r): PlanRow => ({ key: `rv:${r.id}`, c: 'reviews', id: r.id, title: nameOf(d, r), info: join('avaliado', r.rating && `nota ${String(r.rating).replace('.', ',')}`), sec: 'periodo', to: { to: `/ver/avaliacao/${r.id}` }, acts: [open] })),
    ]
  },
  // privado: só quantas coisas estão abertas, nunca o título nem o texto
  'diario-pessoal': (d) => {
    const therapy = alive(d.therapy_sessions).filter((s) => s.status === 'andamento').length
    const pages = [...alive(d.journal_pages), ...alive(d.journal_days)].filter((x) => x.updatedAt.slice(0, 10) >= addDaysISO(d.today, -30)).length
    const reading = alive(d.books).filter((b) => b.status === 'lendo').length
    const row = (id: string, title: string, info: string, sub: string, to: string): PlanRow => ({ key: `d:${id}`, c: 'journal_pages', id, title, info, sec: 'periodo', sub, to: { to }, acts: [open, plan] })
    return [
      ...(therapy ? [row('terapeutico', 'Diário terapêutico', `${n(therapy, 'capítulo em andamento', 'capítulos em andamento')}, conteúdo guardado`, 'diario', '/palavras/diario')] : []),
      ...(pages ? [row('diario', 'Diário', `${n(pages, 'página', 'páginas')} nos últimos 30 dias, conteúdo guardado`, 'diario-pessoal-dia', '/palavras/meu-diario')] : []),
      ...(reading ? [row('leitura', 'Diário de leitura', n(reading, 'livro em andamento', 'livros em andamento'), 'diario-leitura', '/palavras/diario-de-leitura')] : []),
    ]
  },
  financas: (d, p) => [
    ...alive(d.fin_bills).filter((b) => b.status !== 'paga' && b.dueDate <= p.to).map((b): PlanRow => ({ key: `b:${b.id}`, c: 'fin_bills', id: b.id, title: b.name, info: join(formatCurrency(b.amount), billStatus(b, d.today) === 'atrasada' ? late(b.dueDate) : `vence ${fullDay(b.dueDate)}`), date: b.dueDate, sec: b.dueDate < p.from ? 'decidir' : 'periodo', sub: 'financas-fixas', tipo: 'conta', acts: [{ label: 'Paga', done: 'Paga', patch: { status: 'paga', paidDate: d.today } }, { label: 'Mudar a data', run: 'data', field: 'dueDate' }, edit] })),
    ...alive(d.fin_incomes).filter((i) => i.status !== 'recebido' && i.expectedDate <= p.to).map((i): PlanRow => ({ key: `en:${i.id}`, c: 'fin_incomes', id: i.id, title: i.description, info: join(formatCurrency(i.amount), incomeStatus(i, d.today) === 'atrasado' ? `era para ${dayMonth(i.expectedDate)}` : `prevista para ${dayMonth(i.expectedDate)}`), date: i.expectedDate, sec: i.expectedDate < d.today ? 'decidir' : 'periodo', sub: 'financas-entradas', tipo: 'entrada', acts: [{ label: 'Recebida', done: 'Recebida', patch: { status: 'recebido', receivedDate: d.today } }, { label: 'Mudar a data', run: 'data', field: 'expectedDate' }, edit] })),
    ...alive(d.fin_expenses).filter((x) => has(x.date, p)).map((x): PlanRow => ({ key: `ga:${x.id}`, c: 'fin_expenses', id: x.id, title: x.description, info: join(formatCurrency(x.amount), `em ${dayMonth(x.date)}`), date: x.date, sec: 'periodo', sub: 'financas-variaveis', tipo: 'gasto', acts: [edit] })),
    ...alive(d.fin_reserves).map((r): PlanRow => ({ key: `re:${r.id}`, c: 'fin_reserves', id: r.id, title: r.name, info: join('reserva', r.goalAmount != null && `meta de ${formatCurrency(r.goalAmount)}`), sec: 'aberto', sub: 'financas-investimentos', to: { to: '/pilares/financas/investimentos-e-reservas' }, acts: [open] })),
    ...alive(d.fin_investments).filter((i) => !i.archived).map((i): PlanRow => ({ key: `iv:${i.id}`, c: 'fin_investments', id: i.id, title: i.name, info: 'investimento', sec: 'aberto', sub: 'financas-investimentos', tipo: 'investimento', acts: [open] })),
    ...alive(d.goals).filter((g) => g.pillar === 'financas' && isGoalOpen(g.status)).map((g): PlanRow => ({ key: `g:${g.id}`, c: 'goals', id: g.id, title: g.title, info: join('meta', d.goalInfo[g.id]), sec: 'aberto', tipo: 'meta', acts: [{ label: 'É prioridade', done: 'Nas prioridades', run: 'prioridade' }, open] })),
    ...taskRows(d, p, (t) => t.area === 'financas'),
  ],
  mercado: (d, p) => [
    ...alive(d.wishlist_items).filter((w) => w.status !== 'comprado').map((w): PlanRow => {
      const coming = w.status === 'caminho'
      const when = w.arrivesOn ?? w.plannedFor
      return { key: `w:${w.id}`, c: 'wishlist_items', id: w.id, title: w.title, info: join(coming ? 'a caminho' : 'na wishlist', w.arrivesOn && `chega em ${dayMonth(w.arrivesOn)}`, !coming && w.plannedFor && `planejado para ${dayMonth(w.plannedFor)}`, w.price != null && formatCurrency(w.price)), sec: coming && !!w.arrivesOn && w.arrivesOn < d.today ? 'decidir' : coming || has(when, p) ? 'periodo' : 'aberto', sub: 'wishlist', tipo: 'desejo', acts: [...(coming ? [] : [pick, { label: 'Marcar para', run: 'data' as const, field: 'plannedFor' }]), edit] }
    }),
    ...alive(d.shop_items).filter((s) => s.status === 'pendente' || s.status === 'selecionado').map((s): PlanRow => ({ key: `sh:${s.id}`, c: 'shop_items', id: s.id, title: s.name, info: join(s.kind === 'mercado' ? 'mercado' : 'compra', s.qty != null && fmtQty(s.qty, s.unit), s.dueDate && `até ${dayMonth(s.dueDate)}`), sec: 'periodo', sub: s.kind === 'mercado' ? 'compras-mercado' : 'compras-gerais', to: { to: s.kind === 'mercado' ? '/pilares/financas/compras/mercado' : '/pilares/financas/compras/gerais' }, acts: [open, { label: 'Marcar para', run: 'data', field: 'dueDate' }, { label: 'Não preciso mais', done: 'Fora da lista', patch: { status: 'cancelado' } }] })),
    ...alive(d.shop_lists).filter((l) => l.status === 'aberta').map((l): PlanRow => ({ key: `sl:${l.id}`, c: 'shop_lists', id: l.id, title: l.name, info: join('lista', l.plannedFor ? `para ${fullDay(l.plannedFor)}` : 'sem dia'), date: l.plannedFor ?? undefined, sec: 'periodo', sub: 'compras-listas', to: { to: '/pilares/financas/compras/listas', search: { lista: l.id } }, acts: [{ label: 'Escolher o dia', run: 'data', field: 'plannedFor' }, open] })),
  ],
  alimentacao: (d, p) => {
    const planned = alive(d.food_meals).filter((m) => has(m.day, p) && (m.items.length || m.title))
    const rows: PlanRow[] = []
    for (let i = 0; i <= daysBetween(p.from, p.to); i += 7) {
      const from = addDaysISO(p.from, i)
      const to = [addDaysISO(from, 6), p.to].sort()[0]!
      const k = planned.filter((m) => m.day >= from && m.day <= to).length
      rows.push({ key: `ca:${from}`, c: 'food_meals', id: from, title: `Cardápio de ${dayMonth(from)} a ${dayMonth(to)}`, info: k ? n(k, 'refeição planejada', 'refeições planejadas') : 'nada planejado', sec: k ? 'periodo' : 'decidir', sub: 'alimentacao-refeicoes', to: { to: '/corpo/alimentacao/refeicoes' }, acts: [{ label: 'Abrir o cardápio', run: 'abrir' }] })
    }
    return [
      ...rows,
      ...stockRows(d, false, 'alimentacao-estoque'),
      ...alive(d.food_items).filter((f) => f.kind === 'preparo' && f.favorite).map((f): PlanRow => ({ key: `rc:${f.id}`, c: 'food_items', id: f.id, title: f.name, info: join('receita favorita', f.minutes && `${f.minutes} min`), sec: 'aberto', sub: 'alimentacao-receitas', to: { to: '/corpo/alimentacao/receitas', search: { item: f.id } }, acts: [pick, open] })),
    ]
  },
  'saude-treinos': (d) => {
    const last = alive(d.body_checkins).map((b) => b.date).sort().pop()
    const live = alive(d.fit_sessions).filter((s) => !s.archived)
    return [
      ...live.map((s): PlanRow => ({ key: `tr:${s.id}`, c: 'fit_sessions', id: s.id, title: s.name, info: s.weekdays.length ? join([...s.weekdays].sort().map((w) => WD[w]!.slice(0, 3)).join(', '), s.time) : 'sem dia na semana', sec: s.weekdays.length ? 'periodo' : 'aberto', sub: 'treinos-rotina', tipo: 'treino', acts: [{ label: 'Mudar os dias', run: 'editar' }, open] })),
      ...(live.some((s) => s.weekdays.length) ? [{ key: 'descanso', c: 'fit_sessions', id: 'descanso', title: 'Dias de descanso', info: WD.filter((_, w) => !live.some((s) => s.weekdays.includes(w))).join(', ') || 'nenhum', sec: 'aberto', sub: 'treinos-rotina', to: { to: '/corpo/treinos/montar-a-rotina' }, acts: [{ label: 'Montar a semana', run: 'abrir' }] } satisfies PlanRow] : []),
      { key: 'medidas', c: 'body_checkins', id: 'medidas', title: 'Medidas', info: last ? `último registro em ${dayMonth(last)}` : 'nenhum registro ainda', sec: 'aberto', sub: 'treinos-evolucao', to: { to: '/corpo/treinos/evolucao' }, acts: [open, plan] },
    ]
  },
  saude: (d, p) => [
    ...alive(d.health_items).flatMap((i): PlanRow[] => {
      const base = { c: 'health_items' as const, id: i.id, title: i.name, sub: 'saude-medicos', tipo: 'consulta' as const }
      const out: PlanRow[] = []
      if (healthGroup(i.status) === 'afazer' || i.status === 'agendado') out.push({ ...base, key: `c:${i.id}`, date: i.date ?? undefined, info: join(HEALTH_STATUS_LABELS[i.status].toLowerCase(), i.date && fullDay(i.date), i.date && i.time, isOverdue(i, d.today) && `prazo era ${dayMonth(i.deadline!)}`, i.estimated != null && `previsto ${formatCurrency(i.estimated)}`), sec: !i.date || i.date < d.today ? 'decidir' : 'periodo', acts: [{ label: i.date ? 'Mudar o dia' : 'Marcar um dia', run: 'data', field: 'date', extra: { status: 'agendado' } }, edit, open] })
      if (i.returnOn && i.returnOn <= p.to && i.returnOn >= addDaysISO(d.today, -90) && healthGroup(i.status) !== 'afazer' && !d.health_items.some((x) => !x.deletedAt && x.id !== i.id && x.kind === 'retorno' && x.specialty === i.specialty && (x.date ?? '9') >= i.returnOn!)) out.push({ ...base, key: `rt:${i.id}`, title: `Retorno de ${i.name}`, info: `previsto para ${dayMonth(i.returnOn)}`, sec: 'decidir', acts: [open] })
      return out
    }).filter((r) => !r.date || r.date <= p.to),
    ...taskRows(d, p, (t) => t.area === 'saude'),
  ],
  estudos: (d, p) => [
    ...taskRows(d, p, (t) => t.area === 'estudos').map((r) => ({ ...r, sub: 'estudos-calendario' })),
    ...alive(d.events).flatMap((e): PlanRow[] => {
      const next = e.studyTopicId || e.studyGroupId ? nextEvent(e, p.from) : null
      return next && next <= p.to ? [{ key: `e:${e.id}`, c: 'events', id: e.id, title: e.title, info: join(fullDay(next), e.startTime), date: next, sec: 'periodo', sub: 'estudos-calendario', tipo: 'compromisso', acts: [edit] }] : []
    }),
    ...alive(d.study_topics).filter((t) => t.status === 'em_andamento' || t.status === 'ja_iniciei' || (t.status === 'concluido' && !t.reviewed)).map((t): PlanRow => ({ key: `st:${t.id}`, c: 'study_topics', id: t.id, title: t.title, info: t.status === 'concluido' ? 'falta revisar' : join('em andamento', t.studied && !t.exercised && 'faltam os exercícios'), sec: t.status === 'concluido' ? 'aberto' : 'periodo', sub: STUDY_PAGE[t.area], tipo: 'estudo', acts: [pick, plan, t.status === 'concluido' ? { label: 'Revisei', done: 'Revisado', patch: { ...studyPatch(t, 'revisado', d.today), reviewed: true } } : { label: 'Concluí', done: 'Concluído', patch: studyPatch(t, 'concluido', d.today) }, open] })),
    ...alive(d.study_materials).filter((m) => !m.done).map((m): PlanRow => ({ key: `sm:${m.id}`, c: 'study_materials', id: m.id, title: m.title, info: 'material por ver', sec: 'aberto', sub: 'estudos-materiais', to: { to: '/pilares/estudos/materiais' }, acts: [{ label: 'Já vi', done: 'Visto', patch: { done: true } }, open] })),
  ],
  espiritualidade: (d, p) => [
    ...daysOf(p).flatMap((iso) => celebrationsOn(d.spirit_nodes, iso).map((x): PlanRow => ({ key: `ce:${x.id}`, c: 'spirit_nodes', id: x.id, title: x.title, info: fullDay(iso), date: iso, sec: 'periodo', sub: 'rota-do-ano', to: { to: `/ver/espirito/${x.id}` }, acts: [pick, plan, open] }))),
    ...alive(d.spirit_records).filter((r) => r.kind === 'realizacao' && !r.done && !!r.date && r.date <= p.to).map((r): PlanRow => ({ key: `x:${r.id}`, c: 'spirit_records', id: r.id, title: r.title || RECORD_LABEL[r.kind], info: join(fullDay(r.date!), r.time), date: r.date!, sec: r.date! < d.today ? 'decidir' : 'periodo', sub: 'calendario-espiritual', to: { to: `/ver/espirito/${r.id}` }, acts: [{ label: 'Outro dia', run: 'data', field: 'date' }, { label: 'Feita', done: 'Feita', patch: { done: true } }, open] })),
    ...alive(d.spirit_nodes).filter((x) => x.kind !== 'modelo' && (x.study === 'em_andamento' || x.study === 'revisar' || (x.favorite && x.kind !== 'celebracao'))).map((x): PlanRow => ({ key: `no:${x.id}`, c: 'spirit_nodes', id: x.id, title: x.title, info: x.study === 'em_andamento' ? 'em estudo' : x.study === 'revisar' ? 'para revisar' : 'favorita', sec: 'aberto', to: { to: `/ver/espirito/${x.id}` }, acts: [pick, plan, open] })),
    ...alive(d.routine_blocks).filter((b) => b.spiritArea || b.spiritNodeId).map((b): PlanRow => ({ key: `r:${b.id}`, c: 'routine_blocks', id: b.id, title: b.title, info: describeRoutineFull(b), sec: 'periodo', tipo: 'atividade', acts: [edit] })),
    ...taskRows(d, p, (t) => t.area === 'espiritualidade'),
  ],
  beleza: (d, p) => [
    ...alive(d.beauty_products).filter((x) => isNearEnd(x, productStats(x, d.beauty_packs.filter((k) => !k.deletedAt && k.productId === x.id), d.beauty_uses.filter((u) => !u.deletedAt && u.productId === x.id), d.today))).map((x): PlanRow => {
      const listed = d.shop_items.some((s) => !s.deletedAt && s.originId === x.id && s.status !== 'comprado' && s.status !== 'cancelado')
      return { key: `bp:${x.id}`, c: 'beauty_products', id: x.id, title: x.name, info: join('acabando', currentPack(d.beauty_packs.filter((k) => k.productId === x.id && !k.deletedAt))?.openedOn && `aberto em ${dayMonth(currentPack(d.beauty_packs.filter((k) => k.productId === x.id && !k.deletedAt))!.openedOn!)}`, listed && 'já está na lista'), sec: listed ? 'periodo' : 'decidir', sub: 'beleza-produtos', tipo: 'produto', acts: listed ? [open] : [{ label: 'Pôr na lista', done: 'Na lista', run: 'comprar' }, open] }
    }),
    ...careRows(d, alive(d.beauty_tasks) as unknown as HouseTask[], 'beautyTaskId', 'beleza-rotina'),
    ...alive(d.wardrobe_plans).filter((w) => has(w.date, p)).map((w): PlanRow => ({ key: `wp:${w.id}`, c: 'wardrobe_plans', id: w.id, title: d.wardrobe_looks.find((l) => l.id === w.lookId)?.name ?? 'Look planejado', info: fullDay(w.date), date: w.date, sec: 'periodo', sub: 'guarda-roupa', to: { to: '/pilares/beleza/guarda-roupa' }, acts: [{ label: 'Outro dia', run: 'data', field: 'date' }, open] })),
    ...alive(d.visual_panels).filter((v) => !v.archived && v.status !== 'pronto').map((v): PlanRow => ({ key: `vp:${v.id}`, c: 'visual_panels', id: v.id, title: v.name, info: 'painel em andamento', sec: 'aberto', sub: 'identidade-visual', tipo: 'painel', acts: [pick, open] })),
    ...taskRows(d, p, (t) => t.area === 'beleza'),
  ],
}
const isGoalOpen = (s: string) => s !== 'concluido' && s !== 'cancelado'
function nameOf(d: PlanData, r: Review) {
  const by = { filme: d.titles, serie: d.titles, livro: d.books, album: d.music_albums, saga: d.sagas } as Record<string, { id: string; title?: string; name?: string }[]>
  const x = by[r.targetType]?.find((y) => y.id === r.targetId)
  return x?.title ?? x?.name ?? d.places.find((y) => y.id === r.targetId)?.name ?? 'Avaliação'
}
/** As linhas de uma etapa: primeiro o que pede decisão. As pessoais e as páginas novas não têm linhas. */
export function rowsOf(stage: string, d: PlanData, p: PlanPeriod): PlanRow[] {
  const seen = new Set<string>()
  return (STAGE_ROWS[stage]?.(d, p) ?? []).filter((r) => !seen.has(r.key) && !!seen.add(r.key))
}
