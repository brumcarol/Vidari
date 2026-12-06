import { usePreference } from '@/features/prefs/usePreference'

/**
 * Os 21 jeitos de mostrar os números (contadores) do topo das páginas.
 * A escolha vale para o app inteiro e fica na preferência `counter-style`.
 */
export const COUNTER_STYLES = [
  { id: 'pilulas', label: 'Pílulas', desc: 'Leves, numa linha, ocupando a largura toda.' },
  { id: 'cartoes', label: 'Cartões', desc: 'Número grande e o símbolo da página.' },
  { id: 'cores', label: 'Cores das páginas', desc: 'Cada número no fundo clarinho da cor da página.' },
  { id: 'semana', label: 'Com a semana', desc: 'O número de hoje e barrinhas dos últimos 7 dias.' },
  { id: 'mistura', label: 'Mistura', desc: 'Fundo na cor da página, símbolo na bolinha e o número grande.' },
  { id: 'barra', label: 'Barra', desc: 'O número e uma barrinha do quanto já foi feito.' },
  { id: 'bolinhas', label: 'Bolinhas', desc: 'Uma bolinha para cada coisa; as feitas ficam cheias.' },
  { id: 'selos', label: 'Selos', desc: 'Círculos cheios na cor da página, com o número dentro.' },
  { id: 'etiquetas', label: 'Etiquetas', desc: 'Como etiquetas de presente, coloridas.' },
  { id: 'lista', label: 'Lista com pontinhos', desc: 'Um cartão só, como o índice de um caderno.' },
  { id: 'degrade', label: 'Degradê', desc: 'Fundo em degradê da cor da página, letras brancas.' },
  { id: 'faixa', label: 'Faixa no topo', desc: 'Cartão com uma faixa colorida em cima.' },
  { id: 'contorno', label: 'Contorno', desc: 'Só a borda na cor da página, bem leve.' },
  { id: 'simbolo', label: 'Símbolo grande', desc: 'O símbolo da página grande e clarinho no fundo.' },
  { id: 'meialua', label: 'Meia-lua', desc: 'Um arco que vai enchendo conforme você faz as coisas.' },
  // novos (Parte 1 da revisão, 06/12/2026)
  { id: 'anel', label: 'Com anel', desc: 'Cartão branco com um anel ao lado que enche conforme você faz.' },
  { id: 'barrinha', label: 'Com barrinha', desc: 'Cartão branco, o número e uma barrinha fina embaixo.' },
  { id: 'linha', label: 'Com linha da semana', desc: 'Uma linha com os últimos 7 dias no canto.' },
  { id: 'cheia', label: 'Cor cheia', desc: 'O cartão inteiro na cor da página, letras brancas.' },
  { id: 'quadrado', label: 'Com símbolo', desc: 'O símbolo num quadradinho colorido em cima do nome.' },
  { id: 'compacta', label: 'Pílulas compactas', desc: 'Uma linha fina por número, com o símbolo e o número no fim.' },
] as const
export type CounterStyle = (typeof COUNTER_STYLES)[number]['id']
export const DEFAULT_COUNTER_STYLE: CounterStyle = 'mistura'
export const isCounterStyle = (s: unknown): s is CounterStyle => COUNTER_STYLES.some((c) => c.id === s)

export function useCounterStyle() {
  const { value, save } = usePreference<{ style: string }>('counter-style', { style: DEFAULT_COUNTER_STYLE })
  const style: CounterStyle = isCounterStyle(value.style) ? value.style : DEFAULT_COUNTER_STYLE
  return { style, setStyle: (s: CounterStyle) => save({ style: s }) }
}
