import type { SpiritBook, SpiritField, SpiritKind, SpiritOrigin } from './entities'
import { MOON_PHASE_NAMES } from '@/lib/moon'

/**
 * A estrutura inicial da Espiritualidade (28/12). Só nomes de capítulos, assuntos e campos: nada de conteúdo espiritual pronto.
 * Tudo aqui é criado uma vez e depois é dela: renomeia, move, apaga e acrescenta à vontade.
 * `shows`: o capítulo mostra registros que moram em outro lugar (celebrações, propriedades, cartas), sem copiar.
 */
export type SeedChapter = { t: string; k?: string; icon?: string; tpl?: string; shows?: 'saba' | 'esba' | 'propriedade' | 'taro' | 'cigano'; byProperty?: boolean; type?: string; kind?: SpiritKind; kids?: (SeedChapter | string)[] }

const PANTEOES = ['Grego', 'Romano', 'Nórdico', 'Egípcio']
const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']
const page = (t: string): SeedChapter => ({ t, kind: 'pagina' })

export const GRIMORIO_BRUXARIA: SeedChapter[] = [
  { t: 'Sobre a Bruxaria', icon: '📖', kids: [page('Bruxaria'), page('Wicca'), page('História'), page('Tradições'), page('Termos')] },
  { t: 'Divindades e Cosmologia', icon: '🌌', tpl: 'divindade', kids: [page('A Deusa'), page('O Deus'), { t: 'Panteões', tpl: 'divindade', kids: PANTEOES.map((t) => ({ t, tpl: 'divindade' })) }, page('Cosmologia')] },
  {
    t: 'Tempo Sagrado',
    k: 'tempo',
    icon: '🌙',
    kids: [{ t: 'Sabás', shows: 'saba' }, { t: 'Esbás', shows: 'esba' }, { t: 'Fases da Lua', k: 'fases', kids: MOON_PHASE_NAMES.map((t) => ({ t, k: `fase-${t}`, kind: 'pagina' as const })) }, { t: 'Dias da semana', kids: DIAS.map(page) }],
  },
  { t: 'Altar e Ferramentas', icon: '🕯️', tpl: 'ferramenta', kids: [page('Altar'), { t: 'Instrumentos', tpl: 'ferramenta' }, { t: 'Velas', tpl: 'cor' }, { t: 'Incensos', tpl: 'conceito' }, page('Anel')] },
  { t: 'Propriedades Mágicas', icon: '✨', shows: 'propriedade' },
  { t: 'Estrutura Ritualística', icon: '⭕', kids: [page('Ritual'), page('Etapas do ritual'), page('Círculo'), page('Consagração'), page('Invocação')] },
  { t: 'Alquimia', icon: '⚗️', kids: ['Óleos', 'Poções', 'Banhos'].map((t) => ({ t, tpl: 'conceito' })) },
  {
    t: 'Enciclopédia dos Elementos',
    icon: '🌿',
    kids: [
      { t: 'Ervas', tpl: 'erva' },
      { t: 'Cristais', tpl: 'cristal' },
      { t: 'Cores', tpl: 'cor' },
      { t: 'Elementos', tpl: 'elemento', kids: ['Terra', 'Fogo', 'Ar', 'Água', 'Espírito'].map((t) => ({ t, kind: 'ficha' as const, tpl: 'elemento' })) },
      { t: 'Planetas', tpl: 'planeta' },
      { t: 'Números', tpl: 'numero' },
      { t: 'Elementais', tpl: 'conceito' },
      { t: 'Símbolos', tpl: 'simbolo' },
      { t: 'Runas', tpl: 'simbolo' },
    ],
  },
  { t: 'Energia e Consciência Mágica', icon: '🔮', kids: [page('Energia'), page('Magia'), { t: 'Chakras', tpl: 'conceito' }] },
  { t: 'Espiritualidade e Conexões', icon: '🤍', kids: [page('Conexão espiritual'), page('Reencarnação'), page('Orações')] },
  { t: 'Adivinhações', k: 'adivinhacoes', icon: '🃏', kids: [{ t: 'Tarô', shows: 'taro' }, { t: 'Baralho Cigano', shows: 'cigano' }, page('Práticas divinatórias')] },
  { t: 'Sonhos', k: 'sonhos', icon: '💤', tpl: 'sonho' },
]

