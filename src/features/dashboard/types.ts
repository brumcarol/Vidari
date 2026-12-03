/** Layout do Dashboard: quais blocos aparecem e em que ordem. A largura vem do registro de blocos. */
export type WidgetSize = 'sm' | 'md' | 'lg' | 'full'

export interface WidgetPlacement {
  widgetId: string
  visible: boolean
  /** mantido por compatibilidade com layouts salvos; a largura atual vem do registro */
  size: WidgetSize
}

export interface DashboardLayout {
  id: string
  name: string
  widgets: WidgetPlacement[]
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
}
