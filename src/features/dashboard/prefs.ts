import { usePreference } from '@/features/prefs/usePreference'
import { newId } from '@/lib/id'
import { extraById, HOME_BLOCKS, MERGED } from './extra'

/**
 * Página principal: a grade, as arrumações salvas, os números do topo e os botões redondos.
 * Tudo fica na preferência `dashboard` (sem tabela nova). Em 27/12 a "Principal" passou a ter os 12 blocos novos (ver `home27`).
 */
/** Largura em terços da página, em passos de ¼ (de ½ até 3 = a largura toda). */
export type BlockW = number
/** Altura em "andares" de 11rem; qualquer valor a partir de ⅓ (sem limite para baixo). 0 = a altura do conteúdo. */
export type BlockH = number
export const W_STEP = 0.25
export const W_MIN = 0.5
export const W_MAX = 3
export const H_MIN = 4 / 11
export type BlockMode = 'lista' | 'numero'

export type SkyImage = 'lua' | 'tempo' | 'foto'

export interface BlockPlace {
  id: string
  w: BlockW
  h: BlockH
  collapsed?: boolean
  mode?: BlockMode
  /** fundo do bloco: nada, 'pagina' (cor da página) ou uma cor */
  tint?: string | null
}

/** Quando a arrumação aparece sozinha: de uma hora a outra (pode virar a noite) e/ou em certos dias (0 = domingo). */
export interface ArrangementWhen {
  from?: number
  to?: number
  days?: number[]
}

export interface Arrangement {
  id: string
  name: string
  when?: ArrangementWhen | null
  blocks: BlockPlace[]
  /** arrumação própria do celular (quando ela liga "Arrumação própria no celular") */
  phone?: BlockPlace[] | null
}

export type FabSide = 'direita' | 'esquerda'

export interface DashPrefs extends Record<string, unknown> {
  arrangements: Arrangement[]
  /** a escolhida à mão (quando "Trocar sozinho" está desligado ou nenhuma bate com a hora) */
  active: string
  auto: boolean
  phoneOwn: boolean
  /** quais números aparecem no topo, na ordem (null = os de sempre) */
  counters: string[] | null
  fabs: string[]
  fabSide: FabSide
  fabSize: 'p' | 'm'
  doneMode: 'somem' | 'riscadas'
  showGreeting: boolean
  showMoon: boolean
  /** a imagem do topo: a paisagem viva (hora, tempo e Lua juntos; “lua” e “tempo” viraram uma só em 28/12) ou uma foto dela */
  sky?: SkyImage
  skyPhoto?: string | null
  /** já está com os blocos de 27/12 (os 12 novos ligados na Principal) */
  home27?: boolean
  /** “Continuar” no lugar de Lendo, Série, Filme e Poema, e o “Neste dia” (28/12) */
  home28?: boolean
  /** já recebeu o bloco “Memórias que voltam” (28/12): se ela tirar, não volta */
  mem28?: boolean
  /** já recebeu o bloco “Quero pesquisar” (29/12): se ela tirar, não volta */
  pesq29?: boolean
}

export const DASH_PREFS: DashPrefs = { arrangements: [], active: 'principal', auto: true, phoneOwn: false, counters: null, fabs: [], fabSide: 'direita', fabSize: 'm', doneMode: 'riscadas', showGreeting: true, showMoon: true }

/** Tamanho padrão de cada bloco pronto (o resto entra com 1 × 1). */
export const DEFAULT_SIZES: Record<string, [BlockW, BlockH]> = {
  rotina: [1.5, 2],
  habitos: [1.5, 1],
  pendencias: [1.5, 2],
  casa: [1, 2],
  beleza: [1, 2],
  metas: [1, 2],
  minicalendario: [1, 2],
  musica: [1, 2],
  pilares: [3, 2],
  inbox: [1, 2],
}
export const sizeFor = (id: string): [BlockW, BlockH] => DEFAULT_SIZES[id] ?? extraById(id)?.size ?? [1, 1]
export const DEFAULT_BLOCKS = HOME_BLOCKS
const homePlaces = (): BlockPlace[] => HOME_BLOCKS.map((id) => ({ id, w: sizeFor(id)[0], h: sizeFor(id)[1] }))

/** Na arrumação que ela já tinha, o “Continuar” entra no lugar do primeiro dos quatro que ele juntou; o “Neste dia” entra no fim da Principal. */
export function join28(a: Arrangement): Arrangement {
  const swap = (list: BlockPlace[]): BlockPlace[] => {
    const first = list.findIndex((b) => MERGED.includes(b.id))
    const next = first < 0 || list.some((b) => b.id === 'x:continuar') ? list : list.map((b, i) => (i === first ? { id: 'x:continuar', w: 3, h: 0 } : b))
    const out = next.filter((b) => !MERGED.includes(b.id))
    return a.id === 'principal' && first >= 0 && !out.some((b) => b.id === 'x:neste-dia') ? [...out, { id: 'x:neste-dia', w: 1, h: 0 }] : out
  }
  return { ...a, blocks: swap(a.blocks), ...(a.phone ? { phone: swap(a.phone) } : {}) }
}

