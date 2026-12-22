import type { NoteBlock } from '@/domain/entities'
import { newBlockId } from '@/domain/studies'

/** Modelos das páginas extras: a página já montada, tudo editável. “Em branco” começa vazia. */
export interface PageTemplate {
  id: string
  label: string
  emoji: string
  color: string
  make: () => NoteBlock[]
}

const h2 = (text: string): NoteBlock => ({ id: newBlockId(), type: 'h2', text })
const p = (text = ''): NoteBlock => ({ id: newBlockId(), type: 'p', text })
const ul = (text = ''): NoteBlock => ({ id: newBlockId(), type: 'ul', text })
const todo = (text = ''): NoteBlock => ({ id: newBlockId(), type: 'todo', text, checked: false })
const quote = (text = ''): NoteBlock => ({ id: newBlockId(), type: 'quote', text })
const callout = (text: string, color: string): NoteBlock => ({ id: newBlockId(), type: 'callout', text, color })
const image = (): NoteBlock => ({ id: newBlockId(), type: 'image', text: '', url: '' })
const gallery = (): NoteBlock => ({ id: newBlockId(), type: 'gallery', text: '', refs: [] })
const divider = (): NoteBlock => ({ id: newBlockId(), type: 'divider', text: '' })

const h1 = (text = ''): NoteBlock => ({ id: newBlockId(), type: 'h1', text })
const h3 = (text: string): NoteBlock => ({ id: newBlockId(), type: 'h3', text })
const ol = (text = ''): NoteBlock => ({ id: newBlockId(), type: 'ol', text })
const toggle = (text: string): NoteBlock => ({ id: newBlockId(), type: 'toggle', text, body: '', checked: false })
/** Ficha de duas colunas (o nome à esquerda, você escreve à direita). */
const ficha = (title: string, labels: string[]): NoteBlock => ({ id: newBlockId(), type: 'table', text: '', rows: [[title, ''], ...labels.map((l) => [l, ''])], cols: ['texto', 'texto'] })
/** Colunas lado a lado (até 4), cada uma com os seus blocos. */
const cols = (kids: NoteBlock[][], ratios?: number[]): NoteBlock => ({ id: newBlockId(), type: 'columns', text: '', kids, ratios: ratios ?? kids.map(() => 1 / kids.length) })

