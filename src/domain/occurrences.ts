import type { EpisodeChange, EpisodeMed, EpisodeNote, EpisodeTrend, HealthEpisode, HealthSituation, SituationField } from './entities'

/**
 * Saúde › Ocorrências: as contas dos episódios de uma situação (duração, gastos com remédios, comparação).
 * O app só organiza o que ela anota: nada aqui dá diagnóstico nem diz a causa.
 */

/** Os sinais de alerta: marcar qualquer um mostra o aviso para procurar atendimento médico. */
export const ALERT_SIGNS = ['Falta de ar', 'Inchaço no rosto, lábios ou garganta', 'Febre alta (38,5 °C ou mais)', 'Dor muito forte', 'Vermelhidão que se espalha rápido', 'Pus ou secreção', 'Tontura ou desmaio'] as const
export const ALERT_TEXT = 'Você marcou um sinal de alerta. Procure atendimento médico logo (pronto-socorro ou seu médico). O app só organiza o que você anota: não dá diagnóstico.'

/** As duas situações que ela pediu, só com o nome e os campos próprios (sem datas nem detalhes inventados). */
export const INITIAL_SITUATIONS: Pick<HealthSituation, 'name' | 'description' | 'color' | 'fields'>[] = [
  {
    name: 'Bartolinite',
    description: null,
    color: '#c2577a',
    fields: [
      { id: 'lado', label: 'Lado', type: 'opcao', options: ['Esquerdo', 'Direito', 'Os dois'] },
      { id: 'procedimento', label: 'Precisou de drenagem ou procedimento?', type: 'sim_nao' },
      { id: 'qual', label: 'Qual procedimento', type: 'texto' },
    ],
  },
  {
    name: 'Inchaço intenso após picadas de mosquitos',
    description: null,
    color: '#d08a2e',
    fields: [
      { id: 'regioes', label: 'Regiões afetadas', type: 'lista' },
      { id: 'picadas', label: 'Quantas picadas (aprox.)', type: 'numero' },
      { id: 'onde', label: 'Onde estava', type: 'texto' },
      { id: 'melhora', label: 'Tempo até melhorar', type: 'texto' },
    ],
  },
]

const day = (iso: string) => Date.parse(`${iso}T12:00:00Z`)
export const daysBetween = (a: string, b: string) => Math.round((day(b) - day(a)) / 86400000) + 1

/** Quantos dias durou (com o fim) ou está durando (até hoje). */
export function episodeDays(ep: Pick<HealthEpisode, 'startDate' | 'endDate'>, today: string) {
  const end = ep.endDate ?? today
  return { days: Math.max(1, daysBetween(ep.startDate, end < ep.startDate ? ep.startDate : end)), ongoing: !ep.endDate }
}

/** Quantos dias tomou o remédio (com início e fim; sem fim, até o fim do episódio ou hoje). */
export function medDays(m: Pick<EpisodeMed, 'start' | 'end'>, ep: Pick<HealthEpisode, 'endDate'>, today: string) {
  if (!m.start) return null
  const end = m.end ?? ep.endDate ?? today
  return end < m.start ? 1 : daysBetween(m.start, end)
}

/** O valor de um remédio: o gasto de Finanças (se tiver), senão o anotado. */
export const medCost = (m: Pick<EpisodeMed, 'cost' | 'expenseId'>, amountOf: (id: string) => number | null) => (m.expenseId ? (amountOf(m.expenseId) ?? m.cost ?? 0) : (m.cost ?? 0))

export function episodeCost(ep: Pick<HealthEpisode, 'meds'>, amountOf: (id: string) => number | null) {
  return ep.meds.reduce((n, m) => n + medCost(m, amountOf), 0)
}

/** Os episódios de uma situação, do mais recente para o mais antigo, e o resumo (quantos, média de dias, total gasto). */
export function situationSummary(episodes: HealthEpisode[], situationId: string, today: string, amountOf: (id: string) => number | null) {
  const list = episodes.filter((e) => !e.deletedAt && e.situationId === situationId).sort((a, b) => b.startDate.localeCompare(a.startDate))
  const closed = list.filter((e) => e.endDate)
  const avgDays = closed.length ? closed.reduce((n, e) => n + episodeDays(e, today).days, 0) / closed.length : null
  const rated = list.filter((e) => e.intensity != null)
  return {
    list,
    count: list.length,
    ongoing: list.filter((e) => !e.endDate).length,
    avgDays,
    avgIntensity: rated.length ? rated.reduce((n, e) => n + (e.intensity ?? 0), 0) / rated.length : null,
    total: list.reduce((n, e) => n + episodeCost(e, amountOf), 0),
    last: list[0] ?? null,
  }
}

/** “Da última vez”: o episódio anterior a este (pela data de início) e o que ela usou. */
export function previousEpisode(episodes: HealthEpisode[], ep: Pick<HealthEpisode, 'id' | 'situationId' | 'startDate'>) {
  return episodes.filter((e) => !e.deletedAt && e.situationId === ep.situationId && e.id !== ep.id && e.startDate <= ep.startDate).sort((a, b) => b.startDate.localeCompare(a.startDate))[0] ?? null
}