/** O bloco “Memórias que voltam” entra no fim da Principal que ela já tinha, uma vez só. */
export function addMemories(a: Arrangement): Arrangement {
  const add = (list: BlockPlace[]): BlockPlace[] => (list.some((b) => b.id === 'x:memorias') ? list : [...list, { id: 'x:memorias', w: 3, h: 0 }])
  return a.id === 'principal' ? { ...a, blocks: add(a.blocks), ...(a.phone ? { phone: add(a.phone) } : {}) } : a
}

/** O bloco “Quero pesquisar” entra depois do de Estudos (ou no fim) da Principal que ela já tinha, uma vez só. */
export function addResearch(a: Arrangement): Arrangement {
  const add = (list: BlockPlace[]): BlockPlace[] => {
    if (list.some((b) => b.id === 'x:pesquisar')) return list
    const at = list.findIndex((b) => b.id === 'x:estudos')
    const cut = at < 0 ? list.length : at + 1
    return [...list.slice(0, cut), { id: 'x:pesquisar', w: 1, h: 0 }, ...list.slice(cut)]
  }
  return a.id === 'principal' ? { ...a, blocks: add(a.blocks), ...(a.phone ? { phone: add(a.phone) } : {}) } : a
}

/**
 * As arrumações que valem. Até ela mexer na página nova, a "Principal" tem os 12 blocos aprovados em 27/12;
 * as outras arrumações que ela tinha salvo continuam na lista, para escolher à mão.
 */
export function homeArrangements(prefs: Pick<DashPrefs, 'arrangements' | 'home27' | 'home28' | 'mem28' | 'pesq29'>): Arrangement[] {
  if (prefs.home27 && prefs.arrangements.length) {
    const list = prefs.home28 ? prefs.arrangements : prefs.arrangements.map(join28)
    const old = prefs.mem28 ? list : list.map(addMemories)
    return prefs.pesq29 ? old : old.map(addResearch)
  }
  const main: Arrangement = { id: 'principal', name: 'Principal', blocks: homePlaces() }
  return [main, ...prefs.arrangements.filter((a) => a.id !== 'principal')]
}

/** A arrumação que vale agora: com "Trocar sozinho", a primeira cujo horário/dia bate; senão a escolhida. */
export function pickArrangement(list: Arrangement[], active: string, auto: boolean, now: Date): Arrangement {
  if (auto) {
    const hour = now.getHours()
    const day = now.getDay()
    const hit = list.find((a) => a.when && matchesWhen(a.when, hour, day))
    if (hit) return hit
  }
  return list.find((a) => a.id === active) ?? list[0]!
}

export function matchesWhen(w: ArrangementWhen, hour: number, day: number) {
  if (w.days?.length && !w.days.includes(day)) return false
  if (w.from == null || w.to == null) return !!w.days?.length
  return w.from <= w.to ? hour >= w.from && hour < w.to : hour >= w.from || hour < w.to
}

export function describeWhen(w: ArrangementWhen | null | undefined) {
  if (!w) return 'quando você escolher'
  const DAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
  const parts: string[] = []
  if (w.from != null && w.to != null) parts.push(`${w.from}h às ${w.to}h`)
  if (w.days?.length) {
    const d = w.days[0]!
    parts.push(w.days.length === 1 ? `${d === 0 || d === 6 ? 'aos' : 'às'} ${DAYS[d]}s` : w.days.map((x) => DAYS[x]).join(', '))
  }
  return parts.join(' · ') || 'quando você escolher'
}

/** Sugestões para o "Salvar a arrumação de agora". */
export const WHEN_PRESETS: { name: string; when: ArrangementWhen }[] = [
  { name: 'Manhã', when: { from: 5, to: 12 } },
  { name: 'Tarde', when: { from: 12, to: 18 } },
  { name: 'Noite', when: { from: 18, to: 5 } },
  { name: 'Domingo', when: { days: [0] } },
]

export const newArrangement = (name: string, blocks: BlockPlace[], when: ArrangementWhen | null): Arrangement => ({ id: newId(), name, when, blocks: blocks.map((b) => ({ ...b })) })

export const useDashPrefs = () => usePreference<DashPrefs>('dashboard', DASH_PREFS)

/** Até 4 botões redondos. */
export const MAX_FABS = 4
