/**
 * Atlas de cores: o que é cada ideia de cor, com um exemplo que ela pode mexer.
 * Aviso fixo: isto ensina a ler cores; não diz quais cores “ficam bem” em ninguém
 * (isso é análise de coloração pessoal, feita com outra técnica e ao vivo).
 */
export type AtlasDemo = 'roda' | 'temperatura' | 'complementar' | 'analogas' | 'monocromatica' | 'contraste' | 'saturacao' | 'luminosidade' | 'intensidade' | 'harmonia'
export interface AtlasLesson {
  key: AtlasDemo
  title: string
  text: string
  tip: string
}

export const ATLAS: AtlasLesson[] = [
  { key: 'roda', title: 'A roda de cores', text: 'A roda organiza as cores em círculo, na ordem do arco-íris. As três primárias (vermelho, amarelo e azul) misturadas formam as secundárias (laranja, verde e roxo), e assim por diante. A posição de cada cor na roda ajuda a entender quais conversam entre si.', tip: 'Toque numa cor da roda para escolher a cor base dos outros exemplos.' },
  { key: 'temperatura', title: 'Temperatura', text: 'Cores quentes (vermelhos, laranjas, amarelos) parecem vir para perto e trazem energia e aconchego. Cores frias (azuis, verdes-azulados, violetas) parecem se afastar e trazem calma. Os neutros ficam no meio, e mesmo eles podem puxar para o quente (bege, caramelo) ou para o frio (cinza-azulado).', tip: 'Repare como o mesmo ambiente muda de sensação só trocando a temperatura.' },
  { key: 'complementar', title: 'Cores complementares', text: 'São as que ficam em lados opostos da roda (azul e laranja, roxo e amarelo, verde e vermelho). Juntas, uma faz a outra parecer mais forte: é o contraste de cor mais intenso que existe.', tip: 'Para suavizar, use uma delas em pouca quantidade ou numa versão mais apagada.' },
  { key: 'analogas', title: 'Cores análogas', text: 'São vizinhas na roda (amarelo, laranja e vermelho; verde, azul-esverdeado e azul). Juntas parecem naturais e tranquilas, como uma paisagem.', tip: 'Escolha uma para dominar e use as outras como apoio.' },
  { key: 'monocromatica', title: 'Monocromia', text: 'Uma cor só, em vários tons: do mais claro ao mais escuro, do mais vivo ao mais apagado. Passa unidade e elegância; a variedade vem da textura.', tip: 'Misture texturas (tricô, cetim, linho) para não ficar “chapado”.' },
  { key: 'contraste', title: 'Contraste', text: 'Contraste é a diferença entre as cores que estão juntas: de claro e escuro (o mais forte), de quente e frio, de vivo e apagado. Contraste alto chama atenção; contraste baixo acalma.', tip: 'O número mostra a diferença de claridade entre as duas cores (de 1 a 21).' },
  { key: 'saturacao', title: 'Saturação', text: 'É o quanto a cor é pura e viva. Cores muito saturadas são intensas; as dessaturadas puxam para o cinza e parecem mais suaves, sofisticadas ou antigas.', tip: 'Arraste para ver a mesma cor indo do cinza ao vivo.' },
  { key: 'luminosidade', title: 'Luminosidade (claro e escuro)', text: 'É o quanto a cor é clara ou escura. Juntar branco clareia (tons pastel); juntar preto escurece (tons profundos). A mesma cor pode parecer delicada ou dramática só mudando a luminosidade.', tip: 'Repare em qual ponto da escala a cor começa a mudar de sensação para você.' },
  { key: 'intensidade', title: 'Intensidade e quantidade', text: 'A intensidade também depende de quanto espaço a cor ocupa. Um ponto de cor viva num fundo neutro é discreto; a mesma cor cobrindo tudo é intensa.', tip: 'Compare: a cor como detalhe, como metade e como tudo.' },
  { key: 'harmonia', title: 'Harmonias', text: 'Harmonias são combinações com uma lógica na roda: complementares, análogas, tríade (três cores à mesma distância), complementar dividida (uma cor e as duas vizinhas da oposta) e retângulo (quatro cores). São pontos de partida, não regras.', tip: 'Escolha uma harmonia e salve como paleta para continuar mexendo.' },
]

export const ATLAS_DISCLAIMER = 'O Atlas ensina a ler e combinar cores. Ele não diz quais cores ficam bem em você: isso é a análise de coloração pessoal, que é outra coisa (feita ao vivo, com luz e técnica próprias). Aqui o que vale é do que você gosta.'
