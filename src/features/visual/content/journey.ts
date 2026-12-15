import type { Art } from './art'

/**
 * A Jornada de descoberta (textos escritos para o VIDARI). Cada etapa explica antes de perguntar.
 * Sempre há “Não sei”, “Nenhuma dessas”, pular, pausar e voltar para editar. Nenhuma pergunta se repete:
 * cada uma é respondida uma vez (e pode ser editada). Algumas só aparecem conforme as respostas anteriores.
 * Nada aqui é diagnóstico: as respostas viram hipóteses que ela aceita, edita ou recusa.
 */
export type Opt = { id: string; label: string; art?: Art; traits?: string[]; note?: string }
export type AnswerLookup = (q: string) => { choice?: string | null; choices: string[] } | undefined
type Base = { id: string; prompt: string; learn?: string; showIf?: (a: AnswerLookup) => boolean; /** o que ela escolher aqui é o que NÃO gosta */ neg?: boolean }
export type Question =
  | (Base & { kind: 'react'; art: Art; traits: string[]; note?: string })
  | (Base & { kind: 'pick'; options: Opt[]; multi?: boolean })
  | (Base & { kind: 'scale'; left: string; right: string; lt: string[]; rt: string[] })
  | (Base & { kind: 'text'; hint?: string })
  | (Base & { kind: 'colors'; colors: string[] })
export interface Stage {
  key: string
  name: string
  color: string
  intro: string
  learn: string[]
  questions: Question[]
}

const react = (id: string, prompt: string, art: Art, traits: string[], note?: string): Question => ({ id, kind: 'react', prompt, art, traits, note })
const pick = (id: string, prompt: string, options: Opt[], multi = false, extra: Partial<Base> = {}): Question => ({ id, kind: 'pick', prompt, options, multi, ...extra })
const scale = (id: string, prompt: string, left: string, right: string, lt: string[], rt: string[]): Question => ({ id, kind: 'scale', prompt, left, right, lt, rt })
const text = (id: string, prompt: string, hint?: string, extra: Partial<Base> = {}): Question => ({ id, kind: 'text', prompt, hint, ...extra })
const o = (id: string, label: string, traits: string[] = [], art?: Art, note?: string): Opt => ({ id, label, traits, art, note })
const liked = (q: string, ...ids: string[]) => (a: AnswerLookup) => {
  const r = a(q)
  return !!r && (ids.includes(r.choice ?? '') || r.choices.some((c) => ids.includes(c)))
}

const WIDE_COLORS = ['#c0392b', '#7b1e2b', '#e07a5f', '#f28c5b', '#e67e22', '#c9a227', '#f1c40f', '#f5e6a3', '#a8c3a0', '#7a8b5c', '#2e8b57', '#1f4d3a', '#64c2a6', '#2a9d8f', '#a8c8ec', '#3a7bd5', '#5b7a99', '#1f3a5f', '#c8b6e2', '#b9a2d8', '#6a4c93', '#4b2c5e', '#f4c6cc', '#e8a0a8', '#b5838d', '#d6336c', '#ffffff', '#f5f0e6', '#efe3d0', '#d9c2a5', '#b8977a', '#8b5a3c', '#5b3a29', '#c8c8c8', '#808080', '#000000']

