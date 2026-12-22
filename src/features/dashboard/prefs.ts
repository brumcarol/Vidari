import { usePreference } from '@/features/prefs/usePreference'
import { newId } from '@/lib/id'
import type { WidgetPlacement } from './types'
import { extraById, oldExtraSize } from './extra'

/**
 * Página principal: a grade, as arrumações salvas, os números do topo e os botões redondos.
 * Tudo fica na preferência `dashboard` (sem tabela nova). A arrumação antiga (`dashboard_layouts`) vira a "Principal".
 */
/** Largura em terços da página, em passos de ¼ (de ½ até 3 = a largura toda). */
export type BlockW = number
/** Altura em "andares" de 11rem; qualquer valor a partir de ⅓ (sem limite para baixo). */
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
  /** a imagem do topo: a Lua da fase de hoje, o tempo lá fora ou uma foto dela (22/12) */
  sky?: SkyImage
  skyPhoto?: string | null
  /** já ajustou a altura dos blocos a mais que estavam com o tamanho padrão antigo (13/12) */
  xfit?: boolean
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
export const DEFAULT_BLOCKS = ['rotina', 'habitos', 'pendencias', 'casa', 'beleza', 'metas', 'minicalendario', 'musica', 'pilares']

const LEGACY_W: Record<string, BlockW> = { third: 1, half: 1.5, wide: 2, full: 3 }

/** A arrumação "Principal" a partir da arrumação antiga (quais blocos, ordem e largura). */
export function fromLegacy(widgets: WidgetPlacement[] | undefined): Arrangement {
  const list = widgets?.length ? widgets.filter((w) => w.visible).map((w) => w.widgetId) : DEFAULT_BLOCKS
  return {
    id: 'principal',
    name: 'Principal',
    blocks: list.map((id) => {
      const legacy = widgets?.find((w) => w.widgetId === id)?.size
      const [w, h] = sizeFor(id)
      return { id, w: (legacy && LEGACY_W[legacy]) || w, h }
    }),
  }
}

/** Blocos a mais ainda com o tamanho padrão antigo (que ela não mexeu) passam a ter o tamanho novo, medido para o conteúdo. */
export function refitExtras(list: Arrangement[]): Arrangement[] {
  const fit = (bs: BlockPlace[]) =>
    bs.map((b) => {
      const def = extraById(b.id)
      if (!def) return b
      const [ow, oh] = oldExtraSize(b.id)
      return b.w === ow && b.h === oh ? { ...b, h: def.size[1] } : b
    })
  return list.map((a) => ({ ...a, blocks: fit(a.blocks), ...(a.phone ? { phone: fit(a.phone) } : {}) }))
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
