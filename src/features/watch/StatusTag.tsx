import type { Title } from '@/domain/entities'
import { episodeLabel, nextEpisode, statusLabel } from '@/domain/watch'
import { cn } from '@/lib/cn'
import { Stars } from './parts'

/** Etiqueta do status, com o episódio (séries) ou a nota (finalizados). */
export function StatusTag({ t }: { t: Title }) {
  if (t.status === 'assistindo' && t.kind === 'serie') {
    const n = nextEpisode(t.seasons)
    return <span className="tag title-tag-assistindo">Assistindo{n ? ` · ${episodeLabel(n.season.number, n.episode.number)}` : ''}</span>
  }
  if (t.status === 'finalizado')
    return (
      <span className="tag place-tag-visitado">
        {statusLabel(t.status, t.kind)}
        {t.rating ? <> · <Stars value={t.rating} className="stars-sm" /></> : null}
      </span>
    )
  return <span className={cn('tag', t.status === 'assistindo' && 'title-tag-assistindo')}>{statusLabel(t.status, t.kind)}</span>
}
