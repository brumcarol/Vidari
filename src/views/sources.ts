import type { DataSourceDef } from './registry'

/** Fontes de dados que as visualizações conseguem exibir. */
export const SOURCES: Record<string, DataSourceDef> = {
  tasks: {
    id: 'tasks',
    label: 'Tarefas',
    titleField: 'title',
    fields: [
      { key: 'title', label: 'Título', kind: 'text' },
      { key: 'pillar', label: 'Pilar', kind: 'pillar' },
      { key: 'status', label: 'Status', kind: 'status' },
      { key: 'dueDate', label: 'Prazo', kind: 'date' },
      { key: 'area', label: 'Área', kind: 'text' },
    ],
  },
  events: {
    id: 'events',
    label: 'Compromissos',
    titleField: 'title',
    fields: [
      { key: 'title', label: 'Título', kind: 'text' },
      { key: 'date', label: 'Data', kind: 'date' },
      { key: 'startTime', label: 'Início', kind: 'time' },
      { key: 'pillar', label: 'Pilar', kind: 'pillar' },
    ],
  },
}