/** Só as divisões, sem acrescentar fundamentos. */
export const GRIMORIO_POMBAGIRA: SeedChapter[] = [
  { t: 'Pontos', icon: '🎶', tpl: 'conceito' },
  { t: 'Orações', icon: '🌹', tpl: 'conceito' },
  { t: 'Oferendas', icon: '🥂', tpl: 'conceito' },
  { t: 'Banhos', icon: '🛁', tpl: 'conceito' },
  { t: 'Óleos', icon: '🫙', tpl: 'conceito' },
  { t: 'Rituais', icon: '🕯️', tpl: 'conceito' },
  { t: 'Tarô', icon: '🃏', shows: 'taro' },
  { t: 'Sonhos', k: 'sonhos', icon: '💤', tpl: 'sonho' },
  { t: 'Livros', icon: '📚', tpl: 'conceito' },
]

const TRABALHOS: SeedChapter = {
  t: 'Trabalhos',
  icon: '🏺',
  tpl: 'trabalho',
  kids: [['Banhos', 'Banho'], ['Óleos', 'Óleo'], ['Sprays', 'Spray'], ['Poções', 'Poção'], ['Feitiços', 'Feitiço'], ['Encantamentos', 'Encantamento'], ['Amuletos', 'Amuleto'], ['Talismãs', 'Talismã']].map(([t, type]) => ({ t: t!, type, tpl: 'trabalho' })),
}

export const SOMBRAS_BRUXARIA: SeedChapter[] = [
  TRABALHOS,
  {
    t: 'Velas e consagração',
    icon: '🕯️',
    tpl: 'vela',
    kids: [
      { t: 'Como firmar velas para o fogo', tpl: 'vela' },
      { t: 'Velas por propriedade mágica', tpl: 'vela', byProperty: true },
      { t: 'Velas de sete dias', tpl: 'vela' },
      { t: 'Velas para o Deus e a Deusa', tpl: 'vela' },
      { t: 'Consagrações por propriedade', tpl: 'vela', byProperty: true },
      { t: 'Consagrações pelos elementos', tpl: 'vela', kids: ['Terra', 'Fogo', 'Ar', 'Água'].map((t) => ({ t, tpl: 'vela' })) },
    ],
  },
  { t: 'Círculos', icon: '⭕', tpl: 'circulo', kids: ['Círculo físico', 'Círculo dos quatro elementos'].map((t) => ({ t, tpl: 'circulo' })) },
  {
    t: 'Rituais grandes',
    icon: '🌕',
    tpl: 'ritual',
    kids: [{ t: 'Rituais por propriedade mágica', tpl: 'ritual', byProperty: true }, ...['Sabás', 'Fases lunares', 'Esbás', 'Lua Cheia'].map((t) => ({ t, tpl: 'ritual' }))].map((c) => ({ ...c, type: 'Ritual' })),
  },
  {
    t: 'Rituais pequenos',
    icon: '🌿',
    tpl: 'ritual',
    kids: [...['Rituais matinais', 'Rituais noturnos', 'Acender incenso', 'Pedidos no altar'].map((t) => ({ t, tpl: 'ritual' })), { t: 'Rituais pequenos por propriedade', tpl: 'ritual', byProperty: true }, { t: 'Acender vela de proteção', tpl: 'ritual' }, { t: 'Acender vela de sete dias', tpl: 'ritual' }].map((c) => ({ ...c, type: 'Ritual' })),
  },
]

export const SOMBRAS_POMBAGIRA: SeedChapter[] = [
  TRABALHOS,
  { t: 'Velas e consagração', icon: '🕯️', tpl: 'vela', kids: ['Como firmar velas', 'Como consagrar velas'].map((t) => ({ t, tpl: 'vela' })) },
  { t: 'Círculos', icon: '⭕', tpl: 'circulo' },
  { t: 'Rituais grandes', icon: '🌕', tpl: 'ritual', type: 'Ritual' },
  { t: 'Rituais pequenos', icon: '🌹', tpl: 'ritual', type: 'Ritual' },
]

export const PROPRIEDADES = ['Proteção', 'Banimento', 'Limpeza energética', 'Vitalidade', 'Coragem', 'Sabedoria', 'Intuição', 'Amor', 'Glamour', 'Harmonia', 'Alegria', 'Equilíbrio', 'Manifestação', 'Prosperidade', 'Cura', 'Comunicação']
export const TIPOS = ['Banho', 'Óleo', 'Spray', 'Poção', 'Jars', 'Talismã', 'Amuleto', 'Feitiço', 'Encantamento', 'Ritual']

