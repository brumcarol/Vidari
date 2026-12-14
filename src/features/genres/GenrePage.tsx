import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Pencil, Plus } from 'lucide-react'
import { Button, EmptyState, tagsFromText } from '@/design-system/components'
import { useCollection, useUpdate } from '@/data/hooks'
import type { Genre } from '@/domain/entities'
import { genreColor, genreItems, genreKindLabel, GENRE_QUESTIONS, isMusicGenre, matchExamples, subsOf } from '@/domain/genres'
import { fmtRating } from '@/domain/watch'
import { ExpandText } from '../common/ExpandText'
import { FavStar } from '../common/FavStar'
import { Photo } from '../explore/PhotoField'
import { LinksPanel } from '../links/LinksPanel'
import { ItemHero, ItemPage, ItemTabs } from '../item/ItemShell'
import { useInPeek, usePeek, type PeekKind } from '../item/peek'
import { Poster, Stars } from '../watch/parts'
import { GenreDialog, type GenreDraft } from './GenreDialog'

const EMPTY: never[] = []
type Tab = 'tudo' | 'filmes' | 'series' | 'livros' | 'musicas' | 'albuns' | 'playlists' | 'fotos' | 'ligacoes'
/** Uma coisa ligada ao gênero, como aparece na grade (capa, nome, uma linha e a nota). */
type Thing = { key: string; tipo: PeekKind; id: string; name: string; cover: string | null | undefined; line: string; rating?: number | null; square?: boolean }

/**
 * A página de cada gênero e subgênero (prévia aprovada em 14/12): tocar num gênero abre a paginazinha; “Abrir página ›”
 * leva para /ver/genero/<id>. Gênero de música e gênero de filmes, séries e livros são separados: cada um mostra só o que é dele.
 * Texto e fotos são dela (Editar); o VIDARI liga sozinho o que já tem aquele gênero, e os exemplos que estão no VIDARI viram link.
 */
