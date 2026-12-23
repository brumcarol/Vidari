import {
  StickyNote,
  Tags,
  ListCollapse,
  PanelTop,
  BookImage,
  Clapperboard,
  Library,
  LayoutPanelTop,
  BookMarked,
  Images,
  Blocks,
  DoorOpen,
  LayoutDashboard,
  MapPinned,
  Repeat,
  CalendarClock,
  CalendarDays,
  ListChecks,
  CalendarFold,
  CalendarRange,
  ChartGantt,
  CircleDot,
  Clock,
  Columns3,
  Columns4,
  GalleryHorizontalEnd,
  Grid2x2,
  Grid3x3,
  Hourglass,
  Image,
  LayoutGrid,
  Link2,
  List,
  ListOrdered,
  Orbit,
  Radar,
  Shapes,
  SquareKanban,
  Table,
  Target,
  TrendingUp,
  Sheet,
  GalleryVertical as Gallery,
  RectangleVertical,
  Rows3,
  ChartPie,
  ClipboardPen,
  SlidersVertical,
  LibraryBig,
  Disc3,
  CloudSun,
  Ruler,
  Sparkles,
  PencilRuler,
  BookOpenText,
  ChartColumn,
  Star,
  NotebookPen,
  Quote,
  MessageSquareText,
} from 'lucide-react'
import type { ViewTypeId } from '@/views/types'
import type { ViewOption } from '../common/PageViews'

/**
 * Catálogo de visualizações: o mesmo nome e ícone em todas as páginas.
 * Cada página escolhe quais fazem sentido (e algumas trocam a dica).
 */
export const CATALOG: Record<ViewTypeId, Omit<ViewOption, 'id'>> = {
  list: { label: 'Lista', icon: List },
  table: { label: 'Tabela', icon: Table },
  kanban: { label: 'Kanban', icon: SquareKanban, hint: 'por status' },
  board: { label: 'Por página', icon: Columns3, hint: 'uma coluna por página' },
  cards: { label: 'Cards', icon: LayoutGrid },
  calendar: { label: 'Calendário', icon: CalendarDays, hint: 'tarefas por prazo' },
  gallery: { label: 'Galeria', icon: GalleryHorizontalEnd },
  moodboard: { label: 'Moodboard', icon: Shapes },
  posters: { label: 'Pôsteres', icon: Image },
  // o antigo "Mensal": o mesmo Calendário (o nome do Notion). Hábitos e Rotina da casa chamam de Mensal.
  month: { label: 'Calendário', icon: CalendarDays },
  week: { label: 'Semanal', icon: CalendarRange },
  day: { label: 'Diária', icon: Clock },
  progress: { label: 'Evolução', icon: TrendingUp },
  monthlist: { label: 'Lista do mês', icon: ListChecks, hint: 'um dia embaixo do outro' },
  weekhours: { label: 'Semana em horas', icon: CalendarClock, hint: 'a semana na grade de horas' },
  timeline: { label: 'Linha do tempo', icon: ChartGantt, hint: 'a semana em faixas' },
  agenda: { label: 'Agenda corrida', icon: ListOrdered, hint: 'próximos 30 dias' },
  year: { label: 'Ano inteiro', icon: CalendarFold, hint: '12 meses' },
  moonwheel: { label: 'Roda lunar', icon: Orbit, hint: 'o mês e as fases' },
  matrix: { label: 'Matriz', icon: Grid2x2, hint: 'importante × urgente' },
  focus: { label: 'Foco do dia', icon: Target, hint: 'as 3 mais importantes' },
  bullet: { label: 'Diário de bolinhas', icon: CircleDot, hint: '• × ○ >' },
  pillars: { label: 'Por pilar', icon: Columns4, hint: 'uma coluna por pilar' },
  heatmap: { label: 'Mapa de calor', icon: Grid3x3, hint: 'o ano em quadradinhos' },
  chain: { label: 'Corrente', icon: Link2, hint: 'dias seguidos' },
  balance: { label: 'Equilíbrio dos pilares', icon: Radar, hint: 'a semana em 5 pontas' },
  countdown: { label: 'Contagem regressiva', icon: Hourglass, hint: 'quantos dias faltam' },
  summary: { label: 'Resumo', icon: LayoutDashboard },
  rooms: { label: 'Por cômodo', icon: DoorOpen },
  frequency: { label: 'Por frequência', icon: Repeat, hint: 'todo dia, semana e mês' },
  plan: { label: 'Montar a rotina', icon: PencilRuler, hint: 'arrastar para os dias e confirmar' },
  blocks: { label: 'Blocos', icon: Blocks },
  cities: { label: 'Por cidade', icon: MapPinned },
  covers: { label: 'Capas', icon: BookImage, hint: 'só as capas, juntinhas' },
  sheet: { label: 'Planilha', icon: Sheet, hint: 'cada linha na cor da coisa' },
  covercards: { label: 'Cartão com capa', icon: Gallery, hint: 'capa em cima e o resumo' },
  posterfull: { label: 'Pôster completo', icon: RectangleVertical, hint: 'pôster com as informações ao lado' },
  feed: { label: 'Feed', icon: Rows3, hint: 'cada coisa num cartão na cor dela' },
  donut: { label: 'Rosca', icon: ChartPie, hint: 'quanto de cada pilar' },
  form: { label: 'Formulário', icon: ClipboardPen, hint: 'criar uma coisa nova' },
  byyear: { label: 'Por ano', icon: CalendarFold, hint: 'os lidos de cada ano' },
  hardbook: { label: 'Livro', icon: BookMarked, hint: 'cada livro de capa dura, com as folhas' },
  collections: { label: 'Coleções', icon: LibraryBig, hint: 'cada saga como uma caixinha de livros' },
  photos: { label: 'Galeria de fotos', icon: Images },
  mixer: { label: 'Mesa de som', icon: SlidersVertical, hint: 'botões redondos com o volume' },
  shelves: { label: 'Prateleiras', icon: LibraryBig, hint: 'um grupo por linha, deslizando' },
  mixcovers: { label: 'Capas', icon: Disc3, hint: 'cada ambiente com os sons dele' },
  bymood: { label: 'Por clima', icon: CloudSun, hint: 'dormir, estudar, ritual…' },
  library: { label: 'Biblioteca', icon: Library, hint: 'uma música por linha: capa, artista, álbum, gênero e duração' },
  panel: { label: 'Painel', icon: LayoutPanelTop, hint: 'cada playlist com capa, descrição, duração, artistas e gêneros' },
  seasons: { label: 'Temporadas', icon: Clapperboard, hint: 'o andamento de cada temporada e o próximo episódio' },
  readorder: { label: 'Ordem de leitura', icon: ListOrdered, hint: 'os livros de cada saga em ordem, com o que já leu e o próximo' },
  ruler: { label: 'Régua', icon: Ruler, hint: 'do grave ao agudo' },
  byintent: { label: 'Por intenção', icon: Sparkles, hint: 'dormir, foco, calma, amor…' },
  byarea: { label: 'Por área', icon: DoorOpen, hint: 'um bloco por área' },
  areatabs: { label: 'Abas', icon: PanelTop, hint: 'uma área de cada vez' },
  sections: { label: 'Seções', icon: ListCollapse, hint: 'cada área abre e fecha' },
  mural: { label: 'Mural', icon: StickyNote, hint: 'post-its' },
  bytag: { label: 'Por etiqueta', icon: Tags, hint: 'um grupo por etiqueta' },
  shelf: { label: 'Estante', icon: LibraryBig, hint: 'cada uma como um livro em pé' },
  reading: { label: 'Lendo agora', icon: BookOpenText },
  books: { label: 'Livros', icon: LibraryBig },
  stats: { label: 'Estatísticas', icon: ChartColumn },
  reviews: { label: 'Avaliações', icon: Star },
  feature: { label: 'Página', icon: NotebookPen },
  entries: { label: 'Registros', icon: NotebookPen },
  quotes: { label: 'Frases', icon: Quote },
  notes: { label: 'Impressões', icon: MessageSquareText },
  rereads: { label: 'Leituras', icon: Repeat },
  review: { label: 'Avaliação completa', icon: Star },
  diary: { label: 'Diário' },
  dashboard: { label: 'Painel' },
  history: { label: 'Histórico' },
}

