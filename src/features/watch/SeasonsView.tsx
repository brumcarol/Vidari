import { Check } from 'lucide-react'
import { useUpdate } from '@/data/hooks'
import type { Title } from '@/domain/entities'
import { episodeProgress, nextEpisode, seasonDone, statusLabel, toggleEpisode } from '@/domain/watch'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PeekPencil } from '../calendar/ItemPencil'
import { FavStar } from '../common/FavStar'
import { OwnGrid } from '../common/MyOrder'
import { Poster } from './parts'

const epLabel = (s: number, e: number) => `T${s} E${e}`

/**
 * Séries › Temporadas (3.13): cada série com o andamento de cada temporada (vistos / episódios), o total
 * e o próximo episódio, com o check que marca esse episódio (o mesmo da página da série).
 */
export function SeasonsView({ titles, onOpen }: { titles: Title[]; onOpen: (t: Title) => void }) {
  return (
    <OwnGrid className="season-board" label="Séries por temporada" items={titles} name={(t) => t.title}>
      {(t) => <SeasonCard t={t} onOpen={onOpen} />}
    </OwnGrid>
  )
}

function SeasonCard({ t, onOpen }: { t: Title; onOpen: (t: Title) => void }) {
  const update = useUpdate('titles')
  const seasons = [...t.seasons].sort((a, b) => a.number - b.number)
  const p = episodeProgress(seasons)
  const next = nextEpisode(seasons)
  const pct = p.total ? Math.round((p.watched / p.total) * 100) : 0
  return (
    <article className="season-card" aria-label={t.title}>
      <button type="button" className="season-card-poster" tabIndex={-1} aria-label={`Abrir ${t.title}`} onClick={() => onOpen(t)}>
        <Poster src={t.poster} title={t.title} />
      </button>
      <div className="season-card-body">
        <button type="button" className="season-card-title" onClick={() => onOpen(t)}>
          {t.title}
        </button>
        <p className="season-card-sub">
          {[statusLabel(t.status, 'serie'), seasons.length ? `${seasons.length} ${seasons.length === 1 ? 'temporada' : 'temporadas'}` : null, p.total ? `${p.watched}/${p.total} episódios · ${pct}%` : null].filter(Boolean).join(' · ')}
        </p>
        {seasons.length ? (
          <ol className="season-bars" aria-label={`Temporadas de ${t.title}`}>
            {seasons.map((s) => {
              const seen = s.episodes.filter((e) => e.watched).length
              const n = s.episodes.length
              return (
                <li key={s.id} className={cn(seasonDone(s) && 'is-done')} aria-label={`Temporada ${s.number}: ${n ? `${seen} de ${n} episódios` : 'sem episódios'}`}>
                  <span className="season-bars-n">T{s.number}</span>
                  <span className="season-bars-track" aria-hidden>
                    <span style={{ width: `${n ? (seen / n) * 100 : 0}%` }} />
                  </span>
                  <span className="season-bars-count">{n ? `${seen}/${n}` : '—'}</span>
                </li>
              )
            })}
          </ol>
        ) : (
          <p className="season-card-empty">Sem temporadas ainda. Abra a série para pôr.</p>
        )}
        {next ? (
          <div className="season-next">
            <span>
              A seguir: <b>{epLabel(next.season.number, next.episode.number)}</b>
              {next.episode.name ? ` · ${next.episode.name}` : ''}
            </span>
            <button type="button" className="season-next-check" aria-label={`Marcar ${epLabel(next.season.number, next.episode.number)} de ${t.title} como visto`} onClick={() => update.mutate({ id: t.id, patch: toggleEpisode(t, next.season.id, next.episode.id, todayISO()) })}>
              <Check aria-hidden /> Vi
            </button>
          </div>
        ) : p.total > 0 ? (
          <p className="season-next is-done">Todos os episódios vistos</p>
        ) : null}
      </div>
      <PeekPencil tipo="titulo" id={t.id} title={t.title} className="pencil-over" />
      <FavStar className="fav-over" on={!!t.favorite} label={t.title} onChange={(favorite) => update.mutate({ id: t.id, patch: { favorite } })} />
    </article>
  )
}