/* ---------- Modelos de ficha ---------- */

type F = [label: string, origin?: SpiritOrigin, type?: SpiritField['type']]
const D: SpiritOrigin = 'documentado'
const T: SpiritOrigin = 'tradicao'
const I: SpiritOrigin = 'interpretacao'
const P: SpiritOrigin = 'pessoal'
const FIM: F[] = [['Fontes', D], ['Anotações', P], ['Fotografias', undefined, 'fotos']]

/** Os modelos de conhecimento (Grimório). Ela muda os campos em “Modelos de ficha”. */
export const MODELOS_GRIMORIO: { key: string; name: string; fields: F[] }[] = [
  { key: 'erva', name: 'Erva', fields: [['Nome popular', D, 'texto'], ['Nome científico', D, 'texto'], ['Descrição botânica', D], ['Origem', D], ['História e tradições', T], ['Propriedades tradicionalmente atribuídas', T], ['Correspondências', T], ['Usos tradicionais', T], ['Formas de utilização', T], ['Cuidados e contraindicações', D], ...FIM] },
  { key: 'cristal', name: 'Cristal', fields: [['Identificação', D], ['Características físicas', D], ['Origem', D], ['História e tradições', T], ['Significados atribuídos', T], ['Correspondências', T], ['Usos tradicionais', T], ['Cuidados', D], ...FIM] },
  { key: 'simbolo', name: 'Símbolo', fields: [['Origem', D], ['História', D], ['Significado', T], ['Interpretações', I], ['Utilizações', T], ['Contexto cultural ou religioso', D], ...FIM] },
  { key: 'divindade', name: 'Divindade', fields: [['Panteão', D, 'texto'], ['Tradição', D, 'texto'], ['Região', D, 'texto'], ['Polaridade', T, 'texto'], ['História e mitos', D], ['Atributos e símbolos', T], ['Correspondências', T], ['Formas de culto', T], ['Interpretações', I], ...FIM] },
  { key: 'cor', name: 'Cor ou vela', fields: [['Significados atribuídos', T], ['Correspondências', T], ['Usos tradicionais', T], ['Interpretações', I], ...FIM] },
  { key: 'elemento', name: 'Elemento', fields: [['Descrição', D], ['Direção', T, 'texto'], ['Correspondências', T], ['Propriedades atribuídas', T], ['Formas de trabalhar', T], ['Interpretações', I], ...FIM] },
  { key: 'planeta', name: 'Planeta', fields: [['Dados astronômicos', D], ['Significados atribuídos', T], ['Correspondências', T], ['Dia da semana', T, 'texto'], ['Interpretações', I], ...FIM] },
  { key: 'numero', name: 'Número', fields: [['Significados atribuídos', T], ['Origem e tradição', T], ['Correspondências', T], ['Interpretações', I], ...FIM] },
  { key: 'ferramenta', name: 'Ferramenta', fields: [['Descrição', D], ['Função', T], ['História e tradições', T], ['Correspondências', T], ['Consagração e cuidados', T], ...FIM] },
  { key: 'conceito', name: 'Conceito', fields: [['Definição', D], ['Explicação com as minhas palavras', P], ['História e tradições', T], ['Interpretações', I], ...FIM] },
  { key: 'tradicao', name: 'Tradição', fields: [['Origem', D], ['História', D], ['Práticas e costumes', T], ['Diferenças e semelhanças', I], ...FIM] },
  { key: 'sonho', name: 'Símbolo de sonho', fields: [['Significados em tradições', T], ['Interpretações', I], ['O que significa para mim', P], ...FIM] },
]

