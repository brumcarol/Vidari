import { MoonStar } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useUI } from '../ui-store'
import { useSpiritPlace } from './menuPlace'

/** O botão do cabeçalho que traz de volta o menu de Espiritualidade ou de Bruxaria (o mesmo jeito do de Estudos). */
export function SpiritMenuButton() {
  const { spiritMenu, setSpiritMenu, setMobileMenu } = useUI()
  const place = useSpiritPlace()
  const phone = typeof window !== 'undefined' && window.matchMedia('(max-width: 47.99rem)').matches
  if (!place || (spiritMenu && !phone)) return null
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
      }}
    >
      <MoonStar aria-hidden />
    </button>
  )
}
