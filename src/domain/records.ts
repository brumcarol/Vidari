import { create } from 'zustand'
import type { CheckItemKind, CheckRecord, RoutineBlock } from './entities'
import type { LinkType } from './links'
import { addDaysISO } from '@/lib/format'

/** O que ela quer registrar ao concluir (20/12). */
export const RECORD_FIELDS = ['comentario', 'ligar', 'foto', 'cor', 'numero'] as const
export type RecordField = (typeof RECORD_FIELDS)[number]
export const RECORD_FIELD_LABELS: Record<RecordField, string> = { comentario: 'Comentário', ligar: 'Uma coisa do app', foto: 'Foto', cor: 'Cor', numero: 'Número' }
export const RECORD_FIELD_HINTS: Record<RecordField, string> = {
  comentario: 'o que achou, como foi',
  ligar: 'ex.: o livro que leu, o produto que usou',
  foto: 'ex.: a unha pronta',
  cor: 'ex.: a cor do esmalte',
  numero: 'ex.: páginas lidas, minutos',
}

export type RecordSpec = {
  fields: RecordField[]
  /** tipo da coisa ligada (livro, produto…); vazio = qualquer coisa */
  refType?: LinkType | null
  /** a coisa de sempre (ex.: o livro que está lendo): já vem escolhida */
  refId?: string | null
  /** unidade do número (páginas, minutos…) */
  unit?: string | null
}
export const EMPTY_SPEC: RecordSpec = { fields: [] }
export const hasSpec = (s: RecordSpec | null | undefined): s is RecordSpec => !!s && s.fields.length > 0

/** Dono do modelo de registro: o cuidado de Beleza e a tarefa da Casa valem para a atividade da rotina deles. */
export type SpecOwner = { kind: CheckItemKind | 'beleza' | 'casa'; id: string }
export const specKey = (o: SpecOwner) => `registro:${o.kind}:${o.id}`
export function specOwnerOf(kind: CheckItemKind, id: string, blocks?: RoutineBlock[]): SpecOwner {
  if (kind === 'routine') {
    const b = blocks?.find((x) => x.id === id)
    if (b?.beautyTaskId) return { kind: 'beleza', id: b.beautyTaskId }
    if (b?.houseTaskId) return { kind: 'casa', id: b.houseTaskId }
  }
  return { kind, id }
}

/** Sugestão pelo nome (ela muda como quiser). */
export function suggestSpec(title: string): RecordSpec | null {
  const t = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  if (/\b(ler|leitura|capitulo|livro)/.test(t)) return { fields: ['ligar', 'comentario', 'numero'], refType: 'livro', unit: 'páginas' }
  if (/\b(unha|esmalte|manicure)/.test(t)) return { fields: ['foto', 'cor', 'comentario'], refType: 'produto' }
  if (/\b(cabelo|hidrata|skin|pele|maquiagem|make)/.test(t)) return { fields: ['ligar', 'foto', 'comentario'], refType: 'produto' }
  if (/\b(assistir|filme|serie|episodio)/.test(t)) return { fields: ['ligar', 'comentario'], refType: 'titulo' }
  if (/\b(treino|correr|caminhada|yoga|academia|musculacao|exercicio)/.test(t)) return { fields: ['numero', 'comentario'], unit: 'minutos' }
  if (/\b(estudar|estudo|ingles|frances|italiano|espanhol|idioma|aula)/.test(t)) return { fields: ['ligar', 'numero', 'comentario'], refType: 'estudo', unit: 'minutos' }
  if (/\b(musica|ouvir|album|piano|violao|cantar)/.test(t)) return { fields: ['ligar', 'comentario'] }
  if (/\b(escrever|diario|poema)/.test(t)) return { fields: ['comentario'] }
  return null
}

/** Pedido de registro: aberto depois de marcar algo como feito (em qualquer página). */
export type RecordAsk = { kind: CheckItemKind; id: string; date: string }
export const useRecordAsk = create<{ ask: RecordAsk | null; open: (a: RecordAsk) => void; close: () => void }>((set) => ({
  ask: null,
  open: (ask) => set({ ask }),
  close: () => set({ ask: null }),
}))
export const askRecord = (a: RecordAsk) => useRecordAsk.getState().open(a)

/* ---------- Histórico ---------- */
export const recordsOf = (all: CheckRecord[], kind: CheckItemKind, id: string) =>
  all.filter((r) => !r.deletedAt && r.itemKind === kind && r.itemId === id).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))

export type Period = 'dia' | 'semana' | 'mes'
/** Os dias do período que contém `date` (semana de domingo a sábado; mês inteiro). */
export function periodDays(period: Period, date: string): string[] {
  if (period === 'dia') return [date]
  if (period === 'semana') {
    const wd = new Date(date + 'T12:00:00Z').getUTCDay()
    const start = addDaysISO(date, -wd)
    return Array.from({ length: 7 }, (_, i) => addDaysISO(start, i))
  }
  const [y, m] = date.split('-').map(Number) as [number, number]
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return Array.from({ length: n }, (_, i) => `${y}-${String(m).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`)
}
export function shiftPeriod(period: Period, date: string, dir: 1 | -1): string {
  if (period === 'dia') return addDaysISO(date, dir)
  if (period === 'semana') return addDaysISO(date, 7 * dir)
  const [y, m] = date.split('-').map(Number) as [number, number]
  const d = new Date(Date.UTC(y, m - 1 + dir, 1))
  return d.toISOString().slice(0, 10)
}

/** Resumo de um período: quantos registros, em quantos dias, soma do número, as coisas ligadas (com quantas vezes) e as cores. */
export function summarize(records: CheckRecord[], days: string[]) {
  const set = new Set(days)
  const list = records.filter((r) => set.has(r.date))
  const refs = new Map<string, { type: string; id: string; count: number; last: string }>()
  for (const r of list) {
    if (!r.refType || !r.refId) continue
    const k = `${r.refType}:${r.refId}`
    const cur = refs.get(k)
    if (cur) {
      cur.count++
      if (r.date > cur.last) cur.last = r.date
    } else refs.set(k, { type: r.refType, id: r.refId, count: 1, last: r.date })
  }
  const colors = [...new Map(list.filter((r) => r.color).map((r) => [r.color!.toLowerCase(), { hex: r.color!, name: r.colorName ?? null }])).values()]
  const amounts = list.filter((r) => typeof r.amount === 'number')
  return {
    list,
    count: list.length,
    days: new Set(list.map((r) => r.date)).size,
    total: amounts.length ? amounts.reduce((s, r) => s + (r.amount ?? 0), 0) : null,
    refs: [...refs.values()].sort((a, b) => b.count - a.count || b.last.localeCompare(a.last)),
    colors,
    photos: list.flatMap((r) => r.photos),
  }
}