/** Monta a lista de opções de uma página, na ordem dada. */
export function catalogOptions<Id extends ViewTypeId>(ids: readonly Id[], hints: Partial<Record<Id, string>> = {}, labels: Partial<Record<Id, string>> = {}): ViewOption<Id>[] {
  return ids.map((id) => ({ id, ...CATALOG[id], ...(id in hints ? { hint: hints[id] } : {}), ...(id in labels ? { label: labels[id]! } : {}) }))
}

/** Todas as visualizações do app (cada página pode ligar qualquer uma). */
export const ALL_VIEW_IDS = ['list', 'table', 'cards', 'kanban', 'board', 'gallery', 'moodboard', 'posters', 'month', 'week', 'day', 'timeline', 'agenda', 'year', 'moonwheel', 'countdown', 'progress', 'heatmap', 'chain', 'balance', 'matrix', 'focus', 'bullet', 'pillars', 'blocks', 'sheet', 'covercards', 'posterfull', 'covers', 'feed', 'donut', 'form'] as const satisfies readonly ViewTypeId[]
export type AnyView = (typeof ALL_VIEW_IDS)[number]

/**
 * Opções do menu de uma página: primeiro as que combinam com ela (na ordem dada),
 * depois todas as outras do app, que mostram os dados desta página do jeito delas.
 */
/** Visões feitas para tarefas e hábitos: numa página só de coisas (livros, filmes…) todas viravam a mesma lista, então somem do menu (pedido de 09/12). A Agenda corrida também (as coisas não têm data), e o Formulário só aparece onde cria a coisa da página (`form`). */
export const TASK_ONLY_VIEWS: readonly ViewTypeId[] = ['board', 'progress', 'chain', 'matrix', 'focus', 'bullet']

export function allViewOptions<Own extends ViewTypeId>(own: readonly Own[], hints: Partial<Record<ViewTypeId, string>> = {}, labels: Partial<Record<ViewTypeId, string>> = {}, opts: { things?: boolean; form?: boolean } = {}): ViewOption<Own | AnyView>[] {
  const mine = catalogOptions<Own | AnyView>(own, hints, labels).map((o) => ({ ...o, group: 'own' as const }))
  // nada de dois com o mesmo nome no menu (ex.: o Calendário de tarefas e o Calendário geral)
  const names = new Set(mine.map((o) => o.label))
  const rest = catalogOptions<Own | AnyView>(ALL_VIEW_IDS.filter((id) => !(own as readonly ViewTypeId[]).includes(id) && !(opts.things && (TASK_ONLY_VIEWS.includes(id) || id === 'agenda' || (id === 'form' && !opts.form)))))
    .filter((o) => !names.has(o.label))
    .map((o) => ({ ...o, group: 'other' as const }))
  return [...mine, ...rest]
}