export function GenrePage({ id, onBack }: { id: string; onBack: () => void }) {
  const gq = useCollection('genres')
  const all = (gq.data ?? EMPTY).filter((g) => !g.deletedAt)
  const g = all.find((x) => x.id === id) ?? null
  const titles = useCollection('titles').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  const sagas = useCollection('sagas').data ?? EMPTY
  const tracks = useCollection('music_tracks').data ?? EMPTY
  const albums = useCollection('music_albums').data ?? EMPTY
  const playlists = useCollection('music_links').data ?? EMPTY
  const update = useUpdate('genres')
  const inPeek = useInPeek()
  const peek = usePeek((x) => x.open)
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('tudo')
  const [editing, setEditing] = useState<Genre | null>(null)
  const [draft, setDraft] = useState<GenreDraft | null>(null)
  if (!g)
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="card">
          <EmptyState title={gq.isLoading ? 'Carregando…' : 'Este gênero não existe mais'}>
            <Button className="mt-3" onClick={onBack}>
              Voltar
            </Button>
          </EmptyState>
        </div>
      </div>
    )
  const music = isMusicGenre(g)
  const parent = g.parentId ? (all.find((x) => x.id === g.parentId) ?? null) : null
  const subs = g.parentId ? [] : subsOf(all, g.id)
  const color = genreColor(all, g)
  const it = genreItems(all, g.id, { titles, books, sagas, tracks, albums, playlists })
  const open = (tipo: PeekKind, xid: string) => peek({ tipo, id: xid })
  const openGenre = (gid: string) => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'genero', id: gid } } as never)
  const fav = (cls?: string) => <FavStar className={cls} on={g.favorite} label={g.name} onChange={(favorite) => update.mutate({ id: g.id, patch: { favorite } })} />

  // as coisas do gênero em cartões
  const films: Thing[] = it.films.map((t) => ({ key: t.id, tipo: 'titulo', id: t.id, name: t.title, cover: t.poster, line: t.status === 'finalizado' ? 'visto' : t.status === 'assistindo' ? 'assistindo' : t.status === 'quero' ? 'quero ver' : t.status, rating: t.rating }))
  const series: Thing[] = it.series.map((t) => ({ key: t.id, tipo: 'titulo', id: t.id, name: t.title, cover: t.poster, line: t.status === 'finalizado' ? 'vista' : t.status === 'assistindo' ? 'assistindo' : t.status === 'quero' ? 'quero ver' : t.status, rating: t.rating }))
  const bookThings: Thing[] = [
    ...it.sagas.map((s) => ({ key: `s-${s.id}`, tipo: 'saga' as const, id: s.id, name: s.name, cover: s.cover ?? books.find((b) => b.sagaId === s.id)?.cover, line: 'saga' })),
    ...it.books.map((b) => ({ key: b.id, tipo: 'livro' as const, id: b.id, name: b.title, cover: b.cover, line: b.status === 'lido' ? 'lido' : b.status === 'lendo' ? 'lendo' : b.status === 'quero' ? 'quero ler' : b.status, rating: b.rating })),
  ]
  const albumThings: Thing[] = it.albums.map((a) => ({ key: a.id, tipo: 'album', id: a.id, name: a.title, cover: a.cover, line: a.artist ?? 'álbum', rating: a.rating, square: true }))
  const seen = { filmes: it.films.filter((t) => t.status === 'finalizado').length, series: it.series.filter((t) => t.status === 'finalizado').length, livros: it.books.filter((b) => b.status === 'lido').length }
  const rated = music ? [...it.tracks, ...it.albums].filter((x) => x.rating) : [...it.films, ...it.series, ...it.books].filter((x) => x.rating)
  const media = rated.length ? rated.reduce((n, x) => n + (x.rating ?? 0), 0) / rated.length : null
  const stats = music
    ? [
        { n: it.tracks.length, one: 'música', many: 'músicas' },
        { n: it.albums.length, one: 'álbum', many: 'álbuns' },
        { n: it.playlists.length, one: 'playlist', many: 'playlists' },
        { n: it.artists.length, one: 'artista', many: 'artistas' },
      ]
    : [
        ...(g.appliesTo.includes('filme') ? [{ n: it.films.length, one: 'filme', many: 'filmes' }] : []),
        ...(g.appliesTo.includes('serie') ? [{ n: it.series.length, one: 'série', many: 'séries' }] : []),
        ...(g.appliesTo.includes('livro') ? [{ n: it.books.length, one: 'livro', many: 'livros' }] : []),
      ]
  const statLine = stats.map((s) => `${s.n} ${s.n === 1 ? s.one : s.many}`).join(' · ')
  // os exemplos: os que estão no VIDARI viram link (do tipo do gênero)
  const pool: { name: string; tipo: PeekKind; id: string; icon: string }[] = music
    ? [...tracks.filter((x) => !x.deletedAt).map((x) => ({ name: x.title, tipo: 'musica' as const, id: x.id, icon: '♪' })), ...albums.filter((x) => !x.deletedAt).map((x) => ({ name: x.title, tipo: 'album' as const, id: x.id, icon: '◉' })), ...playlists.filter((x) => !x.deletedAt).map((x) => ({ name: x.name, tipo: 'playlist' as const, id: x.id, icon: '♫' }))]
    : [...titles.filter((x) => !x.deletedAt).map((x) => ({ name: x.title, tipo: 'titulo' as const, id: x.id, icon: '▶' })), ...books.filter((x) => !x.deletedAt).map((x) => ({ name: x.title, tipo: 'livro' as const, id: x.id, icon: '❧' })), ...sagas.filter((x) => !x.deletedAt).map((x) => ({ name: x.name, tipo: 'saga' as const, id: x.id, icon: '❧' }))]
  const examples = matchExamples(tagsFromText(g.examples), pool)
  const musicPool = [...tracks.filter((x) => !x.deletedAt).map((x) => ({ name: x.title, tipo: 'musica' as const, id: x.id, icon: '♪' })), ...albums.filter((x) => !x.deletedAt).map((x) => ({ name: x.title, tipo: 'album' as const, id: x.id, icon: '◉' }))]
  const remembers = music ? [] : matchExamples(g.music ?? [], musicPool)
  // mosaico: as fotos dela primeiro, depois as capas do que é do gênero
  const covers = [...g.refs.map((r) => ({ key: r, src: r, photo: true })), ...[...films, ...series, ...bookThings, ...albumThings].filter((x) => x.cover).map((x) => ({ key: x.key, src: x.cover!, photo: false }))].slice(0, 7)
  const answers = GENRE_QUESTIONS.filter((q) => g.answers?.[q.id])
  const links = g.links ?? []

  if (inPeek)
    return (
      <ItemPage color={color} label={`Gênero: ${g.name}`}>
        <ItemHero
          back={{ label: 'Gêneros', onClick: onBack }}
          kind={genreKindLabel(g)}
          title={g.name}
          subtitle={parent ? `de ${parent.name}` : undefined}
          media={covers[0] ? <span className="gn-peek-cover"><Photo src={covers[0].src} alt="" /></span> : undefined}
          actions={
            <>
              <Button size="sm" variant="secondary" onClick={() => (setDraft(null), setEditing(g))} data-edit>
                <Pencil /> Editar
              </Button>
              {fav()}
            </>
          }
          peekInfo={{
            caps: (
              <>
                <span className="ph-cap is-main">{music ? 'Música' : 'Filmes, séries e livros'}</span>
                {media ? <span className="ph-cap">{fmtRating(media)}★ média</span> : null}
              </>
            ),
            facts: [
              { k: 'Tem', v: statLine || null },
              { k: 'Subgêneros', v: subs.length ? subs.map((s) => s.name).join(', ') : null },
              { k: 'Gênero', v: parent?.name ?? null },
            ],
            text: g.description ?? g.about ?? null,
          }}
        />
        <GenreDialog genre={editing} draft={draft} onOpenChange={(o) => !o && (setEditing(null), setDraft(null))} />
      </ItemPage>
    )

  const tabs: { id: Tab; label: string }[] = music
    ? [
        { id: 'tudo', label: `Tudo · ${it.tracks.length + it.albums.length + it.playlists.length}` },
        { id: 'musicas', label: `Músicas · ${it.tracks.length}` },
        { id: 'albuns', label: `Álbuns · ${it.albums.length}` },
        { id: 'playlists', label: `Playlists e artistas · ${it.playlists.length + it.artists.length}` },
        { id: 'fotos', label: `Fotos · ${g.refs.length}` },
        { id: 'ligacoes', label: 'Ligações' },
      ]
    : [
        { id: 'tudo', label: `Tudo · ${films.length + series.length + bookThings.length}` },
        ...(g.appliesTo.includes('filme') ? [{ id: 'filmes' as const, label: `Filmes · ${films.length}` }] : []),
        ...(g.appliesTo.includes('serie') ? [{ id: 'series' as const, label: `Séries · ${series.length}` }] : []),
        ...(g.appliesTo.includes('livro') ? [{ id: 'livros' as const, label: `Livros e sagas · ${bookThings.length}` }] : []),
        { id: 'fotos', label: `Fotos · ${g.refs.length}` },
        { id: 'ligacoes', label: 'Ligações' },
      ]
  const show = (t: Tab) => tab === 'tudo' || tab === t
  const nothing = music ? !it.tracks.length && !it.albums.length && !it.playlists.length : !films.length && !series.length && !bookThings.length

  return (
    <ItemPage color={color} label={`Gênero: ${g.name}`}>
      <header className="gn-hero" style={{ '--gc': color } as React.CSSProperties}>
        <div className="gn-hero-text">
          <button type="button" className="item-back bk-back" onClick={onBack}>
            ← Voltar
          </button>
          <span className="gn-kind">
            {genreKindLabel(g)}
            {parent && (
              <>
                {' · '}
                <button type="button" className="gn-parent" onClick={() => openGenre(parent.id)}>
                  {parent.name}
                </button>
              </>
            )}
          </span>
          <h1 className="gn-title">{g.name}</h1>
          {(g.vibe ?? []).length > 0 && (
            <ul className="gn-vibe" aria-label="Palavras da vibe">
              {g.vibe.map((v) => (
                <li key={v}>{v}</li>
              ))}
            </ul>
          )}
          <dl className="gn-stats">
            {stats.map((s) => (
              <div key={s.many}>
                <dt>{s.n === 1 ? s.one : s.many}</dt>
                <dd>{s.n}</dd>
              </div>
            ))}
            {!music && seen.filmes + seen.series + seen.livros > 0 && (
              <div>
                <dt>vistos ou lidos</dt>
                <dd>{seen.filmes + seen.series + seen.livros}</dd>
              </div>
            )}
            {media && (
              <div>
                <dt>média</dt>
                <dd>{fmtRating(media)}★</dd>
              </div>
            )}
          </dl>
          <div className="bk-btns">
            <button type="button" className="bk-btn" onClick={() => (setDraft(null), setEditing(g))} data-edit>
              <Pencil aria-hidden /> Editar
            </button>
            {fav('bk-fav')}
          </div>
        </div>
        <div className="gn-mosaic" aria-label="Fotos e capas deste gênero">
          {covers.length ? (
            covers.map((c, i) => (
              <span key={c.key + i} className={i === 0 ? 'is-big' : undefined}>
                <Photo src={c.src} alt={c.photo ? `Referência de ${g.name}` : ''} />
              </span>
            ))
          ) : (
            <p className="gn-mosaic-empty">As suas fotos (em Editar) e as capas do que é deste gênero aparecem aqui.</p>
          )}
        </div>
      </header>

      {(subs.length > 0 || !g.parentId) && (
        <div className="gn-subs" role="group" aria-label={`Subgêneros de ${g.name}`}>
          <span className="gn-subs-lab">Subgêneros</span>
          {subs.map((s) => {
            const n = genreItems(all, s.id, { titles, books, sagas, tracks, albums, playlists })
            const count = music ? n.tracks.length + n.albums.length : n.films.length + n.series.length + n.books.length
            return (
              <button key={s.id} type="button" className="gn-sub" style={{ '--p': genreColor(all, s) } as React.CSSProperties} onClick={() => openGenre(s.id)}>
                {s.name} · {count}
              </button>
            )
          })}
          <button type="button" className="gn-sub is-add" onClick={() => (setEditing(null), setDraft({ parentId: g.id, type: music ? 'musica' : 'midia' }))}>
            <Plus aria-hidden /> subgênero
          </button>
        </div>
      )}

      <div className="gn-top">
        <section className="card gn-about" aria-label="Sobre">
          <h2>Sobre</h2>
          {g.about ? <ExpandText text={g.about} lines={6} className="gn-about-text" /> : null}
          {g.description ? <p className="gn-desc">{g.description}</p> : null}
          {!g.about && !g.description && <p className="item-empty">Escreva em Editar, com as suas palavras: de onde vem, o que tem de típico, por que você gosta.</p>}
          {answers.length > 0 && (
            <>
              <h3>Como eu sinto {g.parentId ? 'esse subgênero' : 'esse gênero'}</h3>
              <dl className="gn-answers">
                {answers.map((q) => (
                  <div key={q.id}>
                    <dt>{q.q}</dt>
                    <dd>{g.answers[q.id]}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </section>
        <section className="card gn-side" aria-label="Exemplos e referências">
          <h2>Exemplos</h2>
          {examples.length ? (
            <ul className="gn-chips" aria-label="Exemplos">
              {examples.map((e) => (
                <li key={e.name}>
                  {e.match ? (
                    <button type="button" className="gn-chip is-link" onClick={() => open(e.match!.tipo, e.match!.id)}>
                      <span aria-hidden>{e.match.icon}</span> {e.name} ›
                    </button>
                  ) : (
                    <span className="gn-chip">{e.name}</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="item-empty">Escreva exemplos em Editar ({music ? 'músicas, álbuns, artistas' : 'filmes, séries, livros'}).</p>
          )}
          {examples.some((e) => !e.match) && <small className="text-muted">Os que já estão no VIDARI viram link; os outros ficam como texto até você pôr {music ? 'na Música' : 'em Assistir ou na Biblioteca'}.</small>}
          {remembers.length > 0 && (
            <>
              <h3>Música que lembra</h3>
              <ul className="gn-chips" aria-label="Música que lembra">
                {remembers.map((e) => (
                  <li key={e.name}>
                    {e.match ? (
                      <button type="button" className="gn-chip is-link" onClick={() => open(e.match!.tipo, e.match!.id)}>
                        <span aria-hidden>{e.match.icon}</span> {e.name} ›
                      </button>
                    ) : (
                      <span className="gn-chip">♪ {e.name}</span>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          <h2>Referências</h2>
          {links.length ? (
            <ul className="gn-links">
              {links.map((l, i) => (
                <li key={i}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer">
                    {l.label} ↗
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="item-empty">Links com nome (artigos, vídeos, listas…), em Editar.</p>
          )}
        </section>
      </div>

      <div className="sg-tabs">
        <ItemTabs tabs={tabs} value={tab} onChange={setTab} label={`O que é de ${g.name}`} />
      </div>

      {tab !== 'fotos' && tab !== 'ligacoes' && (
        <section className="card gn-things" aria-label={`O que é de ${g.name}`}>
          {nothing && <p className="item-empty">Nada ligado ainda. Para ligar: na página {music ? 'da música ou do álbum' : 'do filme, da série ou do livro'}, em Editar, escolha este gênero. Aparece aqui sozinho.</p>}
          {!music && show('filmes') && films.length > 0 && <Grid title="Filmes" sub={`${seen.filmes} de ${films.length} vistos`} items={films} onOpen={open} />}
          {!music && show('series') && series.length > 0 && <Grid title="Séries" sub={`${seen.series} de ${series.length} vistas`} items={series} onOpen={open} />}
          {!music && show('livros') && bookThings.length > 0 && <Grid title="Livros e sagas" sub={`${seen.livros} de ${it.books.length} lidos`} items={bookThings} onOpen={open} />}
          {music && show('albuns') && albumThings.length > 0 && <Grid title="Álbuns" items={albumThings} onOpen={open} />}
          {music && show('musicas') && it.tracks.length > 0 && (
            <div className="gn-sec">
              <div className="saga-sec">
                <h2>Músicas</h2>
              </div>
              <ul className="gn-rows" aria-label="Músicas">
                {it.tracks.map((t) => (
                  <li key={t.id}>
                    <button type="button" onClick={() => open('musica', t.id)}>
                      <span aria-hidden>♪</span> <b>{t.title}</b>
                      {t.artist ? <small> · {t.artist}</small> : null}
                      {t.favorite ? <small> · ♥</small> : null}
                      {t.rating ? <Stars value={t.rating} className="stars-sm" /> : null}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {music && show('playlists') && (it.playlists.length > 0 || it.artists.length > 0) && (
            <div className="gn-sec">
              <div className="saga-sec">
                <h2>Playlists e artistas</h2>
                <span>playlists que têm músicas deste gênero</span>
              </div>
              <ul className="gn-chips" aria-label="Playlists e artistas">
                {it.playlists.map(({ playlist, count }) => (
                  <li key={playlist.id}>
                    <button type="button" className="gn-chip is-link" onClick={() => open('playlist', playlist.id)}>
                      <span aria-hidden>♫</span> {playlist.name} · {count} {count === 1 ? 'música' : 'músicas'}
                    </button>
                  </li>
                ))}
                {it.artists.map((a) => (
                  <li key={a.name}>
                    <span className="gn-chip">
                      {a.name} · {a.count}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {tab === 'fotos' && (
        <section className="card flex flex-col gap-3" aria-label="Fotos">
          {g.refs.length ? (
            <div className="gn-photos">
              {g.refs.map((r, i) => (
                <span key={r + i}>
                  <Photo src={r} alt={`Referência ${i + 1} de ${g.name}`} />
                </span>
              ))}
            </div>
          ) : (
            <p className="item-empty">Envie fotos de referência em Editar.</p>
          )}
        </section>
      )}

      {tab === 'ligacoes' && (
        <section className="card flex flex-col gap-2" aria-label="Ligações">
          <LinksPanel me={{ type: 'genero', id: g.id }} name={`o gênero ${g.name}`} />
        </section>
      )}

      <GenreDialog genre={editing} draft={draft} onOpenChange={(o) => !o && (setEditing(null), setDraft(null))} />
    </ItemPage>
  )
}

function Grid({ title, sub, items, onOpen }: { title: string; sub?: string; items: Thing[]; onOpen: (tipo: PeekKind, id: string) => void }) {
  return (
    <div className="gn-sec">
      <div className="saga-sec">
        <h2>{title}</h2>
        {sub && <span>{sub}</span>}
      </div>
      <ul className="gn-grid" aria-label={title}>
        {items.map((x) => (
          <li key={x.key}>
            <button type="button" className="gn-thing" onClick={() => onOpen(x.tipo, x.id)} aria-label={`Abrir ${x.name}`}>
              <Poster src={x.cover} title={x.name} className={x.square ? 'gn-cover is-square' : 'gn-cover'} />
              <b>{x.name}</b>
              <small>{x.line}</small>
              {x.rating ? <Stars value={x.rating} className="stars-sm" /> : null}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
