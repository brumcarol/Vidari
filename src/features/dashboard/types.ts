/** Layout do Dashboard: quais blocos aparecem, em que ordem e tamanho. */
export type WidgetSize = 'sm' | 'md' | 'lg' | 'full'

export interface WidgetPlacement {
  widgetId: string
  visible: boolean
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