/** Os modelos de prática (Livro das Sombras). Nome, tipo, materiais, condições, status e realizações já fazem parte de toda prática. */
export const MODELOS_SOMBRAS: { key: string; name: string; fields: F[] }[] = [
  { key: 'trabalho', name: 'Trabalho', fields: [['Finalidade'], ['Utensílios', undefined, 'lista'], ['Preparo', undefined, 'lista'], ['Modo de utilização'], ['Cuidados e contraindicações', D], ['Correspondências', T], ['Fonte ou criação própria', undefined], ['Observações', P], ['Fotografias', undefined, 'fotos']] },
  { key: 'vela', name: 'Vela ou consagração', fields: [['Finalidade'], ['Cor e tipo da vela', undefined, 'texto'], ['Como firmar ou consagrar', undefined, 'lista'], ['Palavras e orações'], ['Cuidados', D], ['Fonte ou criação própria'], ['Observações', P], ['Fotografias', undefined, 'fotos']] },
  { key: 'circulo', name: 'Círculo', fields: [['Finalidade'], ['Como abrir', undefined, 'lista'], ['Como fechar', undefined, 'lista'], ['Cuidados', D], ['Fonte ou criação própria'], ['Observações', P], ['Fotografias', undefined, 'fotos']] },
  { key: 'ritual', name: 'Ritual', fields: [['Finalidade'], ['Utensílios', undefined, 'lista'], ['Preparação', undefined, 'lista'], ['Execução', undefined, 'lista'], ['Palavras, cantigos e orações'], ['Encerramento', undefined, 'lista'], ['Cuidados', D], ['Correspondências', T], ['Fonte ou criação própria'], ['Observações', P], ['Fotografias', undefined, 'fotos']] },
  { key: 'livre', name: 'Prática livre', fields: [['Descrição'], ['Observações', P], ['Fotografias', undefined, 'fotos']] },
]

export const CAMPOS_CARTA: F[] = [['Significado resumido', T], ['Significado detalhado', T], ['Significado normal', T], ['Significado invertido', T], ['Aspectos positivos', I], ['Aspectos negativos', I], ['Simbolismo', D], ['Associações', T], ['Combinações', I], ['Anotações', P]]
export const CAMPOS_CIGANO: F[] = [['Significado resumido', T], ['Significado detalhado', T], ['Aspectos positivos', I], ['Aspectos negativos', I], ['Simbolismo', D], ['Associações', T], ['Combinações', I], ['Anotações', P]]
export const CAMPOS_CELEBRACAO: F[] = [['Significado', T], ['História', D], ['Origem', D], ['Formas de celebração', T], ['Materiais', T], ['Práticas', T], ['Anotações', P]]
export const CAMPOS_PROPRIEDADE: F[] = [['O que é para mim', P], ['Correspondências', T], ['Anotações', P]]

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
export const makeFields = (list: F[]): SpiritField[] => list.map(([label, origin, type]) => ({ id: fold(label), label, type: type ?? 'longo', origin: origin ?? null, value: '' }))

/* ---------- Cartas ---------- */

