import { createElement, lazy, Suspense, type ComponentType } from 'react'
import { MeuAnoLeitura } from './ano-livros'

/**
 * Os blocos da página inicial (27/12, pedido dela): os 12 da prévia, que começam ligados, e o Meu ano em livros.
 * `of`: a página do bloco (cor e símbolo). `size`: largura × altura (altura 0 = a do conteúdo).
 */
export interface ExtraDef {
  id: string
  label: string
  of: string
  size: [number, number]
  component: ComponentType
}

/** O código dos 12 blocos baixa num arquivo só, na primeira vez que a página inicial abre. */
const load = () => import('./inicio')
const home = (name: keyof Awaited<ReturnType<typeof load>>): ComponentType => {
  const C = lazy(() => load().then((m) => ({ default: m[name] })))
  return () => createElement(Suspense, { fallback: null }, createElement(C))
}
/** Os blocos de rotina (28/12): todos o mesmo desenho do bloco Rotina. */
const area = (name: 'BeautyWidget' | 'TrainingWidget' | 'SpiritWidget'): ComponentType => {
  const C = lazy(() => import('../widgets/RoutineWidget').then((m) => ({ default: m[name] })))
  return () => createElement(Suspense, { fallback: null }, createElement(C))
}
const x = (id: string, of: string, label: string, component: ComponentType, size: [number, number] = [1, 0]): ExtraDef => ({ id: `x:${id}`, of, label, component, size })

export const EXTRA_BLOCKS: ExtraDef[] = [
  x('beleza-hoje', 'beleza', 'Beleza', area('BeautyWidget')),
  x('acabando', 'casa-estoque', 'Acabando no estoque', home('AcabandoNoEstoque')),
  x('lendo', 'biblioteca', 'Lendo agora', home('Lendo')),
  x('treinos', 'saude-treinos', 'Treinos', area('TrainingWidget')),
  x('contas', 'financas', 'Próximas contas', home('ProximasContas')),
  x('estante-mes', 'biblioteca', 'Minha estante do mês', home('EstanteDoMes')),
  x('estudos', 'estudos', 'Estudos de hoje', home('EstudosDeHoje')),
  x('serie', 'assistir-series', 'Continue a série', home('ContinueSerie')),
  x('poema', 'poemas', 'Continuar escrevendo', home('ContinuarPoema')),
  x('espiritualidade', 'espiritualidade', 'Espiritualidade', area('SpiritWidget')),
  x('filme', 'assistir-filmes', 'Continue o filme', home('ContinueFilme')),
  x('escrever', 'diario-pessoal', 'Escrever hoje', home('EscreverHoje')),
  x('ano-leitura', 'biblioteca', 'Meu ano em livros', MeuAnoLeitura),
]
export const extraById = (id: string) => EXTRA_BLOCKS.find((b) => b.id === id)
/** Os 12 que começam ligados, na ordem da página. */
export const HOME_BLOCKS = EXTRA_BLOCKS.filter((b) => b.id !== 'x:ano-leitura').map((b) => b.id)
