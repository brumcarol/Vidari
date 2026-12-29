import type { StudyStatus, StudyTopic } from './entities'
import { isDone, isStarted } from './studies'

/**
 * “Quero pesquisar” (29/12): um assunto que ela viu por aí (cantoras, atores, lugares…) é um tópico de Curiosidades com a marca `info.pesquisa`.
 * O link, o assunto e os nomes para ver um por um ficam no `info`; o que ela descobrir, no caderno do tópico.
 */
export const RESEARCH_KINDS = ['Música', 'Atores', 'Filmes e séries', 'Lugares', 'História', 'Outro'] as const
export type ResearchName = { n: string; ok: boolean }
export const RESEARCH_STATES: { value: StudyStatus; label: string }[] = [
  { value: 'nao_iniciei', label: 'Quero pesquisar' },
  { value: 'em_andamento', label: 'Pesquisando' },
  { value: 'concluido', label: 'Já pesquisei' },
]
type T = Pick<StudyTopic, 'info' | 'status'>
export const isResearch = (t: Pick<StudyTopic, 'info'>) => t.info.pesquisa === '1'
/** Os 5 status dos Estudos nos 3 daqui. */
export const researchState = (t: Pick<StudyTopic, 'status'>): StudyStatus => (isDone(t.status) ? 'concluido' : isStarted(t.status) ? 'em_andamento' : 'nao_iniciei')
export const researchLabel = (t: Pick<StudyTopic, 'status'>) => RESEARCH_STATES.find((s) => s.value === researchState(t))!.label
export function researchNames(t: Pick<StudyTopic, 'info'>): ResearchName[] {
  try {
    const x: unknown = JSON.parse(t.info.nomes ?? '[]')
    return Array.isArray(x) ? x.filter((r): r is ResearchName => !!r && typeof r.n === 'string').map((r) => ({ n: r.n, ok: !!r.ok })) : []
  } catch {
    return []
  }
}
export const namesInfo = (list: ResearchName[]) => JSON.stringify(list.slice(0, 60))
/** Vários nomes de uma vez: um por linha ou separados por vírgula, sem repetir os que já estão. */
export function addNames(list: ResearchName[], text: string): ResearchName[] {
  const seen = new Set(list.map((x) => x.n.toLowerCase()))
  const out = [...list]
  for (const n of text.split(/[\n,;]/).map((s) => s.trim().slice(0, 120)).filter(Boolean)) {
    if (seen.has(n.toLowerCase())) continue
    seen.add(n.toLowerCase())
    out.push({ n, ok: false })
  }
  return out
}
/** Só abre endereço de internet de verdade. */
export const researchLink = (t: Pick<StudyTopic, 'info'>) => (/^https?:\/\/\S+$/i.test(t.info.link ?? '') ? t.info.link! : null)
/** O que está em aberto: primeiro o que ela está pesquisando, depois o que espera há mais tempo. */
export function openResearch<X extends T & Pick<StudyTopic, 'createdAt'>>(topics: X[]): X[] {
  const rank = (t: X) => (researchState(t) === 'em_andamento' ? 0 : 1)
  return topics.filter((t) => isResearch(t) && researchState(t) !== 'concluido').sort((a, b) => rank(a) - rank(b) || a.createdAt.localeCompare(b.createdAt))
}
/** “guardado hoje”, “guardado há 12 dias”. */
export function waitingLabel(createdAt: string, now = new Date()) {
  const d = new Date(createdAt)
  const n = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000)
  return n <= 0 ? 'guardado hoje' : n === 1 ? 'guardado ontem' : `guardado há ${n} dias`
}