export const STAGES: Stage[] = [
  {
    key: 'gostos', name: 'Meus gostos', color: '#b5838d',
    intro: 'Antes de falar de estilo, vamos olhar para o que simplesmente agrada você. Sem certo ou errado: é só reparar na primeira reação.',
    learn: ['Gostar é diferente de usar: aqui vale só o que agrada os seus olhos.', 'A primeira reação costuma ser a mais sincera. Não precisa justificar.', 'Se nada fizer sentido, “Nenhuma dessas” também é uma resposta que ensina.'],
    questions: [
      pick('g-imagens', 'Destas quatro atmosferas, quais fazem você querer olhar mais?', [
        o('aconchegante', 'Aconchegante', ['aconchego', 'macio', 'quentes'], { k: 'room', s: 'aconchegante' }, 'Você foi para o lado do aconchego: tecidos, luz quente, conforto.'),
        o('minimal', 'Limpa e calma', ['ambiente-minimal', 'calma', 'neutras', 'st:minimalista'], { k: 'room', s: 'minimal' }, 'Espaço livre e pouca coisa parecem trazer calma.'),
        o('colorido', 'Colorida e viva', ['vibrantes', 'mistura-cores', 'alegria', 'st:maximalista'], { k: 'room', s: 'colorido' }, 'Cor e movimento parecem animar você.'),
        o('mistico', 'Misteriosa', ['escuras', 'misterio', 'luz-baixa', 'st:mistico'], { k: 'room', s: 'mistico' }, 'Luz baixa e tons profundos chamaram você.'),
      ], true),
      react('g-curvas', 'Como você se sente olhando para estas formas?', { k: 'shape', s: 'curvas' }, ['curvas', 'organico', 'leveza'], 'Formas curvas costumam passar suavidade e movimento.'),
      react('g-retas', 'E para estas?', { k: 'shape', s: 'retas' }, ['retas', 'geometrico', 'ordem'], 'Linhas retas costumam passar firmeza, ordem e clareza.'),
      scale('g-quantidade', 'Quando algo é bonito para você, ele costuma ser…', 'Simples, com pouca coisa', 'Cheio de detalhes', ['sem-detalhes', 'st:minimalista'], ['detalhes', 'ornamentado', 'st:maximalista']),
      pick('g-palavras', 'Quais palavras você gostaria que descrevessem as coisas ao seu redor?', [o('delicado', 'Delicado', ['delicadeza']), o('forte', 'Forte', ['forca']), o('calmo', 'Calmo', ['calma']), o('alegre', 'Alegre', ['alegria']), o('misterioso', 'Misterioso', ['misterio']), o('sofisticado', 'Sofisticado', ['sofisticacao']), o('livre', 'Livre', ['liberdade']), o('aconchegante', 'Aconchegante', ['aconchego']), o('criativo', 'Criativo', ['criatividade']), o('nostalgico', 'Nostálgico', ['nostalgia']), o('organizado', 'Organizado', ['ordem']), o('leve', 'Leve', ['leveza'])], true),
      text('g-sempre', 'Tem alguma coisa (um objeto, uma cor, um lugar) que você acha bonita desde sempre?', 'Pode ser bem simples: o cheiro de uma casa, a cor de um vestido antigo, uma paisagem.'),
    ],
  },
  {
    key: 'cores', name: 'Minhas cores', color: '#e07a5f',
    intro: 'Agora as cores. Vamos ver para onde os seus olhos vão: quente ou frio, claro ou escuro, vivo ou suave. Isso não é análise de coloração pessoal: é só do que você gosta.',
    learn: ['Temperatura: cores quentes (vermelho, laranja, amarelo) e frias (azul, verde-azulado, violeta).', 'Luminosidade: o quanto a cor é clara ou escura.', 'Saturação: o quanto ela é viva ou apagada.'],
    questions: [
      { id: 'c-amo', kind: 'colors', prompt: 'Toque nas cores que você ama olhar (quantas quiser).', colors: WIDE_COLORS },
      { id: 'c-evito', kind: 'colors', prompt: 'E nas que você não gosta muito.', colors: WIDE_COLORS, neg: true },
      pick('c-temp', 'Qual destas paletas parece mais com você?', [
        o('quente', 'Quente', ['quentes', 'terrosas'], { k: 'pal', c: ['#e07a5f', '#c9a227', '#8b5a3c', '#f5e6a3', '#7b1e2b'] }, 'A paleta quente tem energia e aconchego.'),
        o('fria', 'Fria', ['frias', 'azuis'], { k: 'pal', c: ['#1f3a5f', '#5b7a99', '#a8c8ec', '#64c2a6', '#c8b6e2'] }, 'A paleta fria traz calma e frescor.'),
        o('neutra', 'Neutra', ['neutras'], { k: 'pal', c: ['#f5f0e6', '#d9c2a5', '#808080', '#3b3b3b', '#5b3a29'] }, 'Os neutros dão base e tranquilidade.'),
        o('mista', 'Misturada', ['mistura-cores'], { k: 'pal', c: ['#d6336c', '#2a9d8f', '#f1c40f', '#6a4c93', '#e67e22'] }, 'Misturar temperaturas e cores parece ter a ver com você.'),
      ]),
      pick('c-quente-qual', 'Dentro das quentes, qual família agrada mais?', [o('terra', 'Terrosas (terracota, caramelo)', ['terrosas'], { k: 'pal', c: ['#e07a5f', '#8b5a3c', '#b8977a', '#5b3a29'] }), o('solar', 'Solares (amarelo, laranja, coral)', ['vibrantes', 'alegria'], { k: 'pal', c: ['#f1c40f', '#e67e22', '#f28c5b', '#f5e6a3'] }), o('vinho', 'Profundas (vinho, mostarda escura)', ['escuras'], { k: 'pal', c: ['#7b1e2b', '#c9a227', '#3a2a22', '#8b5a3c'] }), o('rosadas', 'Rosadas quentes', ['rosados'], { k: 'pal', c: ['#e8a0a8', '#f28c5b', '#b5838d', '#efe3d0'] })], true, { showIf: liked('c-temp', 'quente', 'mista') }),
      pick('c-fria-qual', 'Dentro das frias, qual família agrada mais?', [o('azuis', 'Azuis', ['azuis'], { k: 'pal', c: ['#1f3a5f', '#3a7bd5', '#a8c8ec', '#5b7a99'] }), o('verdes', 'Verdes-azulados', ['verdes'], { k: 'pal', c: ['#2a9d8f', '#64c2a6', '#1f4d3a', '#a8c3a0'] }), o('roxos', 'Lilases e roxos', ['roxos'], { k: 'pal', c: ['#c8b6e2', '#6a4c93', '#4b2c5e', '#b9a2d8'] }), o('gelo', 'Gelo e cinzas', ['claras', 'neutras'], { k: 'pal', c: ['#ffffff', '#c8c8c8', '#a8c8ec', '#808080'] })], true, { showIf: liked('c-temp', 'fria', 'mista') }),
      pick('c-luz', 'E quanto à claridade?', [
        o('claras', 'Claras e suaves', ['claras', 'pastel'], { k: 'pal', c: ['#f4c6cc', '#f5e6a3', '#a8c8ec', '#c8b6e2', '#efe3d0'] }),
        o('medias', 'Médias', [], { k: 'pal', c: ['#b5838d', '#7a8b5c', '#5b7a99', '#b8977a', '#e07a5f'] }),
        o('escuras', 'Escuras e profundas', ['escuras'], { k: 'pal', c: ['#7b1e2b', '#1f3a5f', '#4b2c5e', '#1f4d3a', '#3a2a22'] }),
      ], true),
      scale('c-contraste', 'Num look ou num ambiente, você prefere…', 'Tudo próximo e suave', 'Claro e escuro bem marcados', ['contraste-baixo'], ['contraste-alto']),
      react('c-mono', 'O que acha de tudo numa cor só, mudando só o tom?', { k: 'pal', c: ['#5b3a29', '#8b5a3c', '#b8977a', '#d9c2a5', '#efe3d0'] }, ['monocromia', 'neutras'], 'Tom sobre tom cria unidade; a graça fica na textura.'),
      text('c-memoria', 'Alguma cor traz uma lembrança boa para você? Qual e por quê?'),
    ],
  },
  {
    key: 'formas', name: 'Formas e linhas', color: '#6a4c93',
    intro: 'Toda roupa, objeto e ambiente é feito de formas. Umas passam suavidade, outras firmeza. Vamos ver quais combinam com o seu olhar.',
    learn: ['Curvas: suavidade, movimento, acolhimento.', 'Retas e ângulos: firmeza, ordem, modernidade.', 'Orgânico: formas da natureza, irregulares e vivas.'],
    questions: [
      react('f-geo', 'Formas geométricas e organizadas:', { k: 'shape', s: 'geometrico' }, ['geometrico', 'ordem']),
      react('f-org', 'Formas orgânicas, como da natureza:', { k: 'shape', s: 'organico' }, ['organico', 'curvas']),
      pick('f-equilibrio', 'Qual destas composições é mais agradável?', [o('sim', 'Simétrica', ['simetria', 'ordem'], { k: 'shape', s: 'simetria' }, 'A simetria traz sensação de equilíbrio e calma.'), o('assim', 'Assimétrica', ['assimetria', 'criatividade'], { k: 'shape', s: 'assimetria' }, 'A assimetria traz movimento e surpresa.')]),
      scale('f-detalhe', 'Em roupas e objetos, você prefere…', 'Linhas limpas, sem enfeite', 'Laços, babados, bordados', ['sem-detalhes', 'retas'], ['detalhes', 'curvas']),
      pick('f-objetos', 'Qual destes detalhes você mais gosta de ver numa peça?', [o('laco', 'Laço', ['detalhes', 'st:romantico']), o('botoes', 'Botões bonitos', ['detalhes', 'st:classico']), o('recorte', 'Recortes geométricos', ['geometrico', 'st:contemporaneo']), o('franja', 'Franjas', ['st:boemio']), o('babado', 'Babado', ['curvas', 'detalhes', 'st:romantico']), o('nenhum', 'Nenhum detalhe', ['sem-detalhes', 'st:minimalista'])], true),
    ],
  },
  {
    key: 'texturas', name: 'Texturas e materiais', color: '#8b5a3c',
    intro: 'Textura é como a superfície é (ou parece ser). Ela muda tudo: o mesmo vestido em cetim ou em linho conta histórias diferentes.',
    learn: ['Brilho reflete a luz; fosco absorve.', 'Fluido escorre e se move; estruturado mantém a forma.', 'Textura visual: o olho “sente” sem tocar.'],
    questions: [
      pick('t-gosto', 'Quais texturas você tem vontade de tocar?', [
        o('tricot', 'Tricô', ['macio', 'aconchego'], { k: 'tex', t: 'tricot' }), o('linho', 'Linho', ['materiais-naturais', 'fosco'], { k: 'tex', t: 'linho' }), o('veludo', 'Veludo', ['macio', 'sofisticacao'], { k: 'tex', t: 'veludo' }), o('brilho', 'Cetim e brilho', ['brilho'], { k: 'tex', t: 'brilho' }),
        o('renda', 'Renda', ['rendado', 'delicadeza'], { k: 'tex', t: 'renda' }), o('couro', 'Couro', ['couro', 'forca'], { k: 'tex', t: 'couro' }), o('palha', 'Palha', ['materiais-naturais'], { k: 'tex', t: 'palha' }), o('marmore', 'Mármore', ['sofisticacao'], { k: 'tex', t: 'marmore' }),
      ], true),
      scale('t-fluido', 'Você se sente mais atraída por tecidos…', 'Fluidos, que se movem', 'Estruturados, que seguram a forma', ['fluido'], ['estruturado']),
      scale('t-brilho', 'E quanto ao brilho?', 'Tudo fosco', 'Gosto de brilho', ['fosco'], ['brilho']),
      text('t-toque', 'Tem algum tecido ou material que você não suporta? E algum que é puro conforto?', 'Isso ajuda a entender o que fica fora da sua identidade, mesmo sendo bonito para os outros.'),
    ],
  },
  {
    key: 'estampas', name: 'Estampas', color: '#d6336c',
    intro: 'Estampa é desenho na superfície. O tamanho, a cor e o tipo mudam totalmente a sensação: um poá miúdo é delicado; um floral grande é festivo.',
    learn: ['Estampas pequenas parecem mais discretas; grandes chamam atenção.', 'Padronagem é quando o desenho se repete com ordem (xadrez, listras).', 'Liso também é uma escolha: dá destaque à forma e ao tecido.'],
    questions: [
      react('e-floral', 'Floral:', { k: 'tex', t: 'floral' }, ['floral', 'st:romantico']),
      pick('e-floral-tam', 'Que floral parece mais com você?', [o('miudo', 'Miúdo e delicado', ['delicadeza', 'st:campestre']), o('grande', 'Grande e marcante', ['vibrantes', 'st:tropical']), o('aquarela', 'Aquarelado e suave', ['pastel', 'st:etereo']), o('escuro', 'Fundo escuro', ['escuras', 'st:sombrio'])], true, { showIf: liked('e-floral', 'gosto', 'talvez') }),
      react('e-listras', 'Listras:', { k: 'tex', t: 'listras' }, ['listras', 'st:classico']),
      react('e-poa', 'Poá:', { k: 'tex', t: 'poa' }, ['poa', 'st:vintage']),
      react('e-xadrez', 'Xadrez:', { k: 'tex', t: 'xadrez' }, ['xadrez', 'st:preppy']),
      react('e-geo', 'Geométrica:', { k: 'tex', t: 'geometrica' }, ['estampa-geometrica', 'st:retro']),
      react('e-abs', 'Abstrata:', { k: 'tex', t: 'abstrata' }, ['estampa-abstrata', 'st:artistico']),
      react('e-animal', 'Animal:', { k: 'tex', t: 'animal' }, ['estampa-animal']),
      scale('e-liso', 'No dia a dia, você se vê mais…', 'Com peças lisas', 'Com estampas', ['liso'], ['mistura-cores']),
    ],
  },
  {
    key: 'estilo-pessoal', name: 'Meu estilo pessoal', color: '#2a9d8f',
    intro: 'Aqui separamos duas coisas: achar uma peça bonita e querer vestir essa peça. As duas são verdadeiras, e a diferença entre elas diz muito.',
    learn: ['Você pode admirar uma peça e não querer usar: tudo bem.', 'Conforto, rotina e como você quer se sentir também contam.', 'Para cada silhueta, responda duas vezes: se acha bonita e se usaria.'],
    questions: [
      pick('ep-bonita', 'Quais destas silhuetas você acha bonitas?', [
        o('fluida', 'Fluida', ['fluido', 'st:romantico'], { k: 'sil', s: 'fluida' }), o('estruturada', 'Estruturada', ['estruturado', 'st:dramatico'], { k: 'sil', s: 'estruturada' }), o('ampla', 'Ampla', ['amplo', 'st:contemporaneo'], { k: 'sil', s: 'ampla' }), o('cintura', 'Cintura marcada', ['cintura', 'st:vintage'], { k: 'sil', s: 'cintura' }),
        o('justa', 'Justa', ['justo'], { k: 'sil', s: 'justa' }), o('evase', 'Evasê', ['evase'], { k: 'sil', s: 'evase' }), o('alfaiataria', 'Alfaiataria', ['alfaiataria', 'st:classico'], { k: 'sil', s: 'alfaiataria' }), o('camadas', 'Camadas', ['camadas', 'st:boemio'], { k: 'sil', s: 'camadas' }),
      ], true),
      pick('ep-usaria', 'E quais você usaria de verdade no seu dia a dia?', [
        o('fluida', 'Fluida', ['fluido'], { k: 'sil', s: 'fluida' }), o('estruturada', 'Estruturada', ['estruturado'], { k: 'sil', s: 'estruturada' }), o('ampla', 'Ampla', ['amplo', 'conforto'], { k: 'sil', s: 'ampla' }), o('cintura', 'Cintura marcada', ['cintura'], { k: 'sil', s: 'cintura' }),
        o('justa', 'Justa', ['justo'], { k: 'sil', s: 'justa' }), o('evase', 'Evasê', ['evase'], { k: 'sil', s: 'evase' }), o('alfaiataria', 'Alfaiataria', ['alfaiataria'], { k: 'sil', s: 'alfaiataria' }), o('camadas', 'Camadas', ['camadas'], { k: 'sil', s: 'camadas' }),
      ], true),
      text('ep-diferenca', 'Tem alguma peça que você acha linda mas não usaria? O que segura você?', 'Pode ser conforto, ocasião, insegurança, opinião dos outros, preço… Não precisa ter resposta pronta.', { showIf: (a) => { const b = a('ep-bonita')?.choices ?? []; const u = a('ep-usaria')?.choices ?? []; return b.some((x) => !u.includes(x)) } }),
      scale('ep-conforto', 'Na hora de se vestir, o que pesa mais?', 'Conforto', 'Expressão', ['conforto'], ['criatividade']),
      pick('ep-sentir', 'Como você quer se sentir com a roupa que veste?', [o('confortavel', 'Confortável', ['conforto']), o('confiante', 'Confiante', ['forca']), o('delicada', 'Delicada', ['delicadeza']), o('livre', 'Livre', ['liberdade']), o('elegante', 'Elegante', ['sofisticacao']), o('criativa', 'Criativa', ['criatividade']), o('invisivel', 'Discreta', ['sem-detalhes']), o('notada', 'Notada', ['acessorios-marcantes', 'st:dramatico'])], true),
      text('ep-roupa-favorita', 'Qual é a roupa (ou o look) em que você mais se sente você? Descreva.'),
    ],
  },
  {
    key: 'detalhes', name: 'Acessórios, maquiagem e cabelo', color: '#c9a227',
    intro: 'Os detalhes do rosto e das mãos completam a imagem. Aqui também vale separar o que você admira do que você quer usar.',
    learn: ['Acessórios podem ser o ponto focal do look.', 'Maquiagem e cabelo são escolhas de expressão, não obrigação.', 'Responda sobre o que você gosta de ver, não só do que costuma fazer.'],
    questions: [
      pick('d-acess', 'Que tipo de acessório chama a sua atenção?', [o('delicado', 'Delicados', ['acessorios-delicados', 'delicadeza'], { k: 'acc', s: 'delicado' }), o('marcante', 'Marcantes', ['acessorios-marcantes', 'forca'], { k: 'acc', s: 'marcante' }), o('perolas', 'Pérolas', ['perolas', 'st:classico'], { k: 'acc', s: 'perolas' }), o('natural', 'Naturais (madeira, pedra)', ['materiais-naturais', 'st:natural'], { k: 'acc', s: 'natural' })], true),
      pick('d-metal', 'Dourado ou prateado?', [o('dourado', 'Dourado', ['dourado', 'quentes'], { k: 'acc', s: 'dourado' }), o('prata', 'Prateado', ['prateado', 'frias'], { k: 'acc', s: 'prata' }), o('os-dois', 'Os dois', ['mistura-cores'])]),
      pick('d-make', 'Qual maquiagem você acha mais bonita?', [o('natural', 'Natural', ['maquiagem-natural'], { k: 'face', s: 'natural' }), o('glow', 'Pele iluminada', ['brilho', 'st:etereo'], { k: 'face', s: 'glow' }), o('olho', 'Olho marcado', ['maquiagem-marcante', 'misterio'], { k: 'face', s: 'olho' }), o('boca', 'Boca em destaque', ['maquiagem-marcante'], { k: 'face', s: 'boca' }), o('grafico', 'Gráfica, criativa', ['criatividade', 'st:artistico'], { k: 'face', s: 'grafico' })], true),
      pick('d-cabelo', 'E no cabelo?', [o('solto', 'Solto e natural', ['cabelo-natural'], { k: 'hair', s: 'solto' }), o('ondas', 'Ondas marcadas', ['cabelo-produzido', 'st:glamouroso'], { k: 'hair', s: 'ondas' }), o('preso', 'Preso e polido', ['cabelo-produzido', 'ordem'], { k: 'hair', s: 'preso' }), o('tranca', 'Tranças', ['st:boemio'], { k: 'hair', s: 'tranca' }), o('curto', 'Curto', ['forca'], { k: 'hair', s: 'curto' }), o('liso', 'Liso', ['retas'], { k: 'hair', s: 'liso' })], true),
      text('d-ritual', 'Existe algum detalhe que é “a sua marca”? (um batom, um anel, um perfume, um penteado)'),
    ],
  },
  {
    key: 'ambientes', name: 'Ambientes e atmosferas', color: '#7a8b5c',
    intro: 'A sua identidade visual não mora só no armário: está na casa, nos lugares que você ama e na luz de que você gosta.',
    learn: ['Ambientes ensinam sobre cores, texturas e sensações.', 'Repare na luz: quente, fria, baixa ou natural.', 'Um lugar pode ser bonito e mesmo assim não ser “o seu”.'],
    questions: [
      react('a-natural', 'Um ambiente natural, com plantas e madeira:', { k: 'room', s: 'natural' }, ['plantas', 'materiais-naturais', 'st:natural'], 'Natureza dentro de casa costuma trazer calma.'),
      react('a-boemio', 'Um ambiente boêmio, cheio de histórias:', { k: 'room', s: 'boemio' }, ['ambiente-cheio', 'st:boemio'], 'Objetos e camadas contam histórias.'),
      react('a-classico', 'Um ambiente clássico:', { k: 'room', s: 'classico' }, ['simetria', 'st:classico'], 'Simetria e madeira passam ordem e tradição.'),
      react('a-industrial', 'Um ambiente industrial:', { k: 'room', s: 'industrial' }, ['retas', 'st:urbano'], 'Concreto e metal passam força e cidade.'),
      react('a-romantico', 'Um ambiente romântico:', { k: 'room', s: 'romantico' }, ['curvas', 'pastel', 'st:romantico'], 'Tons claros e curvas passam leveza.'),
      pick('a-luz', 'Que luz você prefere?', [o('quente', 'Quente, amarelada', ['aconchego', 'quentes'], { k: 'light', s: 'quente' }), o('fria', 'Branca e clara', ['frias', 'ordem'], { k: 'light', s: 'fria' }), o('natural', 'Natural, de janela', ['luz-natural'], { k: 'light', s: 'natural' }), o('baixa', 'Baixa, de velas', ['luz-baixa', 'misterio'], { k: 'light', s: 'dramatica' }), o('suave', 'Suave e difusa', ['leveza'], { k: 'light', s: 'suave' })], true),
      text('a-lugar', 'Descreva um lugar (real ou imaginado) onde você se sente totalmente em casa.'),
    ],
  },
  {
    key: 'universo', name: 'Meu universo estético', color: '#4b2c5e',
    intro: 'Universo estético é tudo o que alimenta o seu olhar: filmes, épocas, personagens, artistas, lugares, livros, músicas. Ele vai além da roupa.',
    learn: ['Referências podem vir de qualquer lugar.', 'Guarde as imagens no Arquivo visual e crie categorias do seu jeito.', 'Não precisa ter uma lista longa: comece por uma.'],
    questions: [
      pick('u-epocas', 'Alguma época chama a sua atenção?', [o('antiga', 'Antiguidade e mitologia', ['st:mistico', 'ornamentado']), o('vitoriana', 'Séculos 18 e 19', ['st:romantico', 'detalhes']), o('20', 'Anos 20 a 50', ['st:vintage', 'nostalgia']), o('60', 'Anos 60 e 70', ['st:retro', 'vibrantes']), o('80', 'Anos 80 e 90', ['vibrantes', 'st:urbano']), o('hoje', 'Hoje', ['st:contemporaneo']), o('futuro', 'Futurista', ['geometrico', 'brilho'])], true),
      pick('u-fontes', 'De onde vêm as suas referências?', [o('filmes', 'Filmes e séries'), o('livros', 'Livros'), o('arte', 'Arte e museus', ['criatividade']), o('natureza', 'Natureza', ['plantas', 'organico']), o('viagens', 'Viagens'), o('pessoas', 'Pessoas próximas'), o('redes', 'Redes sociais'), o('musica', 'Música')], true),
      text('u-personagem', 'Tem algum personagem, artista ou pessoa cujo visual você admira? O que você admira nele?'),
      text('u-filme', 'Um filme, livro ou lugar cuja atmosfera você gostaria de carregar com você?'),
      text('u-categorias', 'Se você fosse organizar o seu universo em categorias, quais seriam? (ex.: Florestas, Cinema francês, Cerâmica)', 'Depois você pode criar essas categorias no Arquivo visual.'),
    ],
  },
  {
    key: 'combinacoes', name: 'Minhas combinações', color: '#2e8b57',
    intro: 'Agora vamos juntar: cores com cores, peças com peças, texturas com texturas. Combinar é onde o gosto vira estilo.',
    learn: ['Uma base neutra deixa um ponto de cor brilhar.', 'Contraste de textura (tricô + cetim) dá interesse sem precisar de cor.', 'Use o Laboratório para testar combinações e salvar as que gostar.'],
    questions: [
      pick('cb-pares', 'Quais pares de cores você usaria juntos?', [
        o('azul-laranja', 'Azul e laranja', ['contraste-alto', 'vibrantes'], { k: 'pal', c: ['#1f3a5f', '#e67e22'] }), o('rosa-verde', 'Rosa e verde', ['rosados', 'verdes'], { k: 'pal', c: ['#f4c6cc', '#7a8b5c'] }), o('bege-branco', 'Bege e branco', ['neutras', 'contraste-baixo'], { k: 'pal', c: ['#d9c2a5', '#ffffff'] }),
        o('preto-vermelho', 'Preto e vermelho', ['contraste-alto', 'escuras'], { k: 'pal', c: ['#000000', '#c0392b'] }), o('lilas-amarelo', 'Lilás e amarelo', ['pastel'], { k: 'pal', c: ['#c8b6e2', '#f5e6a3'] }), o('marinho-caramelo', 'Marinho e caramelo', ['st:classico'], { k: 'pal', c: ['#1f3a5f', '#8b5a3c'] }),
      ], true),
      pick('cb-textura', 'Qual mistura de texturas parece com você?', [o('tricot-cetim', 'Tricô + cetim', ['macio', 'brilho']), o('linho-palha', 'Linho + palha', ['materiais-naturais']), o('couro-renda', 'Couro + renda', ['couro', 'rendado']), o('jeans-seda', 'Jeans + seda', ['st:urbano', 'fluido']), o('veludo-metal', 'Veludo + metal', ['sofisticacao', 'brilho'])], true),
      scale('cb-regra', 'Combinar, para você, é…', 'Seguir o que eu sei que funciona', 'Arriscar e testar', ['ordem', 'st:classico'], ['criatividade', 'st:artistico']),
      text('cb-favorita', 'Descreva uma combinação (de roupa, de cores, de objetos) que você acha perfeita.'),
    ],
  },
  {
    key: 'referencias', name: 'Referências e inspirações', color: '#5b7a99',
    intro: 'Referência é uma imagem que conversa com você. Aqui você olha para o que já guardou e procura o que essas imagens têm em comum.',
    learn: ['Guarde no Arquivo visual tudo o que chamar a sua atenção.', 'Depois, compare: o que se repete? Cores? Luz? Formas?', 'O que se repete é pista, não regra.'],
    questions: [
      text('r-comum', 'Olhe as últimas imagens que você salvou (no Arquivo ou no celular). O que elas têm em comum?', 'Repare em cores, luz, formas, texturas e no clima.'),
      pick('r-repete', 'O que mais se repete nas suas referências?', [o('cores', 'As mesmas cores'), o('luz', 'O tipo de luz', ['luz-natural']), o('natureza', 'Natureza', ['plantas']), o('pessoas', 'Pessoas e roupas'), o('lugares', 'Lugares e casas'), o('objetos', 'Objetos e detalhes', ['detalhes']), o('arte', 'Arte e texturas', ['criatividade'])], true),
      text('r-surpresa', 'Alguma referência sua surpreende você? Por que acha que ela chamou a sua atenção?'),
    ],
  },
  {
    key: 'sensacoes', name: 'Sensações e palavras', color: '#b9a2d8',
    intro: 'A imagem que você passa é feita de sensações. Aqui você escolhe as palavras que quer carregar e as que prefere deixar de lado.',
    learn: ['Palavras ajudam a escolher: “isso é delicado? é a minha cara?”.', 'Você pode ter palavras diferentes para o trabalho, a casa e a festa.', 'Elas podem mudar com o tempo.'],
    questions: [
      pick('s-quero', 'Que palavras você quer que as pessoas sintam quando veem você?', [o('acolhedora', 'Acolhedora', ['aconchego']), o('forte', 'Forte', ['forca']), o('delicada', 'Delicada', ['delicadeza']), o('elegante', 'Elegante', ['sofisticacao']), o('criativa', 'Criativa', ['criatividade']), o('misteriosa', 'Misteriosa', ['misterio']), o('leve', 'Leve', ['leveza']), o('alegre', 'Alegre', ['alegria']), o('serena', 'Serena', ['calma']), o('livre', 'Livre', ['liberdade']), o('original', 'Original', ['criatividade'])], true),
      pick('s-nao', 'E alguma que não tem nada a ver com você?', [o('acolhedora', 'Acolhedora'), o('forte', 'Forte'), o('delicada', 'Delicada'), o('elegante', 'Elegante'), o('criativa', 'Criativa'), o('misteriosa', 'Misteriosa'), o('leve', 'Leve'), o('alegre', 'Alegre'), o('serena', 'Serena'), o('livre', 'Livre'), o('original', 'Original')], true),
      { id: 's-palavra', kind: 'react', prompt: 'Como esta palavra soa para você?', art: { k: 'word', w: 'delicadeza', c: ['#f4c6cc', '#6a4c93'], f: 'script' }, traits: ['delicadeza'] },
      { id: 's-palavra2', kind: 'react', prompt: 'E esta?', art: { k: 'word', w: 'presença', c: ['#000000', '#d4af37'], f: 'sans' }, traits: ['forca'] },
      text('s-tres', 'Se a sua identidade visual tivesse três palavras, quais seriam?', 'Pode mudar sempre que quiser.'),
    ],
  },
  {
    key: 'construindo', name: 'Construindo minha identidade', color: '#a8336a',
    intro: 'Hora de juntar as peças. Olhe as hipóteses, aceite as que fazem sentido, recuse as que não, e escreva com as suas palavras.',
    learn: ['Nada aqui é definitivo nem uma caixa única.', 'Você pode ter vários estilos ao mesmo tempo.', 'O Perfil fica em Meu estilo e pode ser editado sempre.'],
    questions: [
      text('ci-hoje', 'Como você descreveria o seu estilo hoje, com as suas palavras?'),
      text('ci-desejo', 'E como você gostaria que ele fosse?', 'Atual e desejado podem ser parecidos ou bem diferentes. Os dois valem.'),
      pick('ci-estilos', 'Destes estilos, quais têm alguma coisa sua? (Veja cada um na Biblioteca estética)', [o('romantico', 'Romântico', ['st:romantico']), o('classico', 'Clássico', ['st:classico']), o('minimalista', 'Minimalista', ['st:minimalista']), o('vintage', 'Vintage', ['st:vintage']), o('boemio', 'Boêmio', ['st:boemio']), o('natural', 'Natural', ['st:natural']), o('dramatico', 'Dramático', ['st:dramatico']), o('artistico', 'Artístico', ['st:artistico']), o('contemporaneo', 'Contemporâneo', ['st:contemporaneo']), o('mistico', 'Místico', ['st:mistico']), o('delicado', 'Delicado', ['st:delicado']), o('elegante', 'Elegante', ['st:elegante']), o('urbano', 'Urbano', ['st:urbano']), o('retro', 'Retrô', ['st:retro'])], true),
      text('ci-primeiro-passo', 'Qual seria um primeiro passo pequeno para chegar mais perto do estilo que você deseja?', 'Ex.: testar uma cor nova num acessório, montar um painel, separar as peças que mais usa.'),
    ],
  },
  {
    key: 'evolucao', name: 'Minha identidade em evolução', color: '#1f3a5f',
    intro: 'Identidade não é uma chegada: muda com a vida. Volte aqui de tempos em tempos para ver o que ficou, o que mudou e o que você quer explorar.',
    learn: ['Em Minha evolução você registra um retrato do momento.', 'Os retratos antigos ficam congelados: não mudam quando o perfil muda.', 'Compare dois momentos para ver o caminho.'],
    questions: [
      text('ev-mudou', 'O que mudou no seu gosto desde a última vez que você pensou nisso?'),
      text('ev-ficou', 'E o que continua igual, como uma raiz?'),
      text('ev-explorar', 'O que você quer explorar a partir de agora?', 'Isso também pode virar um painel ou um teste no Laboratório.'),
    ],
  },
]

