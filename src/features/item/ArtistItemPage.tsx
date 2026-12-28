import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Disc3, ExternalLink, Pencil } from 'lucide-react'
import { useCollection, useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import { artistKindLabel, worksOf } from '@/domain/artists'
import { fmtTotal } from '@/domain/tracklist'
import { Lines } from '../central/kit'
import { FavStar } from '../common/FavStar'
import { Photo } from '../explore/PhotoField'
import { LinksPanel } from '../links/LinksPanel'
import { colorOfName } from '../music/ambient'
import { ArtistArt } from '../music/ArtistArt'
import { ArtistDialog } from '../music/ArtistDialog'
import { useGenreNames } from '../music/MusicDialogs'
import { TrackTable } from '../music/Tracks'
import { useAlbums, useArtists, useMusicLinks, useTracks } from '../music/useMusicData'
import { Stars } from '../watch/parts'
import { TextNote } from './GoalPage'
import { ItemBody, ItemHero, ItemPage, Panel, Props, useGoBack } from './ItemShell'
import { ShelfHero } from './ShelfHero'
import { useInPeek } from './peek'
import { useOpenItem } from './useOpenItem'

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Um artista: as músicas e os álbuns que já estão no app, por que ela gosta, integrantes, shows e ligações. */
export function ArtistPage({ id }: { id: string }) {
  const q = useCollection('music_artists')
  const artists = useArtists()
  const tracks = useTracks()
  const albums = useAlbums()
  const lists = useMusicLinks()
  const names = useGenreNames()
  const update = useUpdate('music_artists')
  const open = useOpenItem()
  const navigate = useNavigate()
  const back = useGoBack(() => navigate({ to: '/ouvir/artistas' } as never))
  const [editing, setEditing] = useState(false)
  const inPeek = useInPeek()
  const a = artists.find((x) => x.id === id)
  if (!a)
    return (
      <ItemPage color="var(--v-brand)" label="Não encontrado">
        <ItemHero back={{ label: 'Voltar', onClick: back }} kind="Artista" title={q.isLoading ? 'Carregando…' : 'Não encontrado'} subtitle={q.isLoading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Configurações.'} />
      </ItemPage>
    )
  const w = worksOf(a.name, tracks, albums)
  const genres = names(a.genreIds).map((g) => g.name).join(', ')
  const bc = colorOfName(a.name)
  const patch = (p: Partial<typeof a>) => update.mutate({ id: a.id, patch: p })
  const listen = a.url && (
    <a className="btn btn-primary" href={a.url} target="_blank" rel="noopener noreferrer">
      <ExternalLink aria-hidden /> Ouvir
    </a>
  )
  const fav = <FavStar on={a.favorite} label={a.name} onChange={(favorite) => patch({ favorite })} />
  return (
    <ItemPage color={`color-mix(in oklab, ${bc} 72%, #1a1020)`} label={`Artista: ${a.name}`}>
      <ShelfHero
        wide
        bc={bc}
        back={{ label: 'Voltar', onClick: back }}
        kind={[artistKindLabel(a.kind), w.tracks.length ? count(w.tracks.length, 'música', 'músicas') : null, w.albums.length ? count(w.albums.length, 'álbum', 'álbuns') : null].filter(Boolean).join(' · ')}
        title={a.name}
        sub={
          <>
            {genres || a.country || ''}
            {a.rating ? <Stars value={a.rating} className="stars-sm" /> : null}
          </>
        }
        media={<ArtistArt a={a} className="at-ph is-hero" />}
        buttons={
          <>
            {a.url && (
              <a className="bk-btn is-main" href={a.url} target="_blank" rel="noopener noreferrer">
                Ouvir ↗
              </a>
            )}
            <button type="button" className="bk-btn" onClick={() => setEditing(true)} data-edit>
              <Pencil aria-hidden /> Editar
            </button>
            <FavStar className="bk-fav" on={a.favorite} label={a.name} onChange={(favorite) => patch({ favorite })} />
          </>
        }
        peek={{
          media: <ArtistArt a={a} className="at-ph is-peek" />,
          actions: (
            <>
              {listen}
              <Button size="sm" variant="ghost" onClick={() => setEditing(true)} data-edit>
                <Pencil /> Editar
              </Button>
              {fav}
            </>
          ),
          info: {
            facts: [
              { k: 'Gênero', v: genres || null },
              { k: 'País', v: a.country },
              { k: 'Ouço desde', v: a.since },
              { k: 'Algumas', v: inPeek && w.tracks.slice(0, 3).map((t) => t.title).join(', ') || null },
            ],
            text: a.notes,
          },
        }}
      />
      <ItemBody
        main={
          <>
            <Panel title="Suas músicas">
              {w.tracks.length ? <TrackTable tracks={w.tracks} albums={albums} lists={lists} label={`Músicas de ${a.name}`} showAlbum onOpen={(t) => open('musica', t.id)} /> : <p className="item-empty">Nenhuma música com este nome no campo Artista ainda. Quando você puser em Música, ela aparece aqui.</p>}
            </Panel>
            {w.albums.length > 0 && (
              <Panel title="Álbuns">
                <ul className="at-albums">
                  {w.albums.map((x) => (
                    <li key={x.id}>
                      <button type="button" onClick={() => open('album', x.id)}>
                        <span style={{ '--c': colorOfName(x.title) } as React.CSSProperties} aria-hidden>
                          <Photo src={x.cover ?? null} alt="" fallback={<Disc3 />} />
                        </span>
                        <b>{x.title}</b>
                        {x.year && <small>{x.year}</small>}
                      </button>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
            <TextNote label="Por que eu gosto" initial={a.notes ?? ''} onSave={(v) => patch({ notes: v || null })} />
            <Panel title="Ligações">
              <LinksPanel me={{ type: 'artista', id: a.id }} name={a.name} />
            </Panel>
          </>
        }
        side={
          <>
            <Panel title="Sobre">
              <Props
                rows={[
                  { k: 'Tipo', v: artistKindLabel(a.kind) },
                  { k: 'Gênero', v: genres || null },
                  { k: 'País', v: a.country },
                  { k: 'Ouço desde', v: a.since },
                  { k: 'Duração', v: fmtTotal(w.tracks.map((t) => t.durationSec)) || null },
                ]}
              />
            </Panel>
            {a.kind !== 'cantora' && a.kind !== 'cantor' && (
              <Panel title="Integrantes">
                <div className="ce">
                  <Lines label="Integrantes" items={a.members} onChange={(members) => patch({ members })} add="Nome e o que toca" />
                </div>
              </Panel>
            )}
            <Panel title="Shows">
              <div className="ce">
                <Lines label="Shows" checks items={a.shows} onChange={(shows) => patch({ shows })} add="Onde e quando" />
              </div>
            </Panel>
          </>
        }
      />
      <ArtistDialog artist={a} open={editing} onOpenChange={setEditing} />
    </ItemPage>
  )
}
