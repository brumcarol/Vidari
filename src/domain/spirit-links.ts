import type { SpiritBook, SpiritNode } from './entities'
import { areaOfBook } from './spirit'

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
const PAGES = new Set(['capitulo', 'pagina', 'ficha', 'pratica', 'carta', 'metodo', 'celebracao', 'propriedade'])
/** As páginas a que uma cápsula pode ser ligada. */
export const linkable = (n: SpiritNode) => PAGES.has(n.kind)
/** Ela tirou a ligação desta cápsula: nem a página de mesmo nome abre. */
export const NO_LINK = '-'

/**
 * A página que uma cápsula abre (29/12): a que ela escolheu ou, sem escolha, a de mesmo nome.
 * Vale primeiro a do próprio livro, depois a do outro livro da mesma tradição e, por fim, as outras.
 * “Terra” na propriedade “Elemento” acha “Terra” e também “Elemento Terra”.
 */
export function pageOfCapsule(nodes: SpiritNode[], label: string, at: { id?: string; book: SpiritBook; group?: string; to?: string }): SpiritNode | null {
  if (at.to === NO_LINK) return null
  const chosen = at.to ? nodes.find((n) => n.id === at.to) : undefined
  if (chosen) return chosen
  const name = fold(label)
  if (name.length < 2) return null
  const group = fold(at.group ?? '').replace(/s$/, '')
  const names = [group && `${group} ${name}`, group && `${group} de ${name}`, group && `${group} da ${name}`, group && `${group} do ${name}`, name].filter(Boolean) as string[]
  const area = areaOfBook(at.book)
  const rank = (n: SpiritNode) => (n.book === at.book ? 0 : n.book === `${area}-grimorio` ? 1 : areaOfBook(n.book) === area ? 2 : n.book.startsWith('pombagira') || n.book.startsWith('bruxaria') ? 4 : 3)
  return (
    nodes
      .filter((n) => n.id !== at.id && linkable(n) && names.includes(fold(n.title)))
      .sort((a, b) => rank(a) - rank(b) || names.indexOf(fold(a.title)) - names.indexOf(fold(b.title)) || Number(a.kind === 'capitulo') - Number(b.kind === 'capitulo'))[0] ?? null
  )
}