/** Os modelos prontos (22/12): a página já montada (colunas, fichas, destaques, espaços de foto), tudo editável. */
export const PAGE_TEMPLATES: PageTemplate[] = [
  { id: 'branco', label: 'Em branco', emoji: '✎', color: '#8a8698', make: () => [] },
  {
    id: 'memoria', label: 'Memória especial', emoji: '✦', color: '#7a4fa0',
    make: () => [
      callout('Um dia para guardar. Escreva como se fosse contar para você daqui a 10 anos.', '#7a4fa0'),
      cols([[image()], [ficha('A memória', ['Quando', 'Onde', 'Com quem', 'Trilha sonora']), h3('Em uma frase'), quote()]], [0.45, 0.55]),
      divider(), h2('O que aconteceu'), p(), h2('Como me senti'), p(),
      cols([[h3('Detalhes que não quero esquecer'), ul(), ul(), ul()], [h3('O que isso significa para mim'), p()]]),
      gallery(),
    ],
  },
  {
    id: 'lugar', label: 'Lugar visitado', emoji: '⌖', color: '#3f8f5a',
    make: () => [
      cols([[image()], [ficha('O lugar', ['Nome', 'Cidade / país', 'Data', 'Fui com', 'Nota (0 a 10)'])]], [0.5, 0.5]),
      callout('A primeira impressão, em poucas palavras:', '#3f8f5a'),
      cols([[h3('O que mais gostei'), ul(), ul(), ul()], [h3('O que não gostei'), ul(), ul()], [h3('Comi / bebi'), ul(), ul()]]),
      h2('Como foi'), p(), h2('Fotos'), gallery(), toggle('Dicas para voltar (ou para indicar)'),
    ],
  },
  {
    id: 'pessoas', label: 'Pessoas', emoji: '♡', color: '#c2577f',
    make: () => [
      cols([[image()], [h1(''), ficha('Quem é', ['Como nos conhecemos', 'Desde quando', 'Aniversário', 'O que nos une'])]], [0.4, 0.6]),
      callout('O que eu mais admiro nessa pessoa:', '#c2577f'),
      h2('Momentos que vivemos'), ul(), ul(), ul(),
      cols([[h3('Coisas que ela ama'), ul(), ul()], [h3('Piadas internas e frases dela'), quote()]]),
      h2('O que quero dizer a ela'), p(), gallery(),
    ],
  },
  {
    id: 'passeio', label: 'Passeio', emoji: '☀', color: '#d9a21b',
    make: () => [
      ficha('O passeio', ['Para onde', 'Quando', 'Com quem', 'Clima', 'Gasto']),
      h2('Roteiro do dia'), ol('Manhã: '), ol('Tarde: '), ol('Noite: '),
      cols([[h3('Melhor momento'), p()], [h3('Momento engraçado'), p()], [h3('Faria de novo?'), p()]]),
      callout('Uma lembrança pequena que fez o dia valer:', '#d9a21b'), gallery(),
    ],
  },
  {
    id: 'fotos', label: 'Fotos e colagem', emoji: '▦', color: '#4778d0',
    make: () => [h1(''), cols([[image()], [image()]]), quote(), gallery(), cols([[p()], [image()]], [0.4, 0.6]), callout('Legenda / o que essas fotos guardam:', '#4778d0')],
  },
  {
    id: 'poema', label: 'Poema', emoji: '❦', color: '#9a6a4a',
    make: () => [h1(''), p(), p(), p(), p(), divider(), cols([[h3('O que me inspirou'), p()], [h3('Para quem / para quê'), p()]]), toggle('Rascunhos e versões')],
  },
  {
    id: 'descobertas', label: 'Descobertas', emoji: '✧', color: '#3f8f5a',
    make: () => [
      callout('Hoje eu descobri…', '#3f8f5a'),
      cols([[ficha('A descoberta', ['O quê', 'Onde / como', 'Quem me mostrou'])], [image()]], [0.6, 0.4]),
      h2('Por que me chamou atenção'), p(),
      cols([[h3('O que quero fazer com isso'), todo(), todo()], [h3('Links e referências'), ul(), ul()]]),
    ],
  },
  {
    id: 'lista', label: 'Lista', emoji: '☰', color: '#8a8698',
    make: () => [h1(''), cols([[h3('Para fazer'), todo(), todo(), todo(), todo()], [h3('Já fiz'), todo(), todo()]]), divider(), h3('Observações'), p()],
  },
  {
    id: 'ideias', label: 'Ideias e inspirações', emoji: '☼', color: '#d9a21b',
    make: () => [
      callout('Ideia principal:', '#d9a21b'),
      cols([[h3('Ideias soltas'), ul(), ul(), ul()], [h3('Inspirações'), quote(), image()]]),
      h2('Moodboard'), gallery(),
      h2('Próximos passos'), todo(), todo(), todo(),
    ],
  },
  {
    id: 'sonho', label: 'Sonho', emoji: '☾', color: '#5a4a8a',
    make: () => [
      ficha('O sonho', ['Que noite', 'Tipo (bom, estranho, pesadelo, lúcido)', 'Como acordei', 'Pessoas no sonho']),
      h2('O que sonhei'), p(),
      cols([[h3('Símbolos e detalhes'), ul(), ul(), ul()], [h3('Sentimentos'), ul(), ul()]]),
      callout('O que acho que ele quer me dizer:', '#5a4a8a'), image(),
    ],
  },
  {
    id: 'objetivos', label: 'Objetivos', emoji: '◎', color: '#c0642c',
    make: () => [
      callout('O que eu quero conquistar:', '#c0642c'),
      ficha('O objetivo', ['Até quando', 'Como vou saber que consegui', 'Quanto custa / precisa']),
      cols([[h3('Por que importa'), p()], [h3('O que pode atrapalhar'), ul(), ul()]]),
      h2('Passo a passo'), todo(), todo(), todo(), todo(),
      h2('Recompensa quando eu chegar lá'), p(), image(),
    ],
  },
  {
    id: 'reflexao', label: 'Reflexão', emoji: '❝', color: '#7a4fa0',
    make: () => [
      quote(), divider(),
      h2('O que está na minha cabeça'), p(),
      cols([[h3('O que eu sei'), ul(), ul()], [h3('O que eu sinto'), ul(), ul()], [h3('O que eu quero'), ul(), ul()]]),
      callout('Uma coisa que vou levar disso:', '#7a4fa0'),
    ],
  },
]

/** Os modelos criados por ela: os blocos de uma página guardados (ids novos ao usar). */
export type MyTemplate = { id: string; label: string; blocks: NoteBlock[] }
const renew = (b: NoteBlock): NoteBlock => ({ ...b, id: newBlockId(), kids: b.kids?.map((col) => col.map(renew)) })
export const fromMine = (t: MyTemplate): NoteBlock[] => t.blocks.map(renew)

export const templateOf = (id: string | null | undefined) => PAGE_TEMPLATES.find((t) => t.id === id) ?? PAGE_TEMPLATES[0]!
