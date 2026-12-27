import { Capsule } from '../common/Capsule'
import { useState } from 'react'
import { ChevronDown, Pencil, Plus } from 'lucide-react'
import { Button, TagInput } from '@/design-system/components'
import { peopleOf, peopleToText, peopleUsed } from '@/domain/watch'
import { useCollection, useUpdate } from '@/data/hooks'
import { FAVORITE_KIND_LABELS, FAVORITE_KINDS, TITLE_STATUSES, type Character, type Favorite, type Season, type Song, type Title, type TitleStatus } from '@/domain/entities'
import { genreHue, genrePair } from '@/domain/genres'
import { episodeLabel, episodeProgress, findReview, nextEpisode, seasonDone, statusLabel, statusPatch, toggleEpisode, TITLE_KIND_LABELS } from '@/domain/watch'
import { cn } from '@/lib/cn'
import { dayMonth, todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { Photo } from '../explore/PhotoField'
import { EntryDialog, type Entry, type EntryField } from './EntryDialog'
import { Poster, StarInput, Stars } from './parts'
import { ReviewView } from './ReviewView'
import { ReviewWriter, type WriterTarget } from './ReviewWriter'
import { StopField } from './StopField'
import { makeSeasons, TitleDialog } from './TitleDialog'
import { ItemBody, ItemPage, ItemTabs, Panel, Props, SumCard } from '../item/ItemShell'
import { HeroProgress, ShelfHero } from '../item/ShelfHero'
import { useInPeek } from '../item/peek'
import { FavStar } from '../common/FavStar'
import { TitleStatusChip } from '../catalog/StatusChips'
import type { PeekInfo } from '../item/ItemShell'
import { LinksPanel, LinkStrip } from '../links/LinksPanel'
import { LogPanel } from '../item/LogPanel'
import { PrefNotes } from '../common/SectionedNote'

type Tab = 'resumo' | 'notas' | 'review' | 'temporadas' | 'ligacoes' | 'vezes' | 'personagens' | 'trilha' | 'favoritos' | 'creditos'

/** A página do título: informações, review guiada, temporadas e episódios, personagens, trilha, favoritos e créditos. */
export function TitlePage({ title, onBack, onFranchise }: { title: Title; onBack: () => void; onFranchise: (id: string) => void }) {
  const genres = useCollection('genres').data ?? []
  const franchises = useCollection('franchises').data ?? []
  const update = useUpdate('titles')
  const [tab, setTab] = useState<Tab>('resumo')
  const watchLog = title.watchLog ?? []
  const [editing, setEditing] = useState(false)
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const today = todayISO()
  const L = TITLE_KIND_LABELS[title.kind]
  const { genre, sub } = genrePair(genres, title.genreIds)
  const franchise = franchises.find((f) => f.id === title.franchiseId) ?? null
  const patch = (p: Partial<Title>) => update.mutate({ id: title.id, patch: p })
  const tabs: { id: Tab; label: string }[] = [
    { id: 'resumo', label: 'Resumo' },
    { id: 'review', label: 'Minha avaliação' },
    ...(title.kind === 'serie' ? [{ id: 'temporadas' as const, label: 'Temporadas e episódios' }] : []),
    { id: 'notas', label: 'Notas' },
    { id: 'ligacoes', label: 'Ligações' },
    { id: 'vezes', label: watchLog.length ? `Vezes que vi · ${watchLog.length}` : 'Vezes que vi' },
    { id: 'favoritos', label: title.favorites.length ? `Frases · ${title.favorites.length}` : 'Frases' },
    { id: 'personagens', label: 'Personagens' },
    { id: 'trilha', label: 'Trilha sonora' },
    { id: 'creditos', label: title.kind === 'serie' ? 'Criação e elenco' : 'Direção e elenco' },
  ]
  const writeFor = (w: Omit<WriterTarget, 'poster'>) => setWriter({ poster: title.poster, ...w })
  const p = episodeProgress(title.seasons)
  const next = title.kind === 'serie' ? nextEpisode(title.seasons) : null
  const inPeek = useInPeek()

  const color = `oklch(0.55 0.11 ${genreHue(genre?.name ?? title.title)})`
  return (
    <ItemPage color={genre?.color ?? color} label={`${L.one}: ${title.title}`}>
      <ShelfHero
        bc={genre?.color ?? color}
        back={{ label: L.many, onClick: onBack }}
        kind={[L.one, title.year, genre?.name, sub?.name].filter(Boolean).join(' · ')}
        title={title.title}
        sub={[title.originalTitle, title.kind === 'serie' ? (title.seasons.length ? `${title.seasons.length} ${title.seasons.length === 1 ? 'temporada' : 'temporadas'}` : null) : title.minutes ? fmtMinutes(title.minutes) : null, title.platform].filter(Boolean).join(' · ') || undefined}
        media={<Poster src={title.poster} title={title.title} className="poster-lg" />}
        extra={
          <>
            <StarInput value={title.rating} onChange={(rating) => patch({ rating })} label={`Nota ${title.kind === 'serie' ? 'da série' : 'do filme'}`} size="sm" />
            {title.kind === 'serie' && p.total > 0 && <HeroProgress aria="Episódios vistos" pct={(p.watched / p.total) * 100} label={`${p.watched} de ${p.total} episódios${next ? ` · próximo: ${episodeLabel(next.season.number, next.episode.number)}` : ''}`} />}
          </>
        }
        buttons={
          <>
            <select className="bk-status" aria-label="Status" value={title.status} onChange={(e) => patch(statusPatch(title, e.target.value as TitleStatus, today))}>
              {TITLE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {statusLabel(st, title.kind)}
                </option>
              ))}
            </select>
            {next && (
              <button type="button" className="bk-btn is-main" onClick={() => patch(toggleEpisode(title, next.season.id, next.episode.id, today))}>
                Vi o {episodeLabel(next.season.number, next.episode.number)} ✓
              </button>
            )}
            <StopField title={title} ep={next?.episode.id} />
            {title.status === 'finalizado' && (
              <button type="button" className="bk-btn" onClick={() => setTab('review')}>
                Minha avaliação
              </button>
            )}
            {franchise && (
              <button type="button" className="bk-btn" onClick={() => onFranchise(franchise.id)}>
                Coleção: {franchise.name}
                {title.franchiseOrder ? ` (${title.franchiseOrder}º)` : ''}
              </button>
            )}
            <button type="button" className="bk-btn" onClick={() => setEditing(true)} data-edit>
              <Pencil aria-hidden /> Editar
            </button>
            <FavStar className="bk-fav" on={!!title.favorite} label={title.title} onChange={(favorite) => patch({ favorite })} />
          </>
        }
        peek={{
          media: <Poster src={title.poster} title={title.title} className="poster-lg" />,
          subtitle: (
            title.originalTitle ? <i>{title.originalTitle}</i> : null
          ),
          info: titlePeek(title, patch, today, franchise?.name),
          actions: (
            <>
              <StopField title={title} ep={next?.episode.id} />
              <FavStar on={!!title.favorite} label={title.title} onChange={(favorite) => patch({ favorite })} />
              <Button size="sm" onClick={() => setEditing(true)} data-edit>
                <Pencil /> Editar
              </Button>
              {franchise && (
                <Button size="sm" variant="secondary" onClick={() => onFranchise(franchise.id)}>
                  Coleção: {franchise.name}
                  {title.franchiseOrder ? ` (${title.franchiseOrder}º)` : ''}
                </Button>
              )}
            </>
          ),
        }}
      />

      <ItemTabs tabs={tabs} value={tab} onChange={setTab} label={`Partes ${title.kind === 'serie' ? 'da série' : 'do filme'}`} />

      <ItemBody
        main={
          <>
            {tab === 'resumo' && (
              <>
                <Panel title="Sinopse">{title.synopsis ? <p className="item-prose">{title.synopsis}</p> : <p className="item-empty">Sem sinopse. Toque em Editar para escrever.</p>}</Panel>
                <div className="sum-grid">
                  <SumCard n={title.rating ? `${String(title.rating).replace('.', ',')}★` : '—'} label="minha nota" onClick={() => setTab('review')} />
                  <SumCard n={String(watchLog.length)} label={watchLog.length === 1 ? 'vez que vi' : 'vezes que vi'} onClick={() => setTab('vezes')} />
                  <SumCard n={String(title.favorites.length)} label={title.favorites.length === 1 ? 'frase guardada' : 'frases guardadas'} onClick={() => setTab('favoritos')} />
                  <SumCard n={String(title.characters.length)} label="personagens" onClick={() => setTab('personagens')} />
                </div>
                {(genre || sub) && (
                  <div className="flex flex-wrap gap-1.5">
                    {[genre, sub].filter((g): g is NonNullable<typeof g> => !!g).map((g) => (
                      <span key={g.id} className="cat-tag" style={{ '--c': g.color ?? `oklch(0.55 0.11 ${genreHue(g.name)})` } as React.CSSProperties}>
                        {g.name}
                      </span>
                    ))}
                  </div>
                )}
                <LinkStrip me={{ type: 'titulo', id: title.id }} title="Trilha que lembra" types={['musica', 'album', 'playlist']} onAll={() => setTab('ligacoes')} />
              </>
            )}
            {tab === 'ligacoes' && (
              <Panel title="Ligações">
                <LinksPanel me={{ type: 'titulo', id: title.id }} name={title.kind === 'serie' ? 'esta série' : 'este filme'} />
              </Panel>
            )}
            {tab === 'vezes' && (
              <Panel title="Vezes que vi">
                <LogPanel entries={watchLog} onChange={(w) => patch({ watchLog: w })} first="Primeira vez" addLabel="Registrar uma vez" empty={`Registre cada vez que ${title.kind === 'serie' ? 'viu a série' : 'viu o filme'}: a data, com quem e um comentário.`} />
              </Panel>
            )}
            {tab === 'review' && <ReviewTab title={title} onWrite={() => writeFor({ ref: { targetType: title.kind, targetId: title.id }, label: title.title, kindLabel: L.one, finishedOn: title.finishedOn, ratingTitleId: title.id })} />}
            {tab === 'temporadas' && <SeasonsTab title={title} patch={patch} today={today} onWrite={writeFor} />}
            {tab === 'notas' && <PrefNotes prefKey={`notas:titulo:${title.id}`} />}
            {tab === 'personagens' && <CharactersTab title={title} patch={patch} />}
            {tab === 'trilha' && <SoundtrackTab title={title} patch={patch} />}
            {tab === 'favoritos' && <FavoritesTab title={title} patch={patch} />}
            {tab === 'creditos' && <CreditsTab title={title} patch={patch} />}
          </>
        }
        side={
          <>
            <Panel title="Detalhes">
              <div className="flex flex-col gap-3">
                {inPeek && (
                  <>
                    <select className="select-sm title-status self-start" aria-label="Status" value={title.status} onChange={(e) => patch(statusPatch(title, e.target.value as TitleStatus, today))}>
                      {TITLE_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {statusLabel(s, title.kind)}
                        </option>
                      ))}
                    </select>
                    <StarInput value={title.rating} onChange={(rating) => patch({ rating })} label={`Nota ${title.kind === 'serie' ? 'da série' : 'do filme'}`} size="sm" />
                  </>
                )}
                <Props
                  rows={[
                    { k: 'Ano', v: title.year ? String(title.year) : null },
                    { k: 'Gênero', v: [genre?.name, sub?.name].filter(Boolean).join(' › ') },
                    { k: 'Onde', v: title.platform },
                    { k: 'Comecei', v: title.startedOn ? dayMonth(title.startedOn) : '—' },
                    { k: 'Terminei', v: title.finishedOn ? dayMonth(title.finishedOn) : '—' },
                    { k: 'Vi com', v: peopleOf(title.watchedWith).join(', ') },
                  ]}
                />
              </div>
            </Panel>
          </>
        }
      />

      <TitleDialog kind={title.kind} title={title} open={editing} onOpenChange={setEditing} />
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </ItemPage>
  )
}

const fmtMinutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`)

function ReviewTab({ title, onWrite }: { title: Title; onWrite: () => void }) {
  const reviews = useCollection('reviews').data ?? []
  return (
    <ReviewView
      type={title.kind}
      review={findReview(reviews, { targetType: title.kind, targetId: title.id })}
      heading={`Review ${title.kind === 'serie' ? 'da série' : 'do filme'}`}
      empty="Quando terminar, escreva com as perguntinhas guiadas: o que achou, como se sentiu, cena favorita, notas por aspecto e mais. Você pode pular qualquer pergunta."
      onWrite={onWrite}
      notYet={title.status !== 'finalizado' && `A avaliação abre quando você terminar ${title.kind === 'serie' ? 'a série' : 'o filme'}: marque como ${title.kind === 'serie' ? 'Finalizada' : 'Finalizado'} e ela aparece aqui.`}
    />
  )
}

function SeasonsTab({ title, patch, today, onWrite }: { title: Title; patch: (p: Partial<Title>) => void; today: string; onWrite: (w: Omit<WriterTarget, 'poster'>) => void }) {
  const reviews = useCollection('reviews').data ?? []
  const next = nextEpisode(title.seasons)
  const [open, setOpen] = useState<string | null>(next?.season.id ?? title.seasons[0]?.id ?? null)
  const [naming, setNaming] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [newEps, setNewEps] = useState('8')
  const seasons = [...title.seasons].sort((a, b) => a.number - b.number)
  const setSeason = (s: Season) => patch({ seasons: title.seasons.map((x) => (x.id === s.id ? s : x)) })
  const addSeason = () => {
    const n = Math.min(Math.max(Number(newEps) || 0, 0), 200)
    const s = makeSeasons(1, n, (seasons.at(-1)?.number ?? 0) + 1)[0]!
    patch({ seasons: [...title.seasons, s] })
    setOpen(s.id)
  }

  return (
    <section className="card flex flex-col gap-2">
      <span className="lab">Temporadas e episódios</span>
      {seasons.length === 0 && <p className="m-0 text-sm text-muted">Nenhuma temporada ainda. Crie a primeira aqui embaixo.</p>}
      {seasons.map((s) => {
        const done = s.episodes.filter((e) => e.watched).length
        const sr = findReview(reviews, { targetType: 'temporada', targetId: title.id, season: s.number })
        const isOpen = open === s.id
        return (
          <div key={s.id} className="season">
            <div className="season-head">
              <button type="button" className="season-toggle" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.id)}>
                <ChevronDown className={cn('h-4 w-4 transition-transform', !isOpen && '-rotate-90')} aria-hidden />
                <b>Temporada {s.number}</b>
                {s.name && <span className="text-xs text-muted">{s.name}</span>}
              </button>
              <span className={cn('tag', seasonDone(s) && 'place-tag-visitado')}>
                {done} de {s.episodes.length}
              </span>
              <span className="ml-auto flex items-center gap-2">
                <Stars value={sr?.rating} />
                {(sr || seasonDone(s)) && <Button size="sm" variant="ghost" onClick={() => onWrite({ ref: { targetType: 'temporada', targetId: title.id, season: s.number }, label: `${title.title} · Temporada ${s.number}`, kindLabel: 'Temporada', finishedOn: s.episodes.map((e) => e.watchedOn ?? '').sort().pop() || null })}>
                  {sr ? (sr.status === 'feita' ? 'Review da temporada' : 'Continuar review') : 'Avaliar a temporada'}
                </Button>}
              </span>
            </div>
            {isOpen && (
              <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label={`Episódios da temporada ${s.number}`}>
                {[...s.episodes]
                  .sort((a, b) => a.number - b.number)
                  .map((e) => {
                    const er = findReview(reviews, { targetType: 'episodio', targetId: title.id, season: s.number, episode: e.number })
                    const lbl = episodeLabel(s.number, e.number)
                    const isNext = next?.episode.id === e.id
                    return (
                      <li key={e.id} className={cn('ep', isNext && 'is-next')}>
                        <input type="checkbox" className="ep-check" checked={e.watched} aria-label={`Vi ${lbl}`} onChange={() => patch(toggleEpisode(title, s.id, e.id, today))} />
                        {naming === s.id ? (
                          <span className="flex min-w-0 flex-1 items-center gap-1.5">
                            <span className="text-xs font-semibold text-muted">E{e.number}</span>
                            <input className="input input-sm min-w-0 flex-1" aria-label={`Nome do ${lbl}`} defaultValue={e.name ?? ''} maxLength={200} onBlur={(ev) => setSeason({ ...s, episodes: s.episodes.map((x) => (x.id === e.id ? { ...x, name: ev.target.value.trim() || undefined } : x)) })} />
                          </span>
                        ) : (
                          <span className="min-w-0 flex-1 truncate text-sm">
                            E{e.number}
                            {e.name ? ` · ${e.name}` : ''}
                            {e.watchedOn && <span className="ml-1.5 text-xs text-muted">vi em {dayMonth(e.watchedOn)}</span>}
                          </span>
                        )}
                        {isNext && <span className="text-xs font-semibold text-brand">próximo</span>}
                        <Stars value={er?.rating} />
                        {(er || e.watched) && <button type="button" className="ep-rate" aria-label={`Avaliar ${lbl}`} onClick={() => onWrite({ ref: { targetType: 'episodio', targetId: title.id, season: s.number, episode: e.number }, label: `${title.title} · ${lbl}`, kindLabel: 'Episódio', finishedOn: e.watchedOn ?? null })}>
                          {er ? 'nota ✎' : 'avaliar'}
                        </button>}
                      </li>
                    )
                  })}
              </ul>
            )}
            {isOpen && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button size="sm" variant="ghost" onClick={() => setSeason({ ...s, episodes: [...s.episodes, { id: newId().slice(0, 8), number: (Math.max(0, ...s.episodes.map((e) => e.number)) || 0) + 1, watched: false }] })}>
                  <Plus /> Episódio
                </Button>
                {s.episodes.length > 0 && (
                  <Button size="sm" variant="ghost" onClick={() => setSeason({ ...s, episodes: s.episodes.filter((e) => e.number !== Math.max(...s.episodes.map((x) => x.number))) })}>
                    Tirar o último episódio
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => setNaming(naming === s.id ? null : s.id)}>
                  {naming === s.id ? 'Pronto' : 'Nomes dos episódios'}
                </Button>
                {removing === s.id ? (
                  <>
                    <span className="text-xs text-muted">Tirar a temporada {s.number} inteira?</span>
                    <Button size="sm" variant="danger" onClick={() => (patch({ seasons: title.seasons.filter((x) => x.id !== s.id) }), setRemoving(null))}>
                      Sim, tirar
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setRemoving(null)}>
                      Não
                    </Button>
                  </>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setRemoving(s.id)}>
                    Tirar temporada
                  </Button>
                )}
              </div>
            )}
          </div>
        )
      })}
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <label className="flex items-center gap-1.5 text-xs font-semibold text-muted">
          Episódios
          <input className="input input-sm" style={{ width: '4.5rem' }} inputMode="numeric" value={newEps} onChange={(e) => setNewEps(e.target.value.replace(/\D/g, '').slice(0, 3))} aria-label="Episódios da temporada nova" />
        </label>
        <Button size="sm" variant="secondary" onClick={addSeason}>
          <Plus /> Temporada {(seasons.at(-1)?.number ?? 0) + 1}
        </Button>
      </div>
      <p className="m-0 text-xs text-muted">Marque cada episódio que viu: a série passa sozinha para Assistindo e, no último, para Finalizada. Cada episódio e cada temporada tem nota e review própria.</p>
    </section>
  )
}

/** Uma lista guardada dentro do título, com a janelinha para criar e editar. */
function useEntries<T extends { id: string }>(items: T[], save: (items: T[]) => void) {
  const [editing, setEditing] = useState<T | null>(null)
  const [creating, setCreating] = useState(false)
  return {
    editing,
    creating,
    open: editing !== null || creating,
    edit: (x: T) => (setCreating(false), setEditing(x)),
    create: () => (setEditing(null), setCreating(true)),
    close: () => (setEditing(null), setCreating(false)),
    save: (v: Entry) => {
      const item = { ...(editing ?? {}), ...v, id: editing?.id ?? newId().slice(0, 8) } as unknown as T
      save(editing ? items.map((x) => (x.id === editing.id ? item : x)) : [...items, item])
    },
    remove: () => editing && save(items.filter((x) => x.id !== editing.id)),
  }
}

const CHARACTER_FIELDS: EntryField[] = [
  { key: 'name', label: 'Nome', type: 'text', required: true },
  { key: 'tag', label: 'O que ela é para você', type: 'chips', options: ['favorita', 'odiei amar', 'crush', 'vilã', 'me irritou'], free: true },
  { key: 'note', label: 'Por quê?', type: 'textarea' },
  { key: 'photo', label: 'Foto', type: 'photo' },
]

function CharactersTab({ title, patch }: { title: Title; patch: (p: Partial<Title>) => void }) {
  const e = useEntries<Character>(title.characters, (characters) => patch({ characters }))
  return (
    <section className="card flex flex-col gap-3">
      <span className="lab">Personagens</span>
      <ul className="char-grid" aria-label="Personagens">
        {title.characters.map((c) => (
          <li key={c.id}>
            <button type="button" className="char-card" onClick={() => e.edit(c)} aria-label={`Editar ${c.name}`}>
              <span className="char-photo">
                <Photo src={c.photo} alt="" fallback={<span aria-hidden>{c.name.slice(0, 1).toUpperCase()}</span>} />
              </span>
              <b className="text-sm">{c.name}</b>
              {c.tag && <span className="tag">{c.tag}</span>}
              {c.note && <span className="line-clamp-3 text-xs text-muted">“{c.note}”</span>}
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="char-card char-add" onClick={e.create}>
            <span className="char-photo is-empty">
              <Plus className="h-5 w-5" aria-hidden />
            </span>
            <b className="text-sm">Personagem</b>
          </button>
        </li>
      </ul>
      <EntryDialog title={e.editing ? e.editing.name : 'Novo personagem'} eyebrow={title.title} fields={CHARACTER_FIELDS} value={e.editing as unknown as Entry} open={e.open} onOpenChange={(o) => !o && e.close()} onSave={e.save} onRemove={e.remove} />
    </section>
  )
}

const SONG_FIELDS: EntryField[] = [
  { key: 'title', label: 'Música', type: 'text', required: true },
  { key: 'artist', label: 'Artista', type: 'text' },
  { key: 'where', label: 'Onde toca', type: 'text', placeholder: 'ex.: T1 E3, cena final' },
  { key: 'url', label: 'Link para ouvir', type: 'url', max: 2000, placeholder: 'https://' },
]

function SoundtrackTab({ title, patch }: { title: Title; patch: (p: Partial<Title>) => void }) {
  const e = useEntries<Song>(title.soundtrack, (soundtrack) => patch({ soundtrack }))
  return (
    <section className="card flex flex-col gap-2">
      <span className="lab">Trilha sonora</span>
      {title.soundtrack.length === 0 && <p className="m-0 text-sm text-muted">As músicas que marcaram, com o link para ouvir.</p>}
      <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Trilha sonora">
        {title.soundtrack.map((s) => (
          <li key={s.id} className="ep">
            <span aria-hidden>♪</span>
            <button type="button" className="min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left text-sm text-ink" onClick={() => e.edit(s)}>
              <b>{s.title}</b>
              {s.artist ? ` — ${s.artist}` : ''}
              {s.where && <span className="text-xs text-muted"> · {s.where}</span>}
            </button>
            {s.url && (
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand">
                ouvir ↗
              </a>
            )}
          </li>
        ))}
      </ul>
      <Button size="sm" variant="ghost" className="self-start" onClick={e.create}>
        <Plus /> Música
      </Button>
      <EntryDialog title={e.editing ? e.editing.title : 'Nova música'} eyebrow={title.title} fields={SONG_FIELDS} value={e.editing as unknown as Entry} open={e.open} onOpenChange={(o) => !o && e.close()} onSave={e.save} onRemove={e.remove} />
    </section>
  )
}

const FAVORITE_FIELDS: EntryField[] = [
  { key: 'kind', label: 'O que é', type: 'chips', options: FAVORITE_KINDS.map((k) => FAVORITE_KIND_LABELS[k]) },
  { key: 'text', label: 'O que foi', type: 'textarea', max: 2000 },
  { key: 'where', label: 'Onde', type: 'text', placeholder: 'ex.: T1 E6, no final' },
]
const kindFromLabel = (l: string | null | undefined) => FAVORITE_KINDS.find((k) => FAVORITE_KIND_LABELS[k] === l) ?? 'outro'

function FavoritesTab({ title, patch }: { title: Title; patch: (p: Partial<Title>) => void }) {
  const e = useEntries<Favorite>(title.favorites, (favorites) => patch({ favorites }))
  return (
    <section className="card flex flex-col gap-2">
      <span className="lab">Favoritos</span>
      {title.favorites.length === 0 && <p className="m-0 text-sm text-muted">Cenas, frases e momentos que você quer lembrar.</p>}
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="Favoritos">
        {title.favorites.map((f) => (
          <li key={f.id}>
            <button type="button" className="writer-q w-full border-0 text-left" onClick={() => e.edit(f)}>
              <span className="text-xs font-bold text-muted">
                {FAVORITE_KIND_LABELS[f.kind]}
                {f.where ? ` · ${f.where}` : ''}
              </span>
              <span className="whitespace-pre-line text-sm text-ink">{f.text}</span>
            </button>
          </li>
        ))}
      </ul>
      <Button size="sm" variant="ghost" className="self-start" onClick={e.create}>
        <Plus /> Favorito
      </Button>
      <EntryDialog
        title={e.editing ? 'Editar favorito' : 'Novo favorito'}
        eyebrow={title.title}
        fields={FAVORITE_FIELDS}
        value={e.editing ? ({ ...e.editing, kind: FAVORITE_KIND_LABELS[e.editing.kind] } as unknown as Entry) : null}
        open={e.open}
        onOpenChange={(o) => !o && e.close()}
        onSave={(v) => e.save({ ...v, kind: kindFromLabel(v.kind), text: v.text ?? '' })}
        onRemove={e.remove}
      />
    </section>
  )
}

function CreditsTab({ title, patch }: { title: Title; patch: (p: Partial<Title>) => void }) {
  const all = useCollection('titles').data ?? []
  return (
    <section className="card flex flex-col gap-4" aria-label={title.kind === 'serie' ? 'Criação e elenco' : 'Direção e elenco'}>
      <TagInput label={title.kind === 'serie' ? 'Criação' : 'Direção e roteiro'} values={peopleOf(title.creators)} onChange={(v) => patch({ creators: peopleToText(v, 1000) })} suggestions={peopleUsed(all, 'creators')} placeholder="+ nome e Enter" />
      <TagInput label="Elenco principal" values={peopleOf(title.castList)} onChange={(v) => patch({ castList: peopleToText(v, 2000) })} suggestions={peopleUsed(all, 'castList')} placeholder="+ nome e Enter" />
      <TagInput label="Vi com" values={peopleOf(title.watchedWith)} onChange={(v) => patch({ watchedWith: peopleToText(v, 200) })} suggestions={peopleUsed(all, 'watchedWith')} placeholder="+ quem e Enter" />
    </section>
  )
}

/** A paginazinha do filme ou da série: status, nota e onde ver nas cápsulas; direção, elenco e quando viu; sinopse; o próximo episódio. */
function titlePeek(t: Title, patch: (p: Partial<Title>) => void, today: string, franchise: string | undefined): PeekInfo {
  const p = episodeProgress(t.seasons)
  const next = t.kind === 'serie' ? nextEpisode(t.seasons) : null
  const cast = peopleOf(t.castList)
  return {
    caps: (
      <>
        <TitleStatusChip title={t} className="ph-cap is-main" />
        {t.rating ? (
          <span className="ph-cap">
            <Stars value={t.rating} />
          </span>
        ) : null}
        {t.platform && <Capsule text={t.platform} className="ph-cap" />}
      </>
    ),
    extra:
      t.kind === 'serie' && p.total > 0 ? (
        <div className="ph-prog">
          <div className="ph-prog-top">
            <span>
              {p.watched} de {p.total} episódios
              {next ? ` · próximo: ${episodeLabel(next.season.number, next.episode.number)}${next.episode.name ? ` · ${next.episode.name}` : ''}` : ''}
            </span>
            {next && (
              <button type="button" className="ph-mini-btn" onClick={() => patch(toggleEpisode(t, next.season.id, next.episode.id, today))}>
                Vi o {episodeLabel(next.season.number, next.episode.number)} ✓
              </button>
            )}
          </div>
          <span className="ph-bar" role="progressbar" aria-label="Episódios vistos" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.watched}>
            <i style={{ width: `${Math.round((p.watched / p.total) * 100)}%` }} />
          </span>
        </div>
      ) : null,
    facts: [
      { k: t.kind === 'serie' ? 'Criação' : 'Direção', v: peopleOf(t.creators).join(', ') || null },
      { k: 'Elenco', v: cast.length ? cast.slice(0, 3).join(', ') + (cast.length > 3 ? '…' : '') : null },
      { k: 'Duração', v: t.kind === 'filme' && t.minutes ? fmtMinutes(t.minutes) : null },
      { k: 'Temporadas', v: t.kind === 'serie' && t.seasons.length ? String(t.seasons.length) : null },
      { k: t.kind === 'serie' ? 'Terminei' : 'Vi em', v: t.finishedOn ? `${dayMonth(t.finishedOn)}${t.watchedWith ? ` · com ${peopleOf(t.watchedWith).join(', ')}` : ''}` : null },
      { k: 'Comecei', v: t.kind === 'serie' && t.startedOn && !t.finishedOn ? dayMonth(t.startedOn) : null },
      { k: 'Coleção', v: franchise ?? null },
    ],
    text: t.synopsis,
  }
}
