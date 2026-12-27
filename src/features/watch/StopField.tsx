import type { Title } from '@/domain/entities'
import { useWatchStops } from './stops'

/** “Parei em __ min”: do filme ou do episódio que vem agora. Aparece em Assistir e no Início. */
export function StopField({ title, ep }: { title: Title; ep?: string }) {
  const { stopOf, setStop } = useWatchStops()
  if (title.status !== 'assistindo' || (title.kind === 'serie' && !ep)) return null
  const min = stopOf(title.id, ep)
  return (
    <label className="stop-field" key={`${ep ?? ''}-${min ?? ''}`}>
      Parei em
      <input inputMode="numeric" aria-label={`Minuto em que parei em ${title.title}`} defaultValue={min ?? ''} maxLength={3} placeholder="0" onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} onBlur={(e) => Number(e.target.value.replace(/\D/g, '')) !== (min ?? 0) && setStop(title.id, Number(e.target.value.replace(/\D/g, '')) || null, ep)} />
      min
    </label>
  )
}
