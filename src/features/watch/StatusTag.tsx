import type { Title } from '@/domain/entities'
import { episodeLabel, nextEpisode, statusLabel } from '@/domain/watch'
import { TitleStatusChip } from '../catalog/StatusChips'
import { Stars } from './parts'

/** Etiqueta do status, com o episódio (séries) ou a nota (finalizados). Um toque nela troca o status ali mesmo. */
export function StatusTag({ t }: { t: Title }) {
  if (t.status === 'assistindo' && t.kind === 'serie') {
    const n = nextEpisode(t.seasons)
    return <TitleStatusChip title={t} className="title-tag-assistindo" display={`Assistindo${n ? ` · ${episodeLabel(n.season.number, n.episode.number)}` : ''}`} />
  }
  if (t.status === 'finalizado')
    return (
      <TitleStatusChip
        title={t}
        className="place-tag-visitado"
        display={
          <>
            {statusLabel(t.status, t.kind)}
            {t.rating ? <> · <Stars value={t.rating} className="stars-sm" /></> : null}
          </>
        }
      />
    )
  return <TitleStatusChip title={t} className={t.status === 'assistindo' ? 'title-tag-assistindo' : undefined} />
}
