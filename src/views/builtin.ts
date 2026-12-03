import { List, Table } from 'lucide-react'
import { registerViewType } from './registry'
import { ListView } from './list/ListView'
import { TableView } from './table/TableView'

/**
 * Tipos de visualização disponíveis. Kanban, Calendário, Galeria, Moodboard,
 * Diário, Pôsteres, Board, Histórico etc. serão registrados aqui conforme as
 * páginas que precisarem deles forem especificadas.
 */
registerViewType({ id: 'list', label: 'Lista', icon: List, supports: () => true, component: ListView })
registerViewType({ id: 'table', label: 'Tabela', icon: Table, supports: () => true, component: TableView })
