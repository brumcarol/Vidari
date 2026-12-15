/**
 * Vocabulário visual (textos escritos para o VIDARI). Ela marca Gostei / Não gostei / Quero explorar,
 * anota e cria termos novos (visual_library, kind = termo).
 */
export interface TermDef {
  key: string
  name: string
  group: string
  def: string
  example: string
  related: string[]
}
const t = (key: string, name: string, group: string, def: string, example: string, related: string[] = []): TermDef => ({ key, name, group, def, example, related })

export const TERM_GROUPS = ['Formas', 'Cores', 'Tecidos e texturas', 'Composição', 'Guarda-roupa', 'Atmosfera'] as const

export const TERMS: TermDef[] = [
  t('silhueta', 'Silhueta', 'Formas', 'O contorno geral que o corpo vestido desenha, visto de longe.', 'Silhueta em A: justa em cima e abrindo embaixo.', ['caimento', 'volume', 'proporcao']),
  t('caimento', 'Caimento', 'Formas', 'Como o tecido assenta e cai no corpo: mais rente, mais solto, mais estruturado.', 'Uma calça de bom caimento não repuxa nem sobra.', ['silhueta', 'fluidez', 'estrutura']),
  t('modelagem', 'Modelagem', 'Formas', 'O desenho da peça: o corte, as costuras e o formato que ela tem.', 'Modelagem reta, ampla, ajustada, evasê.', ['caimento']),
  t('proporcao', 'Proporção', 'Formas', 'A relação de tamanho entre as partes do look (em cima e embaixo, comprido e curto).', 'Blusa ampla com calça justa equilibra a proporção.', ['equilibrio', 'volume']),
  t('volume', 'Volume', 'Formas', 'Quanto espaço a peça ocupa além do corpo: mangas bufantes, saias rodadas, casacos grandes.', 'Um volume só costuma ser o ponto de destaque do look.', ['silhueta', 'ponto-focal']),
  t('linha', 'Linhas retas e curvas', 'Formas', 'A direção que o olho segue: retas passam firmeza e ordem; curvas passam suavidade e movimento.', 'Golas redondas e babados são curvas; lapelas e vincos são retas.', ['forma-organica']),
  t('forma-organica', 'Forma orgânica', 'Formas', 'Formas que lembram a natureza: irregulares, arredondadas, sem ângulo exato.', 'Brincos em forma de folha ou de pedra.', ['linha']),
  t('assimetria', 'Assimetria', 'Formas', 'Quando os dois lados não são iguais. Traz movimento e surpresa.', 'Blusa de um ombro só; barra mais longa de um lado.', ['equilibrio']),
  t('cintura-marcada', 'Cintura marcada', 'Formas', 'Quando a peça ou um acessório mostra onde fica a cintura.', 'Cinto sobre o vestido; saia de cintura alta.', ['silhueta']),
  t('oversized', 'Oversized', 'Formas', 'Peça de propósito maior que o corpo, larga e confortável.', 'Camisa oversized aberta sobre uma regata.', ['volume']),
  t('paleta', 'Paleta', 'Cores', 'O conjunto de cores escolhidas para um look, um ambiente ou um projeto.', 'Uma paleta de creme, caramelo e verde-oliva.', ['harmonia', 'neutros']),
  t('neutros', 'Neutros', 'Cores', 'Cores que combinam com quase tudo: branco, preto, cinza, bege, marrom, off-white e marinho.', 'Uma base neutra deixa uma cor forte brilhar.', ['paleta', 'cor-de-destaque']),
  t('cor-de-destaque', 'Cor de destaque', 'Cores', 'Uma cor usada em pouca quantidade para chamar atenção.', 'Um sapato vermelho num look todo neutro.', ['ponto-focal', 'neutros']),
  t('tom-sobre-tom', 'Tom sobre tom', 'Cores', 'Usar variações de uma mesma cor, do mais claro ao mais escuro.', 'Bege, caramelo e marrom juntos.', ['monocromatico']),
  t('monocromatico', 'Monocromático', 'Cores', 'Um look ou ambiente inteiro numa cor só (com variações de textura e tom).', 'Tudo em branco, misturando linho, tricô e algodão.', ['tom-sobre-tom']),
  t('color-blocking', 'Color blocking', 'Cores', 'Juntar blocos de cores fortes e lisas, sem estampa.', 'Blusa laranja com saia roxa.', ['saturacao']),
  t('saturacao', 'Saturação', 'Cores', 'O quanto a cor é viva (saturada) ou apagada (dessaturada, puxando para o cinza).', 'Rosa-chiclete é saturado; rosa antigo é dessaturado.', ['intensidade']),
  t('intensidade', 'Intensidade', 'Cores', 'A força com que a cor aparece: uma mistura de saturação e de quanto espaço ela ocupa.', 'Um detalhe vivo tem menos intensidade que um vestido inteiro vivo.', ['saturacao']),
  t('temperatura', 'Temperatura da cor', 'Cores', 'Se a cor puxa para o quente (amarelo, laranja, vermelho) ou para o frio (azul, verde-azulado, violeta).', 'Terracota é quente; azul-petróleo é frio.', ['paleta']),
  t('contraste', 'Contraste', 'Cores', 'A diferença entre o claro e o escuro (ou entre cores) que estão lado a lado.', 'Preto e branco têm contraste alto; bege e creme, baixo.', ['ponto-focal']),
  t('textura', 'Textura', 'Tecidos e texturas', 'Como a superfície é (ou parece ser) ao toque: lisa, áspera, macia, felpuda.', 'Tricô grosso tem muita textura; cetim tem pouca.', ['textura-visual', 'acabamento']),
  t('textura-visual', 'Textura visual', 'Tecidos e texturas', 'Quando o olho “sente” a textura mesmo sem tocar: tramas, relevos, estampas miúdas.', 'Um tweed parece áspero só de olhar.', ['textura']),
  t('acabamento', 'Acabamento', 'Tecidos e texturas', 'O cuidado no final da peça: costuras, botões, barras, forros.', 'Botões forrados e barra feita à mão.', ['qualidade']),
  t('brilho-fosco', 'Brilho × fosco', 'Tecidos e texturas', 'Se a superfície reflete a luz (cetim, metal, verniz) ou absorve (linho, camurça).', 'Misturar uma peça de brilho com outras foscas dá equilíbrio.', ['textura']),
  t('fluidez', 'Fluidez', 'Tecidos e texturas', 'Tecidos que escorrem e se movem com o corpo.', 'Viscose, seda e chiffon são fluidos.', ['estrutura', 'caimento']),
  t('estrutura', 'Estrutura', 'Tecidos e texturas', 'Tecidos firmes que mantêm a forma sozinhos.', 'Alfaiataria, jeans grosso, tafetá.', ['fluidez']),
  t('drapeado', 'Drapeado', 'Tecidos e texturas', 'Dobras soltas do tecido, presas em alguns pontos, que formam ondas.', 'Vestido com drapeado na cintura.', ['fluidez']),
  t('estampa', 'Estampa', 'Tecidos e texturas', 'Desenho impresso ou tecido na superfície: floral, listras, poá, xadrez, geométrica.', 'Uma estampa miúda parece mais discreta que uma grande.', ['padronagem']),
  t('padronagem', 'Padronagem', 'Tecidos e texturas', 'Desenho que se repete de forma organizada.', 'Xadrez e listras são padronagens.', ['estampa']),
  t('ponto-focal', 'Ponto focal', 'Composição', 'Para onde o olho vai primeiro.', 'Um brinco grande vira o ponto focal do rosto.', ['cor-de-destaque', 'contraste']),
  t('equilibrio', 'Equilíbrio', 'Composição', 'Quando nada “pesa” demais para um lado.', 'Uma peça chamativa equilibrada por peças simples.', ['proporcao', 'assimetria']),
  t('ritmo', 'Ritmo visual', 'Composição', 'A repetição de cores, formas ou texturas que guia o olho.', 'O mesmo dourado no brinco, no cinto e na bolsa.', ['harmonia']),
  t('harmonia', 'Harmonia', 'Composição', 'Quando as partes conversam entre si e o todo parece pensado.', 'Paleta de cores análogas tende a ser harmônica.', ['paleta', 'ritmo']),
  t('camadas', 'Camadas', 'Composição', 'Sobrepor peças (e texturas) umas sobre as outras.', 'Camiseta, camisa aberta e casaco.', ['volume']),
  t('peca-chave', 'Peça-chave', 'Guarda-roupa', 'A peça que define o look ou que combina com muitas outras.', 'Um blazer bem cortado pode ser peça-chave.', ['basico', 'capsula']),
  t('basico', 'Básico', 'Guarda-roupa', 'Peças simples e versáteis que formam a base: camiseta lisa, jeans, camisa branca.', 'Os básicos dão espaço para as peças especiais.', ['capsula']),
  t('capsula', 'Guarda-roupa cápsula', 'Guarda-roupa', 'Um conjunto pequeno de peças que combinam entre si e rendem muitos looks.', 'Trinta peças que formam cem combinações.', ['basico', 'peca-chave']),
  t('statement', 'Peça statement', 'Guarda-roupa', 'A peça que “fala alto”: chama atenção e conta algo sobre quem usa.', 'Um casaco de cor forte ou um colar enorme.', ['ponto-focal']),
  t('alfaiataria', 'Alfaiataria', 'Guarda-roupa', 'Peças de corte preciso, com estrutura: blazer, calça social, colete.', 'Calça de alfaiataria com camiseta.', ['estrutura']),
  t('atmosfera', 'Atmosfera', 'Atmosfera', 'A sensação geral que uma imagem, um look ou um ambiente passa.', 'Uma atmosfera aconchegante, misteriosa, solar.', ['moodboard']),
  t('moodboard', 'Moodboard', 'Atmosfera', 'Painel de imagens, cores e texturas que mostra uma ideia ou sensação.', 'Os seus Painéis de inspiração são moodboards.', ['atmosfera', 'referencia']),
  t('referencia', 'Referência', 'Atmosfera', 'Uma imagem, pessoa, época ou obra que inspira as suas escolhas.', 'Um filme antigo como referência de cores.', ['moodboard']),
  t('estetica', 'Estética', 'Atmosfera', 'Um conjunto reconhecível de cores, formas e objetos que forma uma imagem coerente.', 'A estética campestre, a estética dark.', ['atmosfera']),
]
export const termByKey = (k: string) => TERMS.find((x) => x.key === k)
