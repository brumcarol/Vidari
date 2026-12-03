/** Layout do Dashboard: quais blocos aparecem, em que ordem e com que largura. */
/** Largura no computador (grade de 6 colunas): third = 1/3, half = 1/2, wide = 2/3, full = inteira. */
export type WidgetSize = 'third' | 'half' | 'wide' | 'full'
export const WIDGET_SIZES: WidgetSize[] = ['third', 'half', 'wide', 'full']

export interface WidgetPlacement {
  widgetId: string
  visible: boolean
  /** layouts antigos podem trazer 'sm' | 'md' | 'lg': nesse caso vale a largura padrão do bloco */
  size: WidgetSize | 'sm' | 'md' | 'lg'
}

export interface DashboardLayout {
  id: string
  name: string
  widgets: WidgetPlacement[]
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
}