export const ARCANOS_MAIORES = ['O Louco', 'O Mago', 'A Sacerdotisa', 'A Imperatriz', 'O Imperador', 'O Hierofante', 'Os Enamorados', 'O Carro', 'A Força', 'O Eremita', 'A Roda da Fortuna', 'A Justiça', 'O Enforcado', 'A Morte', 'A Temperança', 'O Diabo', 'A Torre', 'A Estrela', 'A Lua', 'O Sol', 'O Julgamento', 'O Mundo']
export const NAIPES = ['Paus', 'Copas', 'Espadas', 'Ouros'] as const
export const VALORES = ['Ás', 'Dois', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove', 'Dez', 'Valete', 'Cavaleiro', 'Rainha', 'Rei']
export const CIGANO = ['Cavaleiro', 'Trevo', 'Navio', 'Casa', 'Árvore', 'Nuvens', 'Cobra', 'Caixão', 'Buquê', 'Foice', 'Chicote', 'Pássaros', 'Criança', 'Raposa', 'Urso', 'Estrela', 'Cegonha', 'Cachorro', 'Torre', 'Jardim', 'Montanha', 'Caminhos', 'Rato', 'Coração', 'Aliança', 'Livro', 'Carta', 'Homem', 'Mulher', 'Lírios', 'Sol', 'Lua', 'Chave', 'Peixes', 'Âncora', 'Cruz']

/* ---------- Celebrações ---------- */

/** `season`: 0 = equinócio de março, 1 = solstício de junho, 2 = equinócio de setembro, 3 = solstício de dezembro (Hemisfério Sul). `md`: data fixa. */
export const SABAS: { name: string; season?: number; md?: string }[] = [
  { name: 'Lughnasadh', md: '02-01' },
  { name: 'Mabon', season: 0 },
  { name: 'Samhain', md: '04-30' },
  { name: 'Yule', season: 1 },
  { name: 'Imbolc', md: '08-01' },
  { name: 'Ostara', season: 2 },
  { name: 'Beltane', md: '10-31' },
  { name: 'Litha', season: 3 },
]
/** Os Esbás, na ordem dos meses: cada um é a Lua cheia do seu mês. */
export const ESBAS = ['Lua do Feno', 'Lua do Milho', 'Lua da Colheita', 'Lua do Sangue', 'Lua Escura', 'Lua do Carvalho', 'Lua do Lobo', 'Lua da Tempestade', 'Lua do Arado', 'Lua dos Grãos', 'Lua da Lebre', 'Lua dos Prados']
/** Os nomes com que nasceram: continuam na chave de cada uma, para nada se duplicar. */
export const ESBA_KEYS = ['Lua de Feno', 'Lua de Milho', 'Lua da Colheita', 'Lua do Sangue', 'Lua Escura', 'Lua de Carvalho', 'Lua do Lobo', 'Lua da Tempestade', 'Lua Dourada', 'Lua dos Grãos', 'Lua da Lebre', 'Lua dos Prados']

export type BookInfo = { book: SpiritBook; name: string; short: string; area: 'bruxaria' | 'pombagira'; part: 'grimorio' | 'sombras'; path: string; icon: string; c1: string; c2: string; paper: string }
/** Os quatro livros: cada um com a sua cor, o seu papel e o seu símbolo. */
export const BOOKS: BookInfo[] = [
  { book: 'bruxaria-grimorio', name: 'Grimório de Bruxaria', short: 'Grimório', area: 'bruxaria', part: 'grimorio', path: '/pilares/espiritualidade/bruxaria/grimorio', icon: 'pentagram', c1: '#7d5bb5', c2: '#553a8a', paper: '#ffffff' },
  { book: 'bruxaria-sombras', name: 'Livro das Sombras de Bruxaria', short: 'Livro das Sombras', area: 'bruxaria', part: 'sombras', path: '/pilares/espiritualidade/bruxaria/livro-das-sombras', icon: 'triple-moon', c1: '#4a2f7d', c2: '#24143f', paper: '#ffffff' },
  { book: 'pombagira-grimorio', name: 'Grimório de Pombagira', short: 'Grimório', area: 'pombagira', part: 'grimorio', path: '/pilares/espiritualidade/pombagira/grimorio', icon: 'pentagram', c1: '#b23a56', c2: '#7c1d36', paper: '#ffffff' },
  { book: 'pombagira-sombras', name: 'Livro das Sombras de Pombagira', short: 'Livro das Sombras', area: 'pombagira', part: 'sombras', path: '/pilares/espiritualidade/pombagira/livro-das-sombras', icon: 'triple-moon', c1: '#74142e', c2: '#32060f', paper: '#ffffff' },
]
/** Os Livros das Sombras do Tarô e do Baralho Cigano (29/12): a mesma página dos outros, com as tiragens. */
export type DeckBookInfo = Omit<BookInfo, 'area' | 'book'> & { book: 'taro' | 'cigano'; area: 'taro' | 'cigano' }
export const DECK_BOOKS: Record<'taro' | 'cigano', DeckBookInfo> = {
  taro: { book: 'taro', name: 'Livro das Sombras de Tarô', short: 'Livro das Sombras', area: 'taro', part: 'sombras', path: '/pilares/espiritualidade/taro/livro-das-sombras', icon: 'triple-moon', c1: '#3f5296', c2: '#1c2650', paper: '#ffffff' },
  cigano: { book: 'cigano', name: 'Livro das Sombras do Baralho Cigano', short: 'Livro das Sombras', area: 'cigano', part: 'sombras', path: '/pilares/espiritualidade/baralho-cigano/livro-das-sombras', icon: 'triple-moon', c1: '#2f7a60', c2: '#143b2e', paper: '#ffffff' },
}
/** Os Grimórios do Tarô e do Baralho Cigano (29/12): as mesmas cartas e tiragens das páginas deles, na visão de livro. */
export const DECK_GRIMOIRES: Record<'taro' | 'cigano', DeckBookInfo> = {
  taro: { ...DECK_BOOKS.taro, name: 'Grimório de Tarô', short: 'Grimório', part: 'grimorio', path: '/pilares/espiritualidade/taro/grimorio', icon: 'pentagram', c1: '#6a6fc2', c2: '#383a80' },
  cigano: { ...DECK_BOOKS.cigano, name: 'Grimório do Baralho Cigano', short: 'Grimório', part: 'grimorio', path: '/pilares/espiritualidade/baralho-cigano/grimorio', icon: 'pentagram', c1: '#4f9a7c', c2: '#255a47' },
}
export const bookInfo = (b: SpiritBook) => BOOKS.find((x) => x.book === b)
