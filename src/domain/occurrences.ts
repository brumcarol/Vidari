import type { EpisodeMed, HealthEpisode, HealthSituation, SituationField } from './entities'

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