/** Testes rápidos do Laboratório: comparações soltas, fora da Jornada (respondem do mesmo jeito e somam nas hipóteses). */
export const TESTS: Question[] = [
  pick('tt-1', 'Qual destas texturas você colocaria num casaco?', [o('tricot', 'Tricô', ['macio'], { k: 'tex', t: 'tricot' }), o('couro', 'Couro', ['couro'], { k: 'tex', t: 'couro' }), o('veludo', 'Veludo', ['macio', 'sofisticacao'], { k: 'tex', t: 'veludo' }), o('linho', 'Linho', ['materiais-naturais'], { k: 'tex', t: 'linho' })]),
  pick('tt-2', 'Qual ambiente para ler um livro?', [o('aconchegante', 'Aconchegante', ['aconchego'], { k: 'room', s: 'aconchegante' }), o('natural', 'Natural', ['plantas'], { k: 'room', s: 'natural' }), o('classico', 'Clássico', ['st:classico'], { k: 'room', s: 'classico' }), o('mistico', 'Misterioso', ['misterio'], { k: 'room', s: 'mistico' })]),
  react('tt-3', 'Paleta de outono:', { k: 'pal', c: ['#7b1e2b', '#c9a227', '#8b5a3c', '#7a8b5c', '#e07a5f'] }, ['quentes', 'terrosas']),
  react('tt-4', 'Paleta de inverno:', { k: 'pal', c: ['#000000', '#ffffff', '#1f3a5f', '#4b2c5e', '#c8c8c8'] }, ['frias', 'contraste-alto']),
  react('tt-5', 'Paleta de primavera:', { k: 'pal', c: ['#f4c6cc', '#f5e6a3', '#a8c3a0', '#f28c5b', '#a8c8ec'] }, ['pastel', 'claras']),
  react('tt-6', 'Paleta de verão:', { k: 'pal', c: ['#c8b6e2', '#a8c8ec', '#b5838d', '#5b7a99', '#efe3d0'] }, ['frias', 'contraste-baixo']),
  pick('tt-7', 'Para uma festa, qual silhueta?', [o('fluida', 'Fluida', ['fluido'], { k: 'sil', s: 'fluida' }), o('justa', 'Justa', ['justo'], { k: 'sil', s: 'justa' }), o('estruturada', 'Estruturada', ['estruturado'], { k: 'sil', s: 'estruturada' }), o('evase', 'Evasê', ['evase'], { k: 'sil', s: 'evase' })]),
  react('tt-8', 'Composição assimétrica:', { k: 'shape', s: 'assimetria' }, ['assimetria']),
  pick('tt-9', 'Qual estampa num lenço?', [o('floral', 'Floral', ['floral'], { k: 'tex', t: 'floral' }), o('geo', 'Geométrica', ['estampa-geometrica'], { k: 'tex', t: 'geometrica' }), o('poa', 'Poá', ['poa'], { k: 'tex', t: 'poa' }), o('animal', 'Animal', ['estampa-animal'], { k: 'tex', t: 'animal' })]),
  react('tt-10', 'Luz de velas:', { k: 'light', s: 'dramatica' }, ['luz-baixa', 'misterio']),
  react('tt-11', 'Luz natural de manhã:', { k: 'light', s: 'natural' }, ['luz-natural', 'calma']),
  pick('tt-12', 'Qual destes detalhes num vestido?', [o('laco', 'Laço', ['detalhes']), o('fenda', 'Fenda', ['st:glamouroso']), o('bolsos', 'Bolsos', ['conforto', 'st:utilitario']), o('nenhum', 'Nenhum', ['sem-detalhes'])]),
]

export const stageByKey = (k: string) => STAGES.find((s) => s.key === k)
export const visibleQuestions = (stage: Stage, a: AnswerLookup) => stage.questions.filter((q) => !q.showIf || q.showIf(a))
export const questionById = (id: string): { stage: string; q: Question } | null => {
  for (const s of STAGES) for (const q of s.questions) if (q.id === id) return { stage: s.key, q }
  const t = TESTS.find((q) => q.id === id)
  return t ? { stage: 'teste', q: t } : null
}
