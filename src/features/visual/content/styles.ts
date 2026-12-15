import type { RoomKey, SilhouetteKey, TextureKey } from './art'

/**
 * Biblioteca estética: os estilos que vêm no app (textos escritos para o VIDARI).
 * Ela pode marcar, anotar e criar estilos novos (esses ficam em visual_library, kind = estilo).
 * Os estilos não são caixas: dá para gostar de vários e misturar.
 */
export type StyleExamples = { roupas: string; acessorios: string; maquiagem: string; cabelo: string; ambientes: string; materiais: string; texturas: string }
export const EXAMPLE_LABELS: Record<keyof StyleExamples, string> = { roupas: 'Roupas', acessorios: 'Acessórios', maquiagem: 'Maquiagem', cabelo: 'Cabelo', ambientes: 'Ambientes', materiais: 'Materiais', texturas: 'Texturas' }

export interface StyleDef {
  key: string
  name: string
  intro: string
  traits: string[]
  colors: [string, string][]
  ex: StyleExamples
  similar: string[]
  combos: [string, string][]
  /** traços (para as hipóteses) */
  tags: string[]
  room: RoomKey
  sil: SilhouetteKey
  tex: TextureKey
}

const s = (d: StyleDef) => d

export const STYLES: StyleDef[] = [
  s({
    key: 'romantico', name: 'Romântico',
    intro: 'Fala de suavidade, delicadeza e afeto. Gosta de curvas, de tecidos que se movem e de detalhes que parecem feitos à mão.',
    traits: ['Formas curvas e fluidas', 'Detalhes delicados: laços, babados, rendas, bordados', 'Cores suaves e rosadas', 'Tecidos leves e transparências', 'Sensação de leveza e afeto'],
    colors: [['#f4c6cc', 'rosa claro'], ['#b5838d', 'rosa antigo'], ['#efe3d0', 'creme'], ['#c8b6e2', 'lavanda'], ['#a8c3a0', 'verde sálvia']],
    ex: { roupas: 'Vestidos fluidos, blusas com babado, saias midi evasê, cardigãs delicados', acessorios: 'Pérolas, laços no cabelo, colares finos, bolsas pequenas', maquiagem: 'Pele luminosa, blush rosado, boca em tom de rosa', cabelo: 'Ondas soltas, meio preso com laço, tranças leves', ambientes: 'Flores frescas, cortinas leves, tecidos claros, luz suave', materiais: 'Chiffon, renda, cetim, algodão leve', texturas: 'Floral miúdo, poá, bordado inglês' },
    similar: ['delicado', 'vintage', 'etereo', 'campestre'], combos: [['minimalista', 'Romântico + Minimalista: uma peça delicada (um laço, uma renda) num look limpo.'], ['urbano', 'Romântico + Urbano: vestido fluido com tênis ou jaqueta jeans.']],
    tags: ['curvas', 'pastel', 'rosados', 'fluido', 'rendado', 'floral', 'detalhes', 'delicadeza', 'leveza', 'st:romantico'], room: 'romantico', sil: 'fluida', tex: 'floral',
  }),
  s({
    key: 'classico', name: 'Clássico',
    intro: 'Busca o que atravessa o tempo. Valoriza qualidade, proporção e combinações que funcionam sempre, sem pressa de seguir a moda.',
    traits: ['Peças atemporais e bem cortadas', 'Cores neutras e marinho', 'Equilíbrio e simetria', 'Poucos acessórios, bem escolhidos', 'Sensação de confiança e ordem'],
    colors: [['#1f3a5f', 'azul-marinho'], ['#f5f0e6', 'off-white'], ['#d9c2a5', 'bege'], ['#5b3a29', 'marrom'], ['#7b1e2b', 'vinho']],
    ex: { roupas: 'Camisa branca, trench coat, calça de alfaiataria, tricô de gola redonda', acessorios: 'Relógio, brincos de pérola, cinto de couro, bolsa estruturada', maquiagem: 'Pele uniforme, rímel, batom nude ou vermelho clássico', cabelo: 'Corte reto, coque baixo, rabo de cavalo polido', ambientes: 'Móveis de madeira, simetria, estantes organizadas', materiais: 'Lã, algodão, couro, seda', texturas: 'Liso, listras finas, xadrez discreto' },
    similar: ['elegante', 'preppy', 'minimalista'], combos: [['boemio', 'Clássico + Boêmio: alfaiataria com um acessório étnico ou uma estampa solta.'], ['romantico', 'Clássico + Romântico: camisa clássica com saia fluida.']],
    tags: ['neutras', 'retas', 'simetria', 'estruturado', 'alfaiataria', 'liso', 'ordem', 'sofisticacao', 'st:classico'], room: 'classico', sil: 'alfaiataria', tex: 'liso',
  }),
  s({
    key: 'minimalista', name: 'Minimalista',
    intro: 'Menos, mas melhor. Cada peça tem motivo de estar ali. O espaço vazio também faz parte da composição.',
    traits: ['Linhas limpas e retas', 'Paleta curta e neutra', 'Quase nenhum detalhe', 'Foco no corte e no tecido', 'Sensação de calma e clareza'],
    colors: [['#ffffff', 'branco'], ['#c8c8c8', 'cinza claro'], ['#3b3b3b', 'grafite'], ['#d9c2a5', 'bege'], ['#000000', 'preto']],
    ex: { roupas: 'Camiseta lisa, calça reta, vestido coluna, casaco sem botões aparentes', acessorios: 'Uma joia só, bolsa sem logo, sapato liso', maquiagem: 'Pele quase sem nada, sobrancelha penteada', cabelo: 'Liso solto ou coque simples', ambientes: 'Poucos móveis, superfícies livres, tons claros', materiais: 'Algodão, linho, cerâmica, madeira clara', texturas: 'Liso e fosco' },
    similar: ['contemporaneo', 'classico', 'escandinavo'], combos: [['artistico', 'Minimalista + Artístico: base neutra com uma peça escultural.'], ['romantico', 'Minimalista + Romântico: neutros com um detalhe delicado.']],
    tags: ['neutras', 'retas', 'liso', 'fosco', 'sem-detalhes', 'monocromia', 'calma', 'ordem', 'ambiente-minimal', 'st:minimalista'], room: 'minimal', sil: 'reta', tex: 'liso',
  }),
  s({
    key: 'vintage', name: 'Vintage',
    intro: 'Traz peças e referências de outras décadas, de verdade ou inspiradas nelas. Gosta de história, de garimpo e de nostalgia.',
    traits: ['Referências de décadas passadas', 'Peças garimpadas e com história', 'Cores desbotadas e quentes', 'Cintura marcada e saias rodadas', 'Sensação de nostalgia'],
    colors: [['#c9a227', 'mostarda'], ['#b5838d', 'rosa antigo'], ['#7a8b5c', 'verde oliva'], ['#8b5a3c', 'caramelo'], ['#efe3d0', 'creme']],
    ex: { roupas: 'Saia rodada, vestido de cintura marcada, blusa de gola, cardigã', acessorios: 'Lenço no cabelo, óculos gatinho, broche, bolsa de alça curta', maquiagem: 'Delineado gatinho, boca vermelha', cabelo: 'Ondas marcadas, franja, lenço', ambientes: 'Móveis antigos, papel de parede, objetos de família', materiais: 'Algodão, tweed, couro envelhecido', texturas: 'Poá, xadrez, floral antigo' },
    similar: ['retro', 'romantico', 'classico'], combos: [['contemporaneo', 'Vintage + Contemporâneo: uma peça antiga num look atual.'], ['boemio', 'Vintage + Boêmio: garimpo com camadas e acessórios.']],
    tags: ['quentes', 'terrosas', 'cintura', 'evase', 'poa', 'nostalgia', 'detalhes', 'st:vintage'], room: 'classico', sil: 'cintura', tex: 'poa',
  }),
  s({
    key: 'boemio', name: 'Boêmio',
    intro: 'Livre, criativo e cheio de camadas. Mistura estampas, texturas e objetos de viagem sem medo de parecer “demais”.',
    traits: ['Camadas e sobreposições', 'Mistura de estampas', 'Tecidos naturais e fluidos', 'Muitos acessórios', 'Sensação de liberdade'],
    colors: [['#e07a5f', 'terracota'], ['#c9a227', 'mostarda'], ['#7a8b5c', 'verde oliva'], ['#8b5a3c', 'caramelo'], ['#7b1e2b', 'vinho']],
    ex: { roupas: 'Saia longa estampada, bata, colete, kimono, vestido amplo', acessorios: 'Muitos anéis, colares longos, franjas, bolsa de palha ou couro', maquiagem: 'Pele bronzeada, olhos esfumados em marrom', cabelo: 'Ondas soltas, tranças, faixas', ambientes: 'Tapetes, almofadas, plantas, objetos de viagem', materiais: 'Linho, algodão, camurça, palha, macramê', texturas: 'Estampas étnicas, florais, crochê' },
    similar: ['natural', 'artistico', 'vintage'], combos: [['minimalista', 'Boêmio + Minimalista: base lisa com um acessório de impacto.'], ['urbano', 'Boêmio + Urbano: saia longa com jaqueta e tênis.']],
    tags: ['quentes', 'terrosas', 'mistura-cores', 'camadas', 'fluido', 'materiais-naturais', 'liberdade', 'acessorios-marcantes', 'ambiente-cheio', 'st:boemio'], room: 'boemio', sil: 'camadas', tex: 'abstrata',
  }),
  s({
    key: 'natural', name: 'Natural',
    intro: 'Conforto, materiais de verdade e uma beleza sem esforço. Inspira-se na natureza e prefere o que é simples e honesto.',
    traits: ['Conforto em primeiro lugar', 'Materiais naturais e crus', 'Tons de terra e de folha', 'Pouca produção', 'Sensação de calma e liberdade'],
    colors: [['#efe3d0', 'creme'], ['#a8c3a0', 'verde sálvia'], ['#b8977a', 'caramelo claro'], ['#7a8b5c', 'verde oliva'], ['#5b3a29', 'marrom']],
    ex: { roupas: 'Calça de linho, camisa ampla, vestido de algodão, tricô', acessorios: 'Madeira, pedras naturais, bolsa de palha, sandália baixa', maquiagem: 'Quase nada: hidratação, um pouco de cor nas bochechas', cabelo: 'Solto, no movimento natural', ambientes: 'Plantas, madeira, luz natural, cerâmica', materiais: 'Linho, algodão cru, madeira, palha, pedra', texturas: 'Linho, tricô, trama' },
    similar: ['boemio', 'campestre', 'minimalista'], combos: [['elegante', 'Natural + Elegante: linho bem cortado e uma joia dourada.'], ['urbano', 'Natural + Urbano: peças de algodão com tênis e mochila.']],
    tags: ['terrosas', 'neutras', 'verdes', 'organico', 'materiais-naturais', 'fosco', 'conforto', 'calma', 'plantas', 'luz-natural', 'cabelo-natural', 'maquiagem-natural', 'st:natural'], room: 'natural', sil: 'ampla', tex: 'linho',
  }),
  s({
    key: 'dramatico', name: 'Dramático',
    intro: 'Feito para ser notado. Trabalha com contraste, volume e linhas fortes. Cada escolha tem presença.',
    traits: ['Contraste alto', 'Volumes e ombros marcados', 'Linhas fortes e angulosas', 'Cores escuras ou muito vivas', 'Sensação de força'],
    colors: [['#000000', 'preto'], ['#ffffff', 'branco'], ['#c0392b', 'vermelho'], ['#4b2c5e', 'berinjela'], ['#d4af37', 'dourado']],
    ex: { roupas: 'Ombreiras, capas, vestido longo e reto, peças com recortes', acessorios: 'Brincos grandes e geométricos, cinto largo, óculos marcantes', maquiagem: 'Olho gráfico, boca escura ou vermelha', cabelo: 'Corte geométrico, coque alto e polido', ambientes: 'Paredes escuras, poucos objetos grandes, luz de destaque', materiais: 'Couro, cetim, metal', texturas: 'Liso com brilho, geométrico' },
    similar: ['glamouroso', 'sombrio', 'contemporaneo'], combos: [['minimalista', 'Dramático + Minimalista: uma silhueta forte em uma cor só.'], ['romantico', 'Dramático + Romântico: volume com babado em cor escura.']],
    tags: ['contraste-alto', 'escuras', 'vibrantes', 'retas', 'geometrico', 'estruturado', 'forca', 'acessorios-marcantes', 'maquiagem-marcante', 'st:dramatico'], room: 'mistico', sil: 'estruturada', tex: 'geometrica',
  }),
  s({
    key: 'artistico', name: 'Artístico',
    intro: 'Usa a roupa e o espaço como expressão. Gosta de peças diferentes, de combinações inesperadas e de cor como linguagem.',
    traits: ['Peças únicas e autorais', 'Combinações inesperadas', 'Cor como expressão', 'Formas incomuns e assimetria', 'Sensação de criatividade'],
    colors: [['#2a9d8f', 'turquesa'], ['#f28c5b', 'coral'], ['#f1c40f', 'amarelo'], ['#6a4c93', 'roxo'], ['#000000', 'preto']],
    ex: { roupas: 'Peças assimétricas, estampas de artista, macacão, sobreposições inesperadas', acessorios: 'Joias esculturais, feitas à mão, óculos coloridos', maquiagem: 'Uma cor diferente no olho, delineado criativo', cabelo: 'Cor ou corte diferente', ambientes: 'Quadros, cores nas paredes, objetos de artistas', materiais: 'Cerâmica, tecidos pintados, papel', texturas: 'Abstratas, pinceladas, colagens' },
    similar: ['boemio', 'contemporaneo', 'maximalista'], combos: [['minimalista', 'Artístico + Minimalista: base neutra e uma peça-arte.'], ['classico', 'Artístico + Clássico: alfaiataria em cor inesperada.']],
    tags: ['vibrantes', 'mistura-cores', 'assimetria', 'estampa-abstrata', 'criatividade', 'st:artistico'], room: 'colorido', sil: 'camadas', tex: 'abstrata',
  }),
  s({
    key: 'contemporaneo', name: 'Contemporâneo',
    intro: 'Atual, prático e com um toque de design. Gosta de formas modernas, de conforto e de peças versáteis.',
    traits: ['Formas modernas e limpas', 'Peças versáteis', 'Neutros com um ponto de cor', 'Conforto com intenção', 'Sensação de leveza e atualidade'],
    colors: [['#f5f0e6', 'off-white'], ['#808080', 'cinza'], ['#5b7a99', 'azul acinzentado'], ['#e07a5f', 'terracota'], ['#3b3b3b', 'grafite']],
    ex: { roupas: 'Calça ampla de alfaiataria, tricô oversized, vestido reto, tênis limpo', acessorios: 'Joias geométricas, bolsa de formato diferente', maquiagem: 'Pele fresca e um ponto de cor', cabelo: 'Corte moderno, liso ou com textura natural', ambientes: 'Design, peças de autor, poucas cores', materiais: 'Algodão, tecnológicos, metal escovado', texturas: 'Liso, nervuras, geométrico' },
    similar: ['minimalista', 'urbano', 'artistico'], combos: [['vintage', 'Contemporâneo + Vintage: uma peça garimpada no meio do atual.'], ['romantico', 'Contemporâneo + Romântico: corte moderno em tecido delicado.']],
    tags: ['neutras', 'retas', 'geometrico', 'amplo', 'leveza', 'conforto', 'st:contemporaneo'], room: 'minimal', sil: 'ampla', tex: 'geometrica',
  }),
  s({
    key: 'mistico', name: 'Místico',
    intro: 'Busca o simbólico e o encantado: cristais, luas, velas, tecidos que parecem de outro tempo. Cada objeto tem um significado.',
    traits: ['Símbolos e significados', 'Cores profundas e terrosas', 'Tecidos fluidos e veludos', 'Luz baixa e velas', 'Sensação de mistério'],
    colors: [['#4b2c5e', 'berinjela'], ['#1f4d3a', 'verde-escuro'], ['#d4af37', 'dourado'], ['#7b1e2b', 'vinho'], ['#3a2a22', 'café']],
    ex: { roupas: 'Vestidos longos, capas, veludo, mangas amplas', acessorios: 'Cristais, luas, anéis grandes, medalhas', maquiagem: 'Olhos esfumados, tons de vinho e dourado', cabelo: 'Longo e solto, tranças', ambientes: 'Velas, cristais, tecidos, plantas, luz baixa', materiais: 'Veludo, latão, pedra, madeira escura', texturas: 'Veludo, mármore, bordado' },
    similar: ['sombrio', 'boemio', 'etereo'], combos: [['minimalista', 'Místico + Minimalista: um símbolo só, num look limpo.'], ['romantico', 'Místico + Romântico: renda escura e flores secas.']],
    tags: ['escuras', 'roxos', 'fluido', 'brilho', 'misterio', 'luz-baixa', 'ornamentado', 'st:mistico'], room: 'mistico', sil: 'fluida', tex: 'veludo',
  }),
  s({
    key: 'delicado', name: 'Delicado',
    intro: 'Feito de pequenos detalhes. Prefere o sutil ao chamativo e o fino ao grosso.',
    traits: ['Detalhes pequenos e finos', 'Cores claras', 'Acessórios mínimos e delicados', 'Tecidos leves', 'Sensação de delicadeza'],
    colors: [['#f5f0e6', 'off-white'], ['#f4c6cc', 'rosa claro'], ['#a8c8ec', 'azul claro'], ['#c8b6e2', 'lavanda'], ['#f5e6a3', 'amarelo manteiga']],
    ex: { roupas: 'Blusas com pregas finas, vestidos leves, cardigãs', acessorios: 'Correntes finas, brincos pequenos, pérolas', maquiagem: 'Leve, com brilho suave', cabelo: 'Solto ou meio preso com presilha', ambientes: 'Tons claros, flores pequenas, porcelana', materiais: 'Algodão fino, seda, porcelana', texturas: 'Bordado miúdo, poá pequeno' },
    similar: ['romantico', 'etereo', 'minimalista'], combos: [['urbano', 'Delicado + Urbano: corrente fina com jeans e camiseta.']],
    tags: ['pastel', 'claras', 'contraste-baixo', 'acessorios-delicados', 'delicadeza', 'detalhes', 'st:delicado'], room: 'romantico', sil: 'fluida', tex: 'poa',
  }),
  s({
    key: 'elegante', name: 'Elegante',
    intro: 'Postura e acabamento. Peças bem feitas, caimento impecável e uma sofisticação que não precisa gritar.',
    traits: ['Caimento impecável', 'Tecidos nobres', 'Paleta sóbria', 'Acessórios de qualidade', 'Sensação de sofisticação'],
    colors: [['#000000', 'preto'], ['#f5f0e6', 'off-white'], ['#d9c2a5', 'bege'], ['#7b1e2b', 'vinho'], ['#d4af37', 'dourado']],
    ex: { roupas: 'Vestido midi bem cortado, camisa de seda, calça de alfaiataria, casaco longo', acessorios: 'Joias finas douradas, bolsa estruturada, scarpin', maquiagem: 'Pele perfeita, olho levemente marcado', cabelo: 'Coque baixo, escova polida', ambientes: 'Poucos objetos, bons materiais, luz quente', materiais: 'Seda, lã fria, cashmere, couro', texturas: 'Liso, cetim' },
    similar: ['classico', 'glamouroso', 'minimalista'], combos: [['natural', 'Elegante + Natural: linho bem cortado.'], ['dramatico', 'Elegante + Dramático: preto e uma silhueta forte.']],
    tags: ['neutras', 'escuras', 'estruturado', 'alfaiataria', 'dourado', 'sofisticacao', 'cabelo-produzido', 'st:elegante'], room: 'classico', sil: 'alfaiataria', tex: 'liso',
  }),
  s({
    key: 'urbano', name: 'Urbano',
    intro: 'Prático para a cidade, confortável e com atitude. Mistura peças esportivas com básicos e um toque de rua.',
    traits: ['Conforto e praticidade', 'Básicos com atitude', 'Tênis e jaquetas', 'Neutros e jeans', 'Sensação de liberdade'],
    colors: [['#1f3a5f', 'azul-marinho'], ['#808080', 'cinza'], ['#ffffff', 'branco'], ['#000000', 'preto'], ['#7a8b5c', 'verde oliva']],
    ex: { roupas: 'Jeans, moletom, jaqueta, camiseta, calça cargo', acessorios: 'Tênis, boné, mochila, óculos escuros', maquiagem: 'Pele limpa, rímel', cabelo: 'Rabo alto, solto, coque bagunçado', ambientes: 'Concreto, tijolo, metal, cartazes', materiais: 'Jeans, moletom, nylon, couro', texturas: 'Liso, gráfico' },
    similar: ['esportivo', 'contemporaneo', 'utilitario'], combos: [['romantico', 'Urbano + Romântico: vestido delicado com jaqueta e tênis.'], ['elegante', 'Urbano + Elegante: alfaiataria com tênis.']],
    tags: ['neutras', 'azuis', 'amplo', 'conforto', 'liberdade', 'retas', 'st:urbano'], room: 'industrial', sil: 'ampla', tex: 'liso',
  }),
  s({
    key: 'retro', name: 'Retrô',
    intro: 'Releitura alegre de outras décadas (sobretudo 60 e 70): cores fortes, formas gráficas e um ar divertido.',
    traits: ['Formas gráficas', 'Cores alegres e quentes', 'Estampas geométricas', 'Silhuetas trapézio e boca de sino', 'Sensação de alegria e nostalgia'],
    colors: [['#e67e22', 'laranja'], ['#c9a227', 'mostarda'], ['#2a9d8f', 'turquesa'], ['#8b5a3c', 'caramelo'], ['#f28c5b', 'coral']],
    ex: { roupas: 'Vestido trapézio, calça boca de sino, gola rolê, minissaia', acessorios: 'Óculos grandes, lenço, botas', maquiagem: 'Cílios marcados, sombra colorida', cabelo: 'Volume, franja, faixa', ambientes: 'Móveis curvos, laranja e marrom, luminárias de época', materiais: 'Veludo cotelê, plástico colorido, madeira', texturas: 'Geométricas, psicodélicas' },
    similar: ['vintage', 'artistico', 'maximalista'], combos: [['minimalista', 'Retrô + Minimalista: uma peça gráfica num look liso.']],
    tags: ['quentes', 'vibrantes', 'estampa-geometrica', 'curvas', 'alegria', 'nostalgia', 'st:retro'], room: 'colorido', sil: 'evase', tex: 'geometrica',
  }),
  s({
    key: 'esportivo', name: 'Esportivo',
    intro: 'Movimento e conforto. Peças funcionais, tecidos tecnológicos e um visual sempre pronto para sair.',
    traits: ['Conforto e movimento', 'Tecidos tecnológicos', 'Recortes e listras laterais', 'Tênis sempre', 'Sensação de energia'],
    colors: [['#ffffff', 'branco'], ['#000000', 'preto'], ['#3a7bd5', 'azul'], ['#c0392b', 'vermelho'], ['#808080', 'cinza']],
    ex: { roupas: 'Legging, jaqueta corta-vento, top, moletom, shorts', acessorios: 'Tênis, boné, garrafa, pochete', maquiagem: 'À prova d’água ou nada', cabelo: 'Rabo alto, tranças', ambientes: 'Claros, práticos, organizados', materiais: 'Tecidos tecnológicos, nylon, malha', texturas: 'Liso, listras laterais' },
    similar: ['urbano', 'utilitario'], combos: [['elegante', 'Esportivo + Elegante: jaqueta esportiva com calça de alfaiataria.']],
    tags: ['conforto', 'alegria', 'retas', 'listras', 'st:esportivo'], room: 'minimal', sil: 'justa', tex: 'listras',
  }),
  s({
    key: 'preppy', name: 'Colegial (preppy)',
    intro: 'Inspirado nos uniformes e nos clubes: arrumado, com xadrez, golas, tricôs e um ar estudioso.',
    traits: ['Arrumado e organizado', 'Golas, tricôs e blazers', 'Xadrez e listras', 'Mocassim e meias', 'Sensação de ordem'],
    colors: [['#1f3a5f', 'azul-marinho'], ['#ffffff', 'branco'], ['#1f4d3a', 'verde-escuro'], ['#7b1e2b', 'vinho'], ['#d9c2a5', 'bege']],
    ex: { roupas: 'Saia xadrez pregueada, blazer, colete de tricô, camisa de gola', acessorios: 'Mocassim, tiara, meias altas, bolsa carteiro', maquiagem: 'Leve e arrumada', cabelo: 'Tiara, rabo de cavalo, franja', ambientes: 'Bibliotecas, madeira escura, verde e vinho', materiais: 'Tricô, lã, algodão, couro', texturas: 'Xadrez, listras, tricô' },
    similar: ['classico', 'vintage'], combos: [['romantico', 'Colegial + Romântico: saia pregueada com blusa de babado.']],
    tags: ['escuras', 'xadrez', 'estruturado', 'ordem', 'nostalgia', 'st:preppy'], room: 'classico', sil: 'alfaiataria', tex: 'xadrez',
  }),
  s({
    key: 'campestre', name: 'Campestre',
    intro: 'A vida no campo como imagem: flores do jardim, cestas, vestidos de algodão e uma calma de fim de tarde.',
    traits: ['Florais miúdos', 'Algodão e linho', 'Cestas e palha', 'Cores de jardim', 'Sensação de calma e aconchego'],
    colors: [['#f5e6a3', 'amarelo manteiga'], ['#a8c3a0', 'verde sálvia'], ['#f4c6cc', 'rosa claro'], ['#efe3d0', 'creme'], ['#8b5a3c', 'caramelo']],
    ex: { roupas: 'Vestido de algodão estampado, avental, cardigã, saia longa', acessorios: 'Cesta, chapéu de palha, lenço', maquiagem: 'Bochechas coradas, quase nada', cabelo: 'Tranças, lenço, solto', ambientes: 'Madeira, flores secas, louça estampada, toalhas xadrez', materiais: 'Algodão, linho, palha, cerâmica', texturas: 'Floral miúdo, xadrez vichy, crochê' },
    similar: ['romantico', 'natural', 'vintage'], combos: [['urbano', 'Campestre + Urbano: vestido florido com tênis e jaqueta.']],
    tags: ['pastel', 'terrosas', 'floral', 'materiais-naturais', 'aconchego', 'calma', 'plantas', 'st:campestre'], room: 'natural', sil: 'evase', tex: 'floral',
  }),
  s({
    key: 'sombrio', name: 'Sombrio (dark)',
    intro: 'Elegância das sombras: preto, tons profundos, rendas e uma atmosfera de mistério e introspecção.',
    traits: ['Preto e tons muito escuros', 'Rendas e transparências', 'Atmosfera de mistério', 'Metais prateados', 'Sensação de introspecção'],
    colors: [['#000000', 'preto'], ['#3b3b3b', 'grafite'], ['#4b2c5e', 'berinjela'], ['#7b1e2b', 'vinho'], ['#c8c8c8', 'cinza claro']],
    ex: { roupas: 'Vestido preto longo, renda, botas, casaco longo', acessorios: 'Prata, cruzes, gargantilha, anéis', maquiagem: 'Olhos escuros, boca vinho', cabelo: 'Longo e liso, franja reta', ambientes: 'Paredes escuras, velas, flores secas, antiguidades', materiais: 'Veludo, renda, couro, prata', texturas: 'Renda, veludo' },
    similar: ['mistico', 'dramatico'], combos: [['romantico', 'Sombrio + Romântico: renda e flores em tons escuros.']],
    tags: ['escuras', 'contraste-alto', 'rendado', 'prateado', 'misterio', 'luz-baixa', 'st:sombrio'], room: 'mistico', sil: 'fluida', tex: 'renda',
  }),
  s({
    key: 'etereo', name: 'Etéreo',
    intro: 'Leve como ar: transparências, tons claríssimos, brilho suave e uma sensação de sonho.',
    traits: ['Transparências e camadas leves', 'Tons muito claros', 'Brilho suave', 'Movimento', 'Sensação de leveza e sonho'],
    colors: [['#ffffff', 'branco'], ['#c8b6e2', 'lavanda'], ['#a8c8ec', 'azul claro'], ['#f4c6cc', 'rosa claro'], ['#efe3d0', 'creme']],
    ex: { roupas: 'Tule, chiffon, vestidos longos e leves', acessorios: 'Pérolas, prata fina, presilhas brilhantes', maquiagem: 'Pele iluminada, brilho no olho', cabelo: 'Solto, ondas leves, flores', ambientes: 'Branco, cortinas transparentes, luz difusa', materiais: 'Tule, organza, seda, vidro', texturas: 'Transparente, perolado' },
    similar: ['delicado', 'romantico', 'mistico'], combos: [['urbano', 'Etéreo + Urbano: saia de tule com moletom.']],
    tags: ['pastel', 'claras', 'contraste-baixo', 'fluido', 'brilho', 'leveza', 'delicadeza', 'st:etereo'], room: 'romantico', sil: 'fluida', tex: 'renda',
  }),
  s({
    key: 'maximalista', name: 'Maximalista',
    intro: 'Mais é mais: muitas cores, estampas misturadas, acessórios empilhados e alegria de combinar.',
    traits: ['Mistura de estampas e cores', 'Muitos acessórios', 'Nada é básico', 'Ornamentos e detalhes', 'Sensação de alegria e criatividade'],
    colors: [['#d6336c', 'pink'], ['#f1c40f', 'amarelo'], ['#2a9d8f', 'turquesa'], ['#6a4c93', 'roxo'], ['#e67e22', 'laranja']],
    ex: { roupas: 'Estampa com estampa, cores fortes juntas, peças com bordado', acessorios: 'Vários colares, pulseiras empilhadas, bolsas divertidas', maquiagem: 'Cor no olho e na boca', cabelo: 'Acessórios, cor', ambientes: 'Paredes coloridas, coleções, muitos quadros', materiais: 'Tudo junto: veludo, paetê, estampas', texturas: 'Todas, misturadas' },
    similar: ['artistico', 'boemio', 'retro'], combos: [['classico', 'Maximalista + Clássico: base clássica com acessórios de sobra.']],
    tags: ['vibrantes', 'mistura-cores', 'ornamentado', 'detalhes', 'acessorios-marcantes', 'alegria', 'criatividade', 'ambiente-cheio', 'st:maximalista'], room: 'colorido', sil: 'camadas', tex: 'abstrata',
  }),
  s({
    key: 'tropical', name: 'Tropical',
    intro: 'Sol, praia e cor. Folhas grandes, tecidos leves e uma alegria de verão.',
    traits: ['Folhagens e frutas', 'Cores vivas e quentes', 'Tecidos leves', 'Pele à mostra e frescor', 'Sensação de alegria'],
    colors: [['#2e8b57', 'verde'], ['#f28c5b', 'coral'], ['#f1c40f', 'amarelo'], ['#64c2a6', 'verde-água'], ['#ffffff', 'branco']],
    ex: { roupas: 'Vestidos leves, saia longa, maiô, camisa estampada', acessorios: 'Palha, conchas, rasteira, chapéu', maquiagem: 'Bronzeado, boca colorida', cabelo: 'Ondas de praia, coque', ambientes: 'Plantas grandes, palha, madeira clara', materiais: 'Algodão, viscose, palha', texturas: 'Folhagens, frutas' },
    similar: ['boemio', 'natural'], combos: [['minimalista', 'Tropical + Minimalista: branco total com uma peça de palha.']],
    tags: ['vibrantes', 'quentes', 'verdes', 'fluido', 'alegria', 'plantas', 'floral', 'st:tropical'], room: 'natural', sil: 'fluida', tex: 'floral',
  }),
  s({
    key: 'utilitario', name: 'Utilitário',
    intro: 'Função antes de tudo: bolsos, zíperes, tecidos resistentes e cores de uniforme de trabalho.',
    traits: ['Bolsos e funcionalidade', 'Tecidos resistentes', 'Cores militares e terrosas', 'Formas retas', 'Sensação de força e praticidade'],
    colors: [['#7a8b5c', 'verde oliva'], ['#d9c2a5', 'bege'], ['#5b3a29', 'marrom'], ['#3b3b3b', 'grafite'], ['#f5f0e6', 'off-white']],
    ex: { roupas: 'Macacão, calça cargo, jaqueta de campo, camisa com bolsos', acessorios: 'Coturno, cinto de lona, bolsa transversal', maquiagem: 'Mínima', cabelo: 'Preso, prático', ambientes: 'Metal, lona, madeira, organização à vista', materiais: 'Sarja, lona, nylon, couro', texturas: 'Liso, sarja' },
    similar: ['urbano', 'esportivo', 'minimalista'], combos: [['romantico', 'Utilitário + Romântico: calça cargo com blusa delicada.']],
    tags: ['terrosas', 'neutras', 'retas', 'estruturado', 'forca', 'conforto', 'st:utilitario'], room: 'industrial', sil: 'reta', tex: 'linho',
  }),
  s({
    key: 'glamouroso', name: 'Glamouroso',
    intro: 'Brilho e celebração. Tecidos que refletem a luz, maquiagem marcante e um ar de estrela de cinema.',
    traits: ['Brilho e cetim', 'Maquiagem marcante', 'Silhuetas que valorizam o corpo', 'Joias grandes', 'Sensação de celebração'],
    colors: [['#d4af37', 'dourado'], ['#000000', 'preto'], ['#7b1e2b', 'vinho'], ['#c0392b', 'vermelho'], ['#f5f0e6', 'off-white']],
    ex: { roupas: 'Vestido de cetim, paetê, fenda, decote', acessorios: 'Joias grandes, sandália de salto, clutch', maquiagem: 'Pele perfeita, cílios, boca vermelha', cabelo: 'Ondas marcadas, volume', ambientes: 'Espelhos, dourado, veludo, luz quente', materiais: 'Cetim, paetê, veludo, metal', texturas: 'Brilho, cetim' },
    similar: ['elegante', 'dramatico'], combos: [['minimalista', 'Glamouroso + Minimalista: uma peça de brilho num look liso.']],
    tags: ['brilho', 'escuras', 'dourado', 'justo', 'maquiagem-marcante', 'cabelo-produzido', 'sofisticacao', 'st:glamouroso'], room: 'classico', sil: 'justa', tex: 'brilho',
  }),
  s({
    key: 'escandinavo', name: 'Escandinavo',
    intro: 'Luz, madeira clara e aconchego simples (o hygge). Funcional, calmo e acolhedor.',
    traits: ['Tons claros e madeira', 'Funcionalidade', 'Tricôs e lã', 'Luz natural e velas', 'Sensação de aconchego e calma'],
    colors: [['#ffffff', 'branco'], ['#c8c8c8', 'cinza claro'], ['#d9c2a5', 'bege'], ['#a8c3a0', 'verde sálvia'], ['#3b3b3b', 'grafite']],
    ex: { roupas: 'Tricô grande, calça reta, casaco de lã, botas', acessorios: 'Gorro, cachecol, bolsa simples', maquiagem: 'Pele fresca, bochechas rosadas', cabelo: 'Solto ou trança simples', ambientes: 'Madeira clara, mantas, velas, plantas', materiais: 'Lã, madeira, linho, cerâmica', texturas: 'Tricô, linho' },
    similar: ['minimalista', 'natural'], combos: [['boemio', 'Escandinavo + Boêmio: base clara com tapetes e estampas.']],
    tags: ['claras', 'neutras', 'macio', 'materiais-naturais', 'aconchego', 'calma', 'luz-natural', 'st:escandinavo'], room: 'aconchegante', sil: 'ampla', tex: 'tricot',
  }),
]

export const styleByKey = (k: string) => STYLES.find((s) => s.key === k)
