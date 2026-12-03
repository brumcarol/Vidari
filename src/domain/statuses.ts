/**
 * Status globais. "Atrasado" NÃO é gravado: é derivado da data
 * (ver effectiveStatus), o que impede estados contraditórios.
 */
export const STORED_STATUS_KEYS = ['pendente', 'em_andamento', 'concluido', 'cancelado', 'pausado'] as const
export type StoredStatus = (typeof STORED_STATUS_KEYS)[number]
export type DisplayStatus = StoredStatus | 'atrasado'
export const DISPLAY_STATUS_KEYS: DisplayStatus[] = [...STORED_STATUS_KEYS, 'atrasado']

export interface StatusDef {
  key: DisplayStatus
  label: string
  icon: string
  /** finalizado = não pode ficar atrasado */
  closed: boolean
  /** Atrasado usa selo preenchido para se destacar de Pendente */
  emphasis: 'soft' | 'solid'
}

export const STATUSES: Record<DisplayStatus, StatusDef> = {
  pendente: { key: 'pendente', label: 'Pendente', icon: 'circle', closed: false, emphasis: 'soft' },
  em_andamento: { key: 'em_andamento', label: 'Em andamento', icon: 'circle-dashed', closed: false, emphasis: 'soft' },
  concluido: { key: 'concluido', label: 'Concluído', icon: 'circle-check', closed: true, emphasis: 'soft' },
  cancelado: { key: 'cancelado', label: 'Cancelado', icon: 'circle-slash', closed: true, emphasis: 'soft' },
  pausado: { key: 'pausado', label: 'Pausado', icon: 'circle-pause', closed: false, emphasis: 'soft' },
  atrasado: { key: 'atrasado', label: 'Atrasado', icon: 'triangle-alert', closed: false, emphasis: 'solid' },
}

export const statusVar = (key: DisplayStatus) => `var(--v-status-${key.replace('_', '-')})`

/**
 * Status exibido: se o item tem prazo vencido e não está finalizado
 * nem pausado, aparece como "atrasado". Tarefas que se repetem nunca
 * ficam atrasadas: o prazo delas é só a data em que a repetição começa.
 */
export function effectiveStatus(
  item: { status: StoredStatus; dueDate?: string | null; recurrence?: string | null },
  todayISO: string,
): DisplayStatus {
  const def = STATUSES[item.status]
  if (!def.closed && item.status !== 'pausado' && !item.recurrence && item.dueDate && item.dueDate < todayISO) return 'atrasado'
  return item.status
}
