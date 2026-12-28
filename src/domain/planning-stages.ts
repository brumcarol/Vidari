import { childrenOf, groupByKey, pageByKey, PAGES, type NavGroupKey, type PageDef } from '@/config/navigation'
import type { PlanCycle, TaskArea } from './entities'
import { weeksOf, type PlanPrefs, type PlanWhen } from './planning'

/**
 * O registro central das etapas do Planejamento. Para incluir uma página nova basta criá-la no menu
 * (`config/navigation.ts`): ela vira etapa sozinha, com as subpáginas dela. Aqui fica só o que é próprio de
 * cada uma: a explicação, a área das tarefas, as partes extras e o que mostrar (`planning-rows.ts`).
 */
export type StageGroup = Exclude<NavGroupKey, 'sistema'>
export type StageDef = {
  id: string
  group: StageGroup
  name: string
  help: string
  /** a página de origem (as etapas pessoais não têm) */
  page: PageDef | null
  subs: { id: string; label: string; page?: PageDef }[]
  when: PlanWhen
  area?: TaskArea
  own?: boolean
}
type Extra = { help: string; name?: string; pages?: string[]; facets?: [string, string][]; when?: PlanWhen; area?: TaskArea; skip?: string[] }
export const STAGE_EXTRAS: Record<string, Extra> = {
  inbox: { help: 'O que você anotou e ainda não tem lugar. Decida para onde vai.', area: 'inbox' },
  calendario: { help: 'Compromissos, prazos, conflitos e dias cheios.', facets: [['compromissos', 'Compromissos'], ['repetidos', 'Repetidos'], ['datas', 'Datas e prazos'], ['dias', 'Dias cheios e livres']] },
  habitos: { name: 'Hábitos e rotinas', help: 'O que continua, o que começa e o que descansa. O histórico fica guardado.', facets: [['ativos', 'Hábitos'], ['rotinas', 'Rotinas']] },
  pendencias: { help: 'Nada passa sozinho para a frente. Você decide uma por uma.', facets: [['atrasadas', 'Atrasadas'], ['prazo', 'Perto do prazo'], ['semdata', 'Sem data']], area: 'pendencias' },
  casa: { help: 'Limpeza, estoque e o que precisa de conserto.', area: 'casa' },
  metas: { help: 'O próximo passo de cada um, e o que está parado.', facets: [['metas', 'Metas'], ['projetos', 'Projetos']] },
  explorar: { help: 'Lugares para conhecer e passeios com data.' },
  inspiracoes: { help: 'Escolha o que sai do papel.', when: 'mes' },
  assistir: { help: 'O que está pela metade e o que você quer ver.' },
  hobbies: { help: 'O que praticar e quando.' },
  ouvir: { help: 'Álbuns, músicas e playlists.', when: 'mes' },
  biblioteca: { name: 'Biblioteca e gêneros', help: 'Leituras em andamento e as próximas.', pages: ['generos'] },
  avaliacoes: { help: 'O que ainda não tem avaliação. Nenhuma é obrigatória.', when: 'mes' },
  'favoritos-do-mes': { help: 'A edição do mês que termina, a mesma da página Favoritos.', when: 'mes' },
  poemas: { help: 'Rascunhos e fragmentos para continuar.', when: 'mes' },
  'diario-pessoal': { name: 'Diários', help: 'Só avisa o que está em andamento. O que você escreveu não aparece aqui.', pages: ['diario-leitura', 'diario'] },
  financas: { help: 'O previsto do período, separado do que já aconteceu.', area: 'financas', skip: ['wishlist', 'mercado'] },
  mercado: { name: 'Compras e wishlist', help: 'O que comprar, o que esperar e o que está para chegar.', pages: ['wishlist'] },
  alimentacao: { help: 'Cardápio, receitas e o que falta em casa.' },
  'saude-treinos': { help: 'Dias de treino, de descanso e as medidas.' },
  saude: { help: 'Consultas, retornos e exames que você já cadastrou.', area: 'saude' },
  estudos: { help: 'Assuntos, revisões e sessões.', area: 'estudos' },
  espiritualidade: { help: 'Práticas, datas e estudos, só se você quiser.', area: 'espiritualidade' },
  beleza: { help: 'Rotina, produtos, looks e serviços.', area: 'beleza' },
}
/** O que não é etapa: a central, a própria página e o que mora dentro de outra. */
export const NOT_STAGES = ['dashboard', 'planejamento', 'rotina']
const GROUPS: StageGroup[] = ['organizacao', 'interesses', 'palavras', 'financas', 'corpo', 'saude', 'estudos', 'espiritualidade', 'beleza']
export const groupLabel = (g: StageGroup) => groupByKey(g)?.label ?? g
export const STAGE_GROUPS = GROUPS

