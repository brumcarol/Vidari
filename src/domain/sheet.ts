import type { SpiritField, SpiritNode, SpiritRecord } from './entities'
import { newId } from '@/lib/id'

/**
 * As folhas da Espiritualidade (28/12): blocos de cápsulas, de escrever e listas de marcar, que ela renomeia, tira e acrescenta.
 * Ficam guardados em `meta` da página ou em `data` do registro do ano: nada de conteúdo pronto, só os nomes dos blocos.
 */
export type SheetItem = { id: string; t: string; ok?: boolean; /** a cor que ela pôs na cápsula */ c?: string; /** a página que a cápsula abre */ to?: string }
export type SheetBlock = { id: string; title: string; icon?: string; kind: 'caps' | 'texto' | 'lista'; /** ocupa a largura toda */ wide?: boolean; items?: SheetItem[]; text?: string }

const caps = (id: string, title: string, icon: string, wide?: boolean): SheetBlock => ({ id, title, icon, kind: 'caps', items: [], ...(wide ? { wide } : {}) })
const text = (id: string, title: string, icon: string, wide = true): SheetBlock => ({ id, title, icon, kind: 'texto', text: '', ...(wide ? { wide } : {}) })
const list = (id: string, title: string, icon: string): SheetBlock => ({ id, title, icon, kind: 'lista', items: [] })
export const newBlock = (kind: SheetBlock['kind'], title: string): SheetBlock => ({ id: newId().slice(0, 8), title: title.trim().slice(0, 200), kind, wide: kind === 'texto', ...(kind === 'texto' ? { text: '' } : { items: [] }) })
export const newItem = (t: string): SheetItem => ({ id: newId().slice(0, 8), t: t.trim().slice(0, 400) })

const SIG_SABA = [caps('momento', 'É o momento de', 'sparkles', true), text('deus', 'O Deus', 'sun', false), text('deusa', 'A Deusa', 'moon', false), caps('simbolos', 'Símbolos', 'shapes'), caps('cores', 'Cores', 'palette'), caps('ervas', 'Ervas', 'leaf'), caps('cristais', 'Cristais', 'gem'), caps('comidas', 'Comidas', 'cooking-pot'), caps('elemento', 'Elemento', 'flame'), caps('bom', 'Bom para', 'wand-sparkles', true)]
const SIG_ESBA = [caps('arquetipo', 'Arquétipo', 'crown'), caps('elemento', 'Elemento', 'flame'), caps('tema', 'Tema', 'sparkles'), caps('intensidade', 'Intensidade', 'sun-moon'), caps('simbolos', 'Símbolos', 'shapes'), caps('cores', 'Cores', 'palette'), caps('ervas', 'Ervas', 'leaf'), caps('cristais', 'Cristais', 'gem'), caps('comidas', 'Comidas', 'cooking-pot')]
const fromFields = (fields: SpiritField[]): SheetBlock[] => fields.filter((f) => f.value.trim() && f.type !== 'fotos').map((f) => ({ id: `campo-${f.id}`, title: f.label, kind: 'texto', wide: true, text: f.value }))

const valid = (x: unknown): x is SheetBlock[] => Array.isArray(x) && x.every((b) => b && typeof b === 'object' && typeof (b as SheetBlock).id === 'string' && typeof (b as SheetBlock).title === 'string')
/** O Significado de um Sabá ou Esbá. O que ela já tinha escrito na ficha antiga entra como blocos de texto. */
export const meaningOf = (n: SpiritNode): SheetBlock[] =>
  valid(n.meta.significado) ? n.meta.significado : [...(n.meta.group === 'esba' ? SIG_ESBA : SIG_SABA), text('palavras', 'Com as minhas palavras', 'feather'), ...fromFields(n.fields)]

