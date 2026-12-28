import { lazy, Suspense } from 'react'
import type { Little } from './little'

/** Os desenhos da cabana (28/12): o código deles só baixa quando algum aparece. */
const Canvas = lazy(() => import('./LittleCanvas'))
export const LittleArt = ({ name, width = 150, className }: { name: Little; width?: number; className?: string }) => (
  <span className={className} aria-hidden style={{ display: 'block', width, height: width * 0.7 }}>
    <Suspense fallback={null}>
      <Canvas name={name} width={width} />
    </Suspense>
  </span>
)

const SPIRIT: Record<string, Little> = { sonhos: 'cristais', taro: 'cristais', 'baralho-cigano': 'cristais', 'propriedades-e-praticas': 'ervas', propriedades: 'ervas', 'rota-do-ano': 'lampiao', 'espiritualidade-rotina': 'lampiao', 'conexao-espiritual': 'lampiao' }
/** Qual desenho combina com a página. Sem um que combine, null (fica o ornamento de sempre). */
export function littleOf(key: string | null | undefined, spirit = false): Little | null {
  if (!key) return null
  if (spirit) return SPIRIT[key] ?? (/bruxaria/.test(key) ? 'caldeirao' : /pombagira/.test(key) ? 'vaso' : /grimorio|sombras/.test(key) ? 'livros' : 'cristais')
  const map: [RegExp, Little][] = [
    [/^(inbox|pendencias)/, 'gato'],
    [/^alimentacao/, 'caldeirao'],
    [/^(biblioteca|estudos|diario-leitura|poemas)/, 'livros'],
    [/^(beleza|guarda-roupa)/, 'ervas'],
    [/^(casa|sistema|lixeira|compras|mercado)/, 'vassoura'],
    [/^(explorar|assistir)/, 'lampiao'],
    [/^(metas|habitos|planejamento|financas|wishlist)/, 'vaso'],
    [/^(hobbies|generos|inspiracoes|arquivo-visual)/, 'cogumelos'],
    [/^(saude|treinos|diario|ouvir|musica|sons|corpo)/, 'chaleira'],
  ]
  return map.find(([re]) => re.test(key))?.[1] ?? null
}