const inner = (key: string, skip: string[] = []): PageDef[] => childrenOf(key).filter((p) => p.stage === 'ready' && !skip.includes(p.key)).flatMap((p) => [p, ...inner(p.key)])

/** Todas as etapas do app, lidas do menu. Página em construção espera ficar pronta. */
export function appStages(pages: PageDef[] = PAGES): StageDef[] {
  const taken = new Set(Object.values(STAGE_EXTRAS).flatMap((e) => e.pages ?? []))
  const list = pages.filter((p) => p.group !== 'sistema' && p.stage === 'ready' && !p.inside && !NOT_STAGES.includes(p.key) && !taken.has(p.key) && (!p.parent || p.key in STAGE_EXTRAS))
  return list
    .map((page): StageDef => {
      const x = STAGE_EXTRAS[page.key]
      const more = (x?.pages ?? []).map(pageByKey).filter((p): p is PageDef => !!p)
      return {
        id: page.key,
        group: page.group as StageGroup,
        name: x?.name ?? page.label,
        help: x?.help ?? page.summary,
        page,
        subs: [...(x?.facets ?? []).map(([id, label]) => ({ id, label })), ...[...inner(page.key, x?.skip), ...more.flatMap((p) => [p, ...inner(p.key)])].map((p) => ({ id: p.key, label: p.label, page: p }))],
        when: x?.when ?? 'ambos',
        area: x?.area,
      }
    })
    .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group))
}

/** As etapas na ordem dela, com as pessoais e o “mês, semana ou os dois” que ela escolheu. */
export function allStages(prefs: PlanPrefs, base = appStages()): StageDef[] {
  const own = prefs.own.map((o): StageDef => ({ id: o.id, group: (GROUPS as string[]).includes(o.group) ? (o.group as StageGroup) : 'organizacao', name: o.name, help: o.help || 'Etapa sua.', page: null, subs: [], when: 'ambos', own: true }))
  const list = [...base, ...own].map((s) => ({ ...s, when: prefs.when[s.id] ?? s.when }))
  const pos = (s: StageDef) => {
    const i = prefs.order.indexOf(s.id)
    return i < 0 ? 1000 + list.indexOf(s) : i
  }
  return GROUPS.flatMap((g) => list.filter((s) => s.group === g).sort((a, b) => pos(a) - pos(b)))
}
export const activeStages = (prefs: PlanPrefs, kind: 'mes' | 'semana', base?: StageDef[]) => allStages(prefs, base).filter((s) => !prefs.off.includes(s.id) && (s.when === 'ambos' || s.when === kind))

export type PlanStep = { id: string; name: string; group: StageGroup | 'semanas'; stage?: StageDef; week?: ReturnType<typeof weeksOf>[number] }
/** Os passos de um planejamento. Concluído, ele fica com os passos daquele dia: etapa nova não reabre mês antigo. */
export function stepsOf(kind: 'mes' | 'semana', key: string, prefs: PlanPrefs, cycle?: PlanCycle): PlanStep[] {
  const live: PlanStep[] = [
    ...activeStages(prefs, kind).map((stage) => ({ id: stage.id, name: stage.name, group: stage.group, stage })),
    ...(kind === 'mes' ? weeksOf(key).map((week, i) => ({ id: `semana-${i + 1}`, name: `Semana ${i + 1}`, group: 'semanas' as const, week })) : []),
  ]
  if (!cycle?.done || !cycle.roster.length) return live
  const known = new Map([...allStages(prefs).map((stage): [string, PlanStep] => [stage.id, { id: stage.id, name: stage.name, group: stage.group, stage }]), ...live.map((s): [string, PlanStep] => [s.id, s])])
  return cycle.roster.map((r) => known.get(r.id) ?? { id: r.id, name: r.name, group: (GROUPS as string[]).includes(r.group) ? (r.group as StageGroup) : r.group === 'semanas' ? 'semanas' : 'organizacao' })
}
/** Quanto andou: conta o que foi revisado ou pulado, nunca campo preenchido. */
export function progressOf(steps: PlanStep[], cycle?: PlanCycle) {
  const n = (s: 'ok' | 'pulada') => steps.filter((x) => cycle?.steps[x.id]?.s === s).length
  const [ok, skipped] = [n('ok'), n('pulada')]
  return { ok, skipped, seen: ok + skipped, total: steps.length, left: steps.length - ok - skipped }
}
