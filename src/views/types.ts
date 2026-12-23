/**
 * SISTEMA DE VISUALIZAÇÕES
 * Uma visualização é uma forma de olhar para dados — nunca uma cópia deles.
 * Cada página declara as fontes de dados e os tipos de visualização que aceita;
 * cada visualização salva guarda filtros, ordenação, agrupamento e opções próprias.
 */
export type ViewTypeId =
  | 'feature'
  | 'table'
  | 'list'
  | 'diary'
  | 'kanban'
  | 'calendar'
  | 'gallery'
  | 'moodboard'
  | 'cards'
  | 'posters'
  | 'board'
  | 'dashboard'
  | 'history'
  // visões por período (Calendário e Hábitos)
  | 'month'
  | 'week'
  | 'day'
  | 'progress'
  // Calendário: lista do mês e semana em horas
  | 'monthlist'
  | 'weekhours'
  // catálogo da Parte 5
  | 'timeline'
  | 'agenda'
  | 'year'
  | 'moonwheel'
  | 'matrix'
  | 'focus'
  | 'bullet'
  | 'pillars'
  | 'heatmap'
  | 'chain'
  | 'balance'
  | 'countdown'
  // visualizações próprias de uma página (Casa, Explorar, Inspirações)
  | 'summary'
  | 'rooms'
  | 'frequency'
  | 'plan'
  | 'blocks'
  | 'cities'
  // Biblioteca
  | 'covers'
  | 'byyear'
  | 'hardbook'
  | 'collections'
  // Hobbies
  | 'photos'
  // visões gerais novas (v2/v3)
  | 'sheet'
  | 'covercards'
  | 'posterfull'
  | 'feed'
  | 'donut'
  | 'form'
  // Ouvir › Sons (item 13, 08/12)
  | 'mixer'
  | 'shelves'
  | 'mixcovers'
  // Música (3.12)
  | 'library'
  | 'panel'
  // Séries, Sagas e Álbuns (3.13)
  | 'seasons'
  | 'readorder'
  | 'bymood'
  | 'ruler'
  | 'byintent'
  // barra padrão (15/12): Casa, Beleza, Diário e Poemas
  | 'byarea'
  | 'areatabs'
  | 'sections'
  | 'mural'
  | 'bytag'
  | 'shelf'
  // Diário de leitura (22/12): abas da página e da área de cada livro
  | 'reading'
  | 'books'
  | 'stats'
  | 'reviews'
  | 'entries'
  | 'quotes'
  | 'notes'
  | 'rereads'
  | 'review'

export type FilterOperator = 'eq' | 'neq' | 'in' | 'contains' | 'empty' | 'notEmpty' | 'before' | 'after'

export interface FilterRule {
  field: string
  op: FilterOperator
  value?: unknown
}

export interface SortRule {
  field: string
  dir: 'asc' | 'desc'
}

export interface ViewConfig {
  filters: FilterRule[]
  /** como combinar os filtros */
  match: 'all' | 'any'
  sorts: SortRule[]
  groupBy?: string | null
  visibleFields?: string[]
  /** opções específicas de cada tipo (tamanho do card, colunas do kanban…) */
  options?: Record<string, unknown>
}

export interface SavedView {
  id: string
  pageKey: string
  /** fonte de dados (ex.: 'tasks') */
  source: string
  type: ViewTypeId
  name: string
  position: number
  config: ViewConfig
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
}

export const emptyConfig = (): ViewConfig => ({ filters: [], match: 'all', sorts: [], groupBy: null })