/** O valor de um campo próprio, em texto (para cartões, comparação e o resumo para o médico). */
export function fieldText(f: SituationField, v: unknown): string | null {
  if (v == null || v === '') return null
  if (f.type === 'sim_nao') return v === true ? 'Sim' : v === false ? 'Não' : null
  if (Array.isArray(v)) return v.length ? v.join(', ') : null
  return String(v)
}

/** O que ajudou num episódio: os remédios que fizeram efeito (ou ajudaram um pouco). */
export const whatHelped = (ep: Pick<HealthEpisode, 'meds'>) => ep.meds.filter((m) => m.effect === 'sim' || m.effect === 'parcial').map((m) => m.name)

/* ---------- O acompanhamento do dia a dia (22/12) ---------- */

export const TREND_LABELS: Record<EpisodeTrend, string> = { melhor: 'Melhor', igual: 'Igual', pior: 'Pior' }
export const CHANGE_LABELS: Record<EpisodeChange, string> = { comecei: 'Comecei um remédio', troquei: 'Troquei um remédio', parei: 'Parei um remédio', outro: 'Outro tratamento' }
export const CHANGE_SHORT: Record<EpisodeChange, string> = { comecei: 'Comecei', troquei: 'Troquei', parei: 'Parei', outro: 'Tratamento' }

/** O episódio em andamento da situação (o mais recente sem fim), se houver. */
export const ongoingEpisode = (episodes: HealthEpisode[], situationId: string) =>
  episodes.filter((e) => !e.deletedAt && e.situationId === situationId && !e.endDate).sort((a, b) => b.startDate.localeCompare(a.startDate))[0] ?? null

/** Em que dia do episódio cai uma data (o primeiro dia é o 1). */
export const dayOfEpisode = (ep: Pick<HealthEpisode, 'startDate'>, date: string) => Math.max(1, daysBetween(ep.startDate, date))

/** Os dias anotados, do mais novo para o mais velho, com o número do dia. */
export const notesByDay = (ep: Pick<HealthEpisode, 'startDate' | 'evolution'>) =>
  [...ep.evolution].sort((a, b) => b.date.localeCompare(a.date)).map((n) => ({ ...n, day: dayOfEpisode(ep, n.date) }))

/** A curva da intensidade: um ponto por dia anotado (o começo usa a intensidade do episódio, se o dia 1 não foi anotado). */
export function intensityCurve(ep: Pick<HealthEpisode, 'startDate' | 'evolution' | 'intensity'>): { day: number; value: number }[] {
  const pts = new Map<number, number>()
  if (ep.intensity != null) pts.set(1, ep.intensity)
  for (const n of [...ep.evolution].sort((a, b) => a.date.localeCompare(b.date))) if (n.intensity != null) pts.set(dayOfEpisode(ep, n.date), n.intensity)
  return [...pts.entries()].sort((a, b) => a[0] - b[0]).map(([day, value]) => ({ day, value }))
}

/** A intensidade num dia do episódio: a do dia ou, se não anotou, a última antes dele. */
export function intensityOnDay(ep: Pick<HealthEpisode, 'startDate' | 'evolution' | 'intensity'>, day: number): number | null {
  let v: number | null = null
  for (const p of intensityCurve(ep)) if (p.day <= day) v = p.value
  return v
}

/**
 * O ritmo comparado com a última vez, no mesmo dia do episódio: quanto a intensidade caiu desde o começo.
 * Só compara o que ela anotou (sem as duas pontas, não diz nada).
 */
export function paceVsLast(cur: Pick<HealthEpisode, 'startDate' | 'evolution' | 'intensity'>, prev: Pick<HealthEpisode, 'startDate' | 'evolution' | 'intensity'>, day: number) {
  const now = intensityOnDay(cur, day)
  const before = intensityOnDay(prev, day)
  if (now == null || before == null) return null
  const pace: 'mais rapido' | 'parecido' | 'mais devagar' = now < before - 1 ? 'mais rapido' : now > before + 1 ? 'mais devagar' : 'parecido'
  return { now, before, pace }
}

/** O ritmo de um episódio inteiro (para a tabela de comparar): a queda média por dia, da primeira à última anotação. */
export function dropPerDay(ep: Pick<HealthEpisode, 'startDate' | 'evolution' | 'intensity'>): number | null {
  const c = intensityCurve(ep)
  if (c.length < 2) return null
  const a = c[0]!, b = c[c.length - 1]!
  return (a.value - b.value) / Math.max(1, b.day - a.day)
}

/** As mudanças (remédio ou tratamento) anotadas nos dias, em ordem. */
export const changesOf = (ep: Pick<HealthEpisode, 'startDate' | 'evolution'>) =>
  [...ep.evolution].filter((n): n is EpisodeNote & { change: EpisodeChange } => !!n.change).sort((a, b) => a.date.localeCompare(b.date)).map((n) => `dia ${dayOfEpisode(ep, n.date)}: ${CHANGE_SHORT[n.change].toLowerCase()}${n.changeWhat ? ` ${n.changeWhat}` : ''}`)
