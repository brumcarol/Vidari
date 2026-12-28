import { MoonStar } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useUI } from '../ui-store'
import { useSpiritPlace } from './menuPlace'

/** O botão do cabeçalho que traz de volta o menu de Espiritualidade ou de Bruxaria (o mesmo jeito do de Estudos). */
export function SpiritMenuButton() {
  const { spiritMenu, setSpiritMenu, sidebarCollapsed, toggleSidebar, setMobileMenu } = useUI()
  const place = useSpiritPlace()
  const phone = typeof window !== 'undefined' && window.matchMedia('(max-width: 47.99rem)').matches
  const desktop = typeof window !== 'undefined' && window.matchMedia('(min-width: 80rem)').matches
  if (!place || (spiritMenu && !phone && !(desktop && sidebarCollapsed))) return null
  const label = `Abrir o menu de ${pageByKey(place)!.label}`
  return (
    <button
      type="button"
      className="study-menu-btn is-icon is-spirit"
      aria-label={label}
      title={label}
      onClick={() => {
        setSpiritMenu(true)
        if (phone) setMobileMenu(true)
        else if (desktop && sidebarCollapsed) toggleSidebar()
      }}
    >
      <MoonStar aria-hidden />
    </button>
  )
}
