import { Music, X } from 'lucide-react'
import { useRouterState } from '@tanstack/react-router'
import { cn } from '@/lib/cn'
import { MusicPlayer, MusicTabs } from './MusicPanel'
import { useMusic } from './store'

/**
 * Botão redondo de música no canto de baixo (em todas as páginas) e o painel dele.
 * O painel fecha só visualmente: o player continua montado e a música não para ao trocar de página.
 */
export function MusicDock() {
  const { open, setOpen, sounds, playlistId } = useMusic()
  const playing = sounds.length > 0 || !!playlistId
  // a página principal tem o botão de captura rápida no mesmo canto
  const raised = useRouterState({ select: (s) => s.location.pathname === '/' })
  return (
    <div className={cn('music-dock', raised && 'is-raised')}>
      <section className={cn('music-panel card', !open && 'is-closed')} aria-label="Música e sons de ambiente" aria-hidden={!open} inert={!open}>
        <header className="mb-3 flex items-center gap-2">
          <h2 className="m-0 flex-1 text-lg font-semibold">Música</h2>
          <button type="button" className="icon-btn icon-btn-sm" aria-label="Fechar música" onClick={() => setOpen(false)}>
            <X className="h-4 w-4" />
          </button>
        </header>
        <MusicTabs />
        <MusicPlayer />
      </section>
      <button type="button" className={cn('music-fab', playing && 'is-playing')} aria-label={playing ? 'Música e sons de ambiente (tocando)' : 'Música e sons de ambiente'} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Music className="h-5 w-5" />
      </button>
    </div>
  )
}