const str = (x: unknown) => (typeof x === 'string' ? x : '')
/** O plano do ano: a intenção e as listas. */
export const planOf = (r: SpiritRecord | undefined): SheetBlock[] =>
  valid(r?.data.plano)
    ? r.data.plano
    : [{ ...text('intencao', 'A minha intenção', 'sparkles'), text: str(r?.data.intencao) }, { ...list('precisa', 'Lista do que preciso', 'shopping-basket'), items: (r?.materials ?? []).map((m) => ({ id: m.id, t: [m.name, m.qty].filter(Boolean).join(' · '), ok: m.have })) }, list('altar', 'O meu altar', 'gem'), list('rituais', 'Rituais e práticas', 'flame'), list('comidas', 'Comidas e bebidas', 'cooking-pot')]
export const howOf = (r: SpiritRecord | undefined): SheetBlock[] =>
  valid(r?.data.comofoi) ? r.data.comofoi : [{ ...text('relato', 'O que eu fiz', 'flame'), text: str(r?.data.relato) || str(r?.data.como) }, text('ficou', 'O que ficou em mim', 'feather'), text('sinais', 'Sinais e recados', 'sparkles')]
export const textOf = (blocks: SheetBlock[], id: string) => blocks.find((b) => b.id === id)?.text?.trim() ?? ''

/* ---------- Montar o ritual ---------- */

export type RitualStep = SheetItem & { k: 'etapa' | 'pratica'; /** o ritual ou a prática do Livro das Sombras de onde veio */ from?: string }
export const ritualOf = (r: SpiritRecord | undefined): RitualStep[] => (Array.isArray(r?.data.ritual) ? (r.data.ritual as RitualStep[]) : [])
/** As etapas escritas num ritual do Livro das Sombras: preparação, execução e encerramento, na ordem. Sem nenhuma, entra o nome dele. */
export function stepsOfRitual(n: SpiritNode): RitualStep[] {
  const lines = n.fields.filter((f) => f.type === 'lista' && !/utens[ií]lio|material/i.test(f.label)).flatMap((f) => f.value.split('\n').map((x) => x.trim()).filter(Boolean))
  return (lines.length ? lines : [n.title]).map((t) => ({ ...newItem(t), k: 'etapa', from: n.id }))
}
/** Escolher (ou tirar) um ritual ou prática: entra no fim da ordem, ou sai com tudo o que veio dele. */
export function toggleInRitual(steps: RitualStep[], n: SpiritNode, isRitual: boolean): RitualStep[] {
  if (steps.some((s) => s.from === n.id)) return steps.filter((s) => s.from !== n.id)
  return [...steps, ...(isRitual ? stepsOfRitual(n) : [{ ...newItem(n.title), k: 'pratica' as const, from: n.id }])]
}

/* ---------- Cores das cápsulas ---------- */

const COLORS: Record<string, string> = { preto: '#2a2730', laranja: '#e8853a', roxo: '#6b4c9a', lilas: '#b49ad8', vermelho: '#c23b36', verde: '#5b9a5f', dourado: '#d4a53c', ouro: '#d4a53c', branco: '#f4f2f8', amarelo: '#f2cf57', rosa: '#ee94b0', marrom: '#7d5539', vinho: '#7a2440', bordo: '#7a2440', prata: '#c5cad6', prateado: '#c5cad6', cinza: '#8b8d99', violeta: '#8a6fc0', azul: '#4f7fc0', bege: '#e2cfb0', creme: '#f3e8cf', turquesa: '#3fa7a5', coral: '#ee7f6a' }
/** “verde escuro” → um verde mais fechado; o que não é cor fica sem bolinha. */
export function colorOfWord(t: string): string | null {
  const w = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().split(/\s+/)
  const base = COLORS[w[0]!] ?? (w[0] ? COLORS[w[0].replace(/a$/, 'o')] : undefined)
  if (!base || w.length > 2) return null
  if (!w[1]) return base
  const mix = /^escur/.test(w[1]) ? 0 : /^(clar|suave|pastel)/.test(w[1]) ? 255 : null
  if (mix === null) return null
  return `#${[1, 3, 5].map((i) => Math.round(parseInt(base.slice(i, i + 2), 16) * 0.58 + mix * 0.42).toString(16).padStart(2, '0')).join('')}`
}
