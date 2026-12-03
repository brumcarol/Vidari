import { noon } from '../calendar/shared'

const rangeFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
export const shortDay = (iso: string) => rangeFmt.format(noon(iso)).replace('.', '')
export const rangeLabel = (start: string, end: string) => `${shortDay(start)} a ${shortDay(end)}`

const agendaFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
/** "Qui, 3" */
export const agendaDay = (iso: string) => {
  const s = agendaFmt.format(noon(iso)).replace('.', '')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const fullFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
/** "Ter, 8 de dez" */
export const dayWithMonth = (iso: string) => {
  const s = fullFmt.format(noon(iso)).replace(/\./g, '')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const Empty = ({ text = 'Nada por aqui.' }: { text?: string }) => <p className="m-0 py-6 text-center text-sm text-muted">{text}</p>

/** Ao aparecer, rola até hoje (ou até o fim): os dias mais recentes ficam à vista no celular. */
export const scrollToEnd = (el: HTMLElement | null) => {
  if (!el || el.dataset.scrolled) return
  el.dataset.scrolled = '1'
  const today = el.querySelector<HTMLElement>('.is-today')
  if (!today) {
    el.scrollLeft = el.scrollWidth
    return
  }
  const x = today.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft
  el.scrollLeft = x - el.clientWidth + today.offsetWidth * 3
}
