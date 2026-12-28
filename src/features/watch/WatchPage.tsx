import { useState } from 'react'
import { Check, Play } from 'lucide-react'
import { dayIndex } from '@/lib/dayIndex'
import { statusPatch } from '@/domain/watch'
import { Link, useNavigate } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { topGenresOf } from '@/domain/genres'
import { episodeLabel, episodeProgress, fmtRating, nextEpisode, titleCounts, toWrite, watchNext, yearStats } from '@/domain/watch'
import { cn } from '@/lib/cn'
import { dateShort, todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { DrawButton } from '../draw/DrawDialog'
import { HubPanel, PanelEmpty, WaitRail } from '../common/HubPanel'
import { GenreTiles } from '../genres/tiles'
import { CollectionCards, CollectionDialog } from './Collections'
import { Poster, Stars } from './parts'
import { minutesLabel, useWatchStops } from './stops'
import type { Title } from '@/domain/entities'

const EMPTY: never[] = []

/** Assistir: o resumo de filmes e séries, com atalhos para Filmes, Séries e Avaliações. */
export function WatchPage() {
  const page = pageByKey('assistir')!
  const today = todayISO()
  const navigate = useNavigate()
  const titles = useCollection('titles').data ?? EMPTY
  const franchises = useCollection('franchises').data ?? EMPTY
  const reviews = useCollection('reviews').data ?? EMPTY
  const genres = useCollection('genres').data ?? EMPTY
  const films = titles.filter((t) => t.kind === 'filme')
  const series = titles.filter((t) => t.kind === 'serie')
  const fc = titleCounts(films)
  const sc = titleCounts(series)
  const pending = toWrite(titles, franchises, reviews)
  // só o que é de Assistir e ainda existe (antes somava também lugares, álbuns e sagas)
  const written = reviews.filter((r) => r.status === 'feita' && (r.targetType === 'franquia' ? franchises.some((f) => f.id === r.targetId) : ['filme', 'serie', 'temporada', 'episodio'].includes(r.targetType) && titles.some((t) => t.id === r.targetId))).length
  const watching = series.filter((t) => t.status === 'assistindo').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const watchingFilms = films.filter((t) => t.status === 'assistindo')
  const year = today.slice(0, 4)
  const ys = yearStats(titles, year)
  const allTops = topGenresOf(genres, titles.filter((t) => t.status === 'finalizado'), 6)
  const last = titles.filter((t) => t.status === 'finalizado' && t.finishedOn).sort((a, b) => b.finishedOn!.localeCompare(a.finishedOn!)).slice(0, 5)
  const favs = titles.filter((t) => t.favorite)
  const want = titles.filter((t) => t.status === 'quero')
  const from = want.length ? dayIndex(today, want.length) : 0
  const picks = [...want.slice(from), ...want.slice(0, from)].slice(0, 5)
  const [newCol, setNewCol] = useState(false)
  const openCol = (id: string) => void navigate({ to: '/assistir/colecoes', search: { f: id } } as never)
  const open = (t: Title) => void navigate({ to: t.kind === 'serie' ? '/assistir/series' : '/assistir/filmes', search: { t: t.id } })

  const info = {
    'assistir-filmes': `${fc.todos} ${fc.todos === 1 ? 'título' : 'títulos'} · ${fc.quero} para ver`,
    'assistir-series': `${sc.todos} ${sc.todos === 1 ? 'título' : 'títulos'} · assistindo ${sc.assistindo}`,
    'assistir-colecoes': franchises.length === 1 ? '1 coleção' : `${franchises.length} coleções`,
    'assistir-avaliacoes': `${pending.length} para escrever · ${written} ${written === 1 ? 'escrita' : 'escritas'}`,
  }

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <SubpageHub parent="assistir" label="Partes de Assistir" info={info} />
        <HubPanel
          pageKey="assistir"
          pageLabel="Assistir"
          tools={<DrawButton kind="filme" />}
          blocks={[
            { id: 'continuar', title: 'Continuar assistindo', size: 'g', fit: true, bare: 'hero', body: <NowPlaying list={[...watching, ...watchingFilms]} suggest={picks[0]} today={today} onOpen={open} /> },
            {
              id: 'ultimos',
              title: 'Últimos que vi',
              size: 'g',
              fit: true,
              bare: true,
              action: (
                <Link to="/assistir/filmes" className="text-brand">
                  ver todos ›
                </Link>
              ),
              body: last.length ? <LastSeen list={last} onOpen={open} /> : <PanelEmpty>Quando terminar um filme ou série, ele aparece aqui.</PanelEmpty>,
            },
            {
              id: 'hoje',
              title: 'Para hoje',
              size: 'g',
              fit: true,
              action: (
                <div className="flex flex-none items-center gap-3 whitespace-nowrap">
                  {want.length > 0 && <DrawButton kind={want[from]!.kind} dice={false} variant="secondary" label="Sortear" />}
                  <Link to="/assistir/filmes" className="text-brand">
                    ver todos ›
                  </Link>
                </div>
              ),
              body: picks.length ? <PosterRail label="Para hoje" list={picks} onOpen={open} sub={(t) => (t.kind === 'serie' ? 'série' : t.minutes ? minutesLabel(t.minutes) : 'filme')} /> : <PanelEmpty>Marque filmes e séries como Quero ver e alguns deles aparecem aqui a cada dia.</PanelEmpty>,
            },
            {
              id: 'colecoes',
              title: 'Coleções',
              size: 'g',
              fit: true,
              bare: true,
              action: (
                <button type="button" className="esh-link" onClick={() => setNewCol(true)}>
                  Nova coleção
                </button>
              ),
              body: franchises.length ? <CollectionCards list={[...franchises].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4)} titles={titles} onOpen={openCol} /> : <PanelEmpty>Junte os filmes de uma saga em Nova coleção.</PanelEmpty>,
            },
            {
              id: 'ano',
              title: `O seu ${year}`,
              label: 'O seu ano',
              size: 'g',
              fit: true,
              bare: 'hero',
              body: (
                <YearWall year={year} done={ys.done} films={ys.filmes} series={ys.series} media={ys.media} onOpen={open} />
              ),
            },
            {
              id: 'favoritos',
              title: 'Favoritos',
              size: 'g',
              fit: true,
              bare: true,
              body: favs.length ? <PosterRail label="Favoritos de Assistir" list={favs} onOpen={open} /> : <PanelEmpty>Marque um filme ou série com o coração para ele aparecer aqui.</PanelEmpty>,
            },
            {
              id: 'generos',
              title: 'Gêneros mais vistos',
              size: 'm',
              fit: true,
              action: (
                <Link to="/generos" className="text-brand">
                  ver todos ›
                </Link>
              ),
              body: allTops.length ? <GenreTiles mini label="Gêneros mais vistos" all={genres} rows={allTops.slice(0, 5).map((x) => ({ g: x.genre, n: x.count }))} titles={titles} books={EMPTY} count={(n) => `${n} ${n === 1 ? 'visto' : 'vistos'}`} /> : <PanelEmpty>Ligue gêneros aos títulos para ver quais você mais assiste.</PanelEmpty>,
            },
            {
              id: 'avaliacoes',
              title: 'Avaliações esperando',
              size: 'm',
              fit: true,
              action: (
                <Link to="/assistir/avaliacoes" className="text-brand">
                  abrir ›
                </Link>
              ),
              body: pending.length ? (
                <WaitRail
                  label="Avaliações esperando"
                  rows={pending.slice(0, 12).map((w) => {
                    const t = w.source
                    const film = 'kind' in t ? t : films.find((f) => f.franchiseId === t.id && f.poster)
                    return { key: `${w.ref.targetType}-${w.ref.targetId}-${w.ref.season ?? ''}-${w.ref.episode ?? ''}`, title: w.label, sub: [w.kindLabel, w.draft ? 'rascunho' : null, w.date ? dateShort(w.date) : null].filter(Boolean).join(' · '), art: <Poster src={film?.poster} title={film?.title ?? w.label} />, onOpen: () => void navigate({ to: '/assistir/avaliacoes' }) }
                  })}
                />
              ) : (
                <PanelEmpty>Nenhuma avaliação esperando. Tudo escrito!</PanelEmpty>
              ),
            },
          ]}
        />
      </div>
      {newCol && <CollectionDialog onClose={() => setNewCol(false)} onCreated={openCol} />}
    </>
  )
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** A sala de cinema (23/12): o que ela vê agora na tela grande, com o próximo episódio a um toque; o resto em andamento ao lado. */
function NowPlaying({ list, suggest, today, onOpen }: { list: Title[]; /** nada em andamento: um da lista dela, que muda a cada dia */ suggest?: Title; today: string; onOpen: (t: Title) => void }) {
  const update = useUpdate('titles')
  const { stopOf } = useWatchStops()
  const first = list[0]
  if (!first && suggest)
    return (
      <div className="cine">
        <div className="esh-go is-cine">
          <span className="esh-go-pic" aria-hidden>
            <Poster src={suggest.poster} title={suggest.title} />
          </span>
          <div>
            <small>Da sua lista, para começar</small>
            <h2>{suggest.title}</h2>
            <p>{[suggest.kind === 'serie' ? 'Série' : 'Filme', suggest.year, suggest.platform].filter(Boolean).join(' · ')}</p>
            <div className="cine-acts">
              <button type="button" className="cine-btn" onClick={() => update.mutate({ id: suggest.id, patch: statusPatch(suggest, 'assistindo', today) })}>
                <Play aria-hidden /> Começar a ver
              </button>
              <button type="button" className="cine-btn is-line" onClick={() => onOpen(suggest)} aria-label={`Abrir ${suggest.title}`}>
                Abrir
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  if (!first)
    return (
      <div className="cine is-empty">
        <div className="cine-tx">
          <small>Continuar assistindo</small>
          <h3>Nada em andamento</h3>
          <p>Nenhuma série ou filme em andamento. Quando marcar um como Assistindo, ele aparece aqui.</p>
        </div>
      </div>
    )
  const infoOf = (t: Title) => {
    const n = t.kind === 'serie' ? nextEpisode(t.seasons) : null
    const line = t.kind === 'filme' ? 'Filme' : n ? `${episodeLabel(n.season.number, n.episode.number)} de ${n.season.episodes.length}` : 'todos vistos'
    return { n, line: [line, t.platform].filter(Boolean).join(' · ') }
  }
  const act = (t: Title, small?: boolean) => {
    const { n } = infoOf(t)
    const cls = small ? 'cine-go' : 'cine-btn'
    if (n)
      return (
        <button type="button" className={cls} onClick={() => update.mutate({ id: t.id, patch: watchNext(t, today)! })} aria-label={`Marcar ${episodeLabel(n.season.number, n.episode.number)} de ${t.title} como visto`} title="Vi este episódio">
          <Check aria-hidden /> {!small && 'Vi este episódio'}
        </button>
      )
    if (t.kind === 'serie') return null
    return (
      <button type="button" className={cls} onClick={() => update.mutate({ id: t.id, patch: { status: 'finalizado', finishedOn: t.finishedOn ?? today } })} aria-label={`Terminei ${t.title}`} title="Terminei">
        <Check aria-hidden /> {!small && 'Terminei'}
      </button>
    )
  }
  const { n, line } = infoOf(first)
  const p = episodeProgress(first.seasons)
  const stop = stopOf(first.id, n?.episode.id)
  const pct = first.kind === 'serie' ? (p.total > 0 ? (p.watched / p.total) * 100 : null) : stop && first.minutes ? Math.min(100, (stop / first.minutes) * 100) : null
  return (
    <div className={cn('cine', list.length > 1 && 'has-more')}>
      <div className="esh-go is-cine">
        <span className="esh-go-pic" aria-hidden>
          <Poster src={first.poster} title={first.title} />
        </span>
        <div>
          <small>Continue assistindo</small>
          <h2>{first.title}</h2>
          <p>
            {n ? `Temporada ${n.season.number}, episódio ${n.episode.number}${n.episode.name ? `: “${n.episode.name}”` : ''}.` : first.kind === 'filme' ? 'Filme.' : 'Todos os episódios vistos.'}
            {stop ? ` Parei em ${minutesLabel(stop)}.` : ''}
          </p>
          {pct != null && (
            <span className="esh-go-bar" role="img" aria-label={first.kind === 'serie' ? `${p.watched} de ${p.total} episódios vistos` : `${stop} de ${first.minutes} minutos`}>
              <u style={{ width: `${pct}%` }} />
            </span>
          )}
          <small className="cine-line">{line}</small>
          <div className="cine-acts">
            {act(first)}
            <button type="button" className="cine-btn is-line" onClick={() => onOpen(first)} aria-label={`Abrir ${first.title}`}>
              Abrir
            </button>
          </div>
        </div>
      </div>
      {list.length > 1 && (
        <ul className="cine-more" aria-label="Também em andamento">
          <li className="cine-more-h" aria-hidden>
            Também em andamento
          </li>
          {list.slice(1).map((t) => (
            <li key={t.id}>
              <button type="button" className="cine-row" onClick={() => onOpen(t)} aria-label={`Abrir ${t.title}`}>
                <Poster src={t.poster} title={t.title} className="poster-xs" />
                <span className="min-w-0">
                  <b>{t.title}</b>
                  <small>{infoOf(t).line}</small>
                </span>
              </button>
              {act(t, true)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** O último em destaque e os outros quatro ao lado (24/12, opção 1B). */
function LastSeen({ list, onOpen }: { list: Title[]; onOpen: (t: Title) => void }) {
  const first = list[0]!
  return (
    <div className="last5" role="list" aria-label="Últimos que vi">
      <div role="listitem">
        <button type="button" className="last5-big" onClick={() => onOpen(first)} aria-label={`Abrir ${first.title}`}>
          <span className="last5-img" aria-hidden>
            <Poster plain src={first.poster} title={first.title} />
          </span>
          <span className="last5-tx">
            <small>O último · {dateShort(first.finishedOn!)}</small>
            <b>{first.title}</b>
            {first.rating ? <Stars value={first.rating} /> : null}
          </span>
        </button>
      </div>
      {list.length > 1 && (
        <div className="last5-more" role="presentation">
          {list.slice(1, 5).map((t) => (
            <button key={t.id} type="button" role="listitem" onClick={() => onOpen(t)} aria-label={`Abrir ${t.title}`}>
              <Poster src={t.poster} title={t.title} />
              <b>{t.title}</b>
              {t.rating ? <Stars value={t.rating} className="stars-sm" /> : null}
              <small>{dateShort(t.finishedOn!)}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** O ano mês a mês, com os cartazes do que ela terminou em cada um (24/12, opção 2A). Até 3 por mês; o resto vira “+ N”. */
function YearWall({ year, done, films, series, media, onOpen }: { year: string; done: Title[]; films: number; series: number; media: number | null; onOpen: (t: Title) => void }) {
  return (
    <div className="year-wall">
      <header>
        <h3>O seu {year}</h3>
        <p>
          <span>
            <b>{films}</b> {films === 1 ? 'filme' : 'filmes'}
          </span>
          <span>
            <b>{series}</b> {series === 1 ? 'série' : 'séries'}
          </span>
          <span>
            <b>{media ? fmtRating(media) : '—'}</b> de nota média
          </span>
        </p>
      </header>
      <ol aria-label={`O que você viu em ${year}, por mês`}>
        {MONTHS.map((m, i) => {
          const mine = done.filter((t) => Number(t.finishedOn!.slice(5, 7)) === i + 1).sort((a, b) => a.finishedOn!.localeCompare(b.finishedOn!))
          const show = mine.slice(-3)
          return (
            <li key={m} aria-label={`${m}: ${mine.length}`}>
              {mine.length > 3 && <em>+ {mine.length - 3}</em>}
              <span>
                {show.length ? (
                  show.map((t) => (
                    <button key={t.id} type="button" onClick={() => onOpen(t)} aria-label={`Abrir ${t.title}`} title={t.title}>
                      <Poster plain src={t.poster} title={t.title} />
                    </button>
                  ))
                ) : (
                  <i />
                )}
              </span>
              <small>{m}</small>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** Pôsteres lado a lado, com a nota. */
function PosterRail({ label, list, onOpen, sub }: { label: string; list: Title[]; onOpen: (t: Title) => void; sub?: (t: Title) => string }) {
  return (
    <div className="p-rail" role="list" aria-label={label}>
      {list.map((t) => (
        <button key={t.id} type="button" role="listitem" onClick={() => onOpen(t)} aria-label={`Abrir ${t.title}`}>
          <Poster src={t.poster} title={t.title} />
          <b>{t.title}</b>
          {sub ? <small>{sub(t)}</small> : t.rating ? <Stars value={t.rating} className="stars-sm" /> : null}
        </button>
      ))}
    </div>
  )
}

