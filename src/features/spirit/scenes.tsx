import type { SpiritNode } from '@/domain/entities'
import { celebMeta } from '@/domain/spirit'
import { Photo } from '../explore/PhotoField'

/** Os desenhos animados dos Sabás e dos Esbás (`public/cenas`), com a cor de cada folha. */
const SABA: Record<string, [string, string]> = { Lughnasadh: ['lughnasadh', '#a8662f'], Mabon: ['mabon', '#a04e38'], Samhain: ['samhain', '#5a3365'], Yule: ['yule', '#3c4f8c'], Imbolc: ['imbolc', '#6f74b4'], Ostara: ['ostara', '#4c9099'], Beltane: ['beltane', '#9c3f70'], Litha: ['litha', '#c0703a'] }
const ESBA: [string, string][] = [['lua-do-feno', '#4d4a86'], ['lua-do-milho', '#8a4a68'], ['lua-da-colheita', '#a0503e'], ['lua-do-sangue', '#8a2430'], ['lua-escura', '#3b356e'], ['lua-do-carvalho', '#35546b'], ['lua-do-lobo', '#3b5590'], ['lua-da-tempestade', '#3f4c78'], ['lua-do-arado', '#66608e'], ['lua-dos-graos', '#3f6e6b'], ['lua-da-lebre', '#94507f'], ['lua-dos-prados', '#6a6cae']]
export const sceneOf = (n: SpiritNode) => {
  const [kind, name] = (n.builtinKey ?? '').split(':').slice(-2)
  return kind === 'saba' ? SABA[name!] : kind === 'esba' ? ESBA[(celebMeta(n).month ?? 1) - 1] : undefined
}
export const sceneColor = (n: SpiritNode) => n.color ?? sceneOf(n)?.[1] ?? '#6b4c9a'

/** A foto dela, o desenho da celebração ou, numa data nova, só a cor. */
export function Scene({ n }: { n: SpiritNode }) {
  const s = sceneOf(n)
  const art = s ? <img className="scene" src={`/cenas/${s[0]}.svg`} alt="" loading="lazy" decoding="async" /> : <span className="scene is-plain" style={{ background: `linear-gradient(145deg, ${sceneColor(n)}, #221540)` }} />
  return n.image ? <Photo src={n.image} alt="" className="scene" fallback={art} /> : art
}
