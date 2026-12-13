import type { CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { useCollection } from '@/data/hooks'
import { groupLabel, groupOf, linkCount, safeUrl, type InspirationGroup } from '@/domain/inspirations'
import { INSPIRATION_NETWORKS, WISH_STATUS_LABELS, type Genre, type Inspiration } from '@/domain/entities'
import { pillarVar } from '@/domain/pillars'
import { wishGroups } from '@/domain/wishlist'
import { familyIds, genreColor, genreCount, topGenres } from '@/domain/genres'
import { todayISO } from '@/lib/format'
import { usePeek } from '@/features/item/peek'
import { Photo } from '@/features/explore/PhotoField'
import { NetIcon } from '@/features/inspirations/NetIcon'
import { useWishCats } from '@/features/wishlist/useWishCats'
import { Poster } from '@/features/watch/parts'
import { HardBook } from '@/features/books/HardBook'
import { dayIndex, money, useExtraPrefs, XBar, XCard, XEmpty } from './shared'

const NET_LABEL = { instagram: 'Instagram', tiktok: 'TikTok', pinterest: 'Pinterest', youtube: 'YouTube' } as const
const groupColor = (g: InspirationGroup) => (g === 'casa' ? 'var(--v-page-casa, #8a6a3a)' : g === 'outros' ? 'var(--v-no-pillar)' : pillarVar(g))

/* ---------------- Inspirações ---------------- */

/** Os botões de cada rede da pasta (só as que têm link). */
function NetLinks({ i }: { i: Inspiration }) {
  const nets = INSPIRATION_NETWORKS.map((n) => ({ n, url: safeUrl(i.links[n]?.url) })).filter((x) => x.url)
  if (!nets.length) return null
  return (
    <span className="flex flex-wrap gap-1">
      {nets.map(({ n, url }) => (
        <a key={n} href={url!} target="_blank" rel="noreferrer" className="xb-net" aria-label={`${i.name} no ${NET_LABEL[n]}`} title={NET_LABEL[n]}>
          <NetIcon kind={n} className="h-3.5 w-3.5" />
        </a>
      ))}
    </span>
  )
}

const subsOf = (all: Inspiration[]) => all.filter((i) => i.parentId && !i.deletedAt)

export function PastasFavoritas() {
  const all = useCollection('inspirations').data ?? []
  const peek = usePeek((s) => s.open)
  const favs = all.filter((i) => i.favorite && !i.deletedAt).sort((a, b) => a.position - b.position)
  return (
    <XCard page="inspiracoes" title="Pastas favoritas">
      {favs.length === 0 ? (
        <XEmpty>Marque pastas com estrela em Inspirações para elas aparecerem aqui.</XEmpty>
      ) : (
        <ul className="xb-list">
          {favs.map((i) => (
            <li key={i.id} className="xb-folder" style={{ '--p': groupColor(groupOf(i)) } as CSSProperties}>
              <button type="button" className="min-w-0 flex-1 truncate text-left font-semibold" onClick={() => peek({ tipo: 'inspiracao', id: i.id })}>
                {i.name}
              </button>
              <NetLinks i={i} />
            </li>
          ))}
        </ul>
      )}
    </XCard>
  )
}

export function InspPorPilar() {
  const all = subsOf(useCollection('inspirations').data ?? [])
  const counts = new Map<InspirationGroup, number>()
  for (const i of all) counts.set(groupOf(i), (counts.get(groupOf(i)) ?? 0) + 1)
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1])
  const max = rows[0]?.[1] ?? 1
  return (
    <XCard page="inspiracoes" title="Inspirações por pilar">
      {rows.length === 0 ? (
        <XEmpty>Nenhuma pasta ainda.</XEmpty>
      ) : (
        <ul className="xb-list">
          {rows.map(([g, n]) => (
            <li key={g} className="xb-barrow">
              <span className="flex justify-between gap-2">
                <b>{groupLabel(g)}</b>
                <small>
                  {n} {n === 1 ? 'pasta' : 'pastas'}
                </small>
              </span>
              <XBar pct={(n / max) * 100} color={groupColor(g)} label={`${groupLabel(g)}: ${n}`} />
            </li>
          ))}
        </ul>
      )}
    </XCard>
  )
}

export function TodasPastas() {
  const all = subsOf(useCollection('inspirations').data ?? []).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const peek = usePeek((s) => s.open)
  return (
    <XCard page="inspiracoes" title="Todas as pastas">
      {all.length === 0 ? (
        <XEmpty>Nenhuma pasta ainda.</XEmpty>
      ) : (
        <div className="xb-chips">
          {all.map((i) => (
            <button key={i.id} type="button" className="xb-chip" style={{ '--p': groupColor(groupOf(i)) } as CSSProperties} onClick={() => peek({ tipo: 'inspiracao', id: i.id })} title={`${linkCount(i.links)} links`}>
              {i.favorite && '★ '}
              {i.name}
            </button>
          ))}
        </div>
      )}
    </XCard>
  )
}

export function PastasNovas() {
  const today = todayISO()
  const all = subsOf(useCollection('inspirations').data ?? [])
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 6)
  const peek = usePeek((s) => s.open)
  const when = (iso: string) => {
    const d = Math.round((Date.parse(today) - Date.parse(iso.slice(0, 10))) / 86400000)
    return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`
  }
  return (
    <XCard page="inspiracoes" title="Pastas novas">
      {all.length === 0 ? (
        <XEmpty>Nenhuma pasta ainda.</XEmpty>
      ) : (
        <ul className="xb-list">
          {all.map((i) => (
            <li key={i.id} className="xb-folder" style={{ '--p': groupColor(groupOf(i)) } as CSSProperties}>
              <button type="button" className="min-w-0 flex-1 truncate text-left font-semibold" onClick={() => peek({ tipo: 'inspiracao', id: i.id })}>
                {i.name}
              </button>
              <small className="text-muted">
                {i.createdAt === i.updatedAt ? 'criada' : 'mudada'} {when(i.updatedAt)}
              </small>
            </li>
          ))}
        </ul>
      )}
    </XCard>
  )
}

/* ---------------- Wishlist ---------------- */

const PRIO = { alta: 0, media: 1, baixa: 2 } as const

export function ProximosDesejos() {
  const items = (useCollection('wishlist_items').data ?? []).filter((w) => w.status !== 'comprado')
  const peek = usePeek((s) => s.open)
  const list = [...items].sort((a, b) => (PRIO[a.priority ?? 'baixa'] ?? 2) - (PRIO[b.priority ?? 'baixa'] ?? 2) || Number(!!b.favorite) - Number(!!a.favorite) || a.position - b.position)
  const total = items.reduce((n, w) => n + (w.price ?? 0), 0)
  return (
    <XCard page="wishlist" title="Próximos desejos">
      {list.length === 0 ? (
        <XEmpty>A lista de desejos está vazia.</XEmpty>
      ) : (
        <>
          <ul className="xb-list">
            {list.slice(0, 6).map((w) => (
              <li key={w.id}>
                <button type="button" className="xb-media xb-press is-small" onClick={() => peek({ tipo: 'desejo', id: w.id })}>
                  <Photo src={w.image} alt="" className="xb-thumb" fallback={<span className="xb-thumb is-empty" aria-hidden>{w.title.slice(0, 1)}</span>} />
                  <span className="flex min-w-0 flex-1 flex-col text-left">
                    <b className="truncate">{w.title}</b>
                    <small className="text-muted">{[w.priority === 'alta' ? 'prioridade alta' : null, w.store].filter(Boolean).join(' · ') || WISH_STATUS_LABELS[w.status]}</small>
                  </span>
                  {w.price != null && <b className="text-sm">{money(w.price)}</b>}
                </button>
              </li>
            ))}
          </ul>
          {total > 0 && <small className="text-muted">Total da lista: {money(total)}</small>}
        </>
      )}
    </XCard>
  )
}

export function DesejoDestaque() {
  const items = (useCollection('wishlist_items').data ?? []).filter((w) => w.status !== 'comprado')
  const peek = usePeek((s) => s.open)
  const w = items.find((x) => x.favorite) ?? [...items].sort((a, b) => (PRIO[a.priority ?? 'baixa'] ?? 2) - (PRIO[b.priority ?? 'baixa'] ?? 2))[0]
  return (
    <XCard page="wishlist" title="Desejo em destaque">
      {!w ? (
        <XEmpty>A lista de desejos está vazia.</XEmpty>
      ) : (
        <button type="button" className="xb-trip" onClick={() => peek({ tipo: 'desejo', id: w.id })}>
          <span className="xb-trip-pic">
            <Photo src={w.image} alt="" className="xb-cover" fallback={<span className="xb-cover is-empty" aria-hidden>{w.title.slice(0, 1)}</span>} />
          </span>
          <span className="flex w-full items-baseline justify-between gap-2">
            <b className="truncate">{w.title}</b>
            {w.price != null && <b className="xb-price">{money(w.price)}</b>}
          </span>
          {w.store && <small className="text-muted">{w.store}</small>}
        </button>
      )}
    </XCard>
  )
}

export function Pesquisando() {
  const items = (useCollection('wishlist_items').data ?? []).filter((w) => w.status === 'pesquisando')
  const peek = usePeek((s) => s.open)
  return (
    <XCard page="wishlist" title="Pesquisando">
      {items.length === 0 ? (
        <XEmpty>Nada em “Pesquisando” agora.</XEmpty>
      ) : (
        <ul className="xb-list">
          {items.map((w) => {
            const url = safeUrl(w.url)
            return (
              <li key={w.id} className="xb-folder">
                <button type="button" className="min-w-0 flex-1 truncate text-left font-semibold" onClick={() => peek({ tipo: 'desejo', id: w.id })}>
                  {w.title}
                </button>
                {w.store && <small className="text-muted">{w.store}</small>}
                {url && (
                  <a href={url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand">
                    Ver ›
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </XCard>
  )
}

export function TotalPorArea() {
  const items = useCollection('wishlist_items').data ?? []
  const hobbies = useCollection('hobbies').data ?? []
  const { cats } = useWishCats()
  const groups = wishGroups(items, hobbies, cats).filter((g) => g.toBuy > 0)
  const max = Math.max(1, ...groups.map((g) => g.toBuy))
  const colorOf = (g: (typeof groups)[number]) => cats.find((c) => c.id === (g.kind === 'cat' ? g.catId : g.kind))?.color ?? null
  return (
    <XCard page="wishlist" title="Total por área">
      {groups.length === 0 ? (
        <XEmpty>Quando os desejos tiverem preço, a soma de cada área aparece aqui.</XEmpty>
      ) : (
        <ul className="xb-list">
          {groups.map((g) => (
            <li key={g.key} className="xb-barrow">
              <span className="flex justify-between gap-2">
                <b>{g.label}</b>
                <small>{money(g.toBuy)}</small>
              </span>
              <XBar pct={(g.toBuy / max) * 100} color={colorOf(g)} label={`${g.label}: ${money(g.toBuy)}`} />
            </li>
          ))}
          <li>
            <small className="text-muted">Total: {money(groups.reduce((n, g) => n + g.toBuy, 0))}</small>
          </li>
        </ul>
      )}
    </XCard>
  )
}

/* ---------------- Gêneros ---------------- */

function useGenreData() {
  const genres = useCollection('genres').data ?? []
  const titles = useCollection('titles').data ?? []
  const books = useCollection('books').data ?? []
  const tracks = useCollection('music_tracks').data ?? []
  const albums = useCollection('music_albums').data ?? []
  return { genres, titles, books, music: [...tracks, ...albums] }
}

export function MeusGeneros() {
  const { genres, titles, books, music } = useGenreData()
  const rows = topGenres(genres)
    .map((g) => {
      const c = genreCount(genres, g.id, titles, books, music)
      return { g, n: c.filmes + c.series + c.livros + c.musicas }
    })
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 6)
  const max = rows[0]?.n ?? 1
  return (
    <XCard page="generos" title="Meus gêneros">
      {rows.length === 0 ? (
        <XEmpty>Quando seus filmes, séries, livros e músicas tiverem gênero, os que mais aparecem ficam aqui.</XEmpty>
      ) : (
        <ul className="xb-list">
          {rows.map(({ g, n }) => (
            <li key={g.id} className="xb-barrow">
              <span className="flex justify-between gap-2">
                <b>{g.name}</b>
                <small>{n}</small>
              </span>
              <XBar pct={(n / max) * 100} color={genreColor(genres, g)} label={`${g.name}: ${n}`} />
            </li>
          ))}
        </ul>
      )}
    </XCard>
  )
}

function useGenrePick() {
  const { genres } = useGenreData()
  const prefs = useExtraPrefs()
  const top = topGenres(genres)
  const favs = top.filter((g) => g.favorite)
  const pool = favs.length ? favs : top
  const genre: Genre | null = top.find((g) => g.id === prefs.value.genreId) ?? pool[dayIndex(todayISO(), pool.length)] ?? null
  const picker =
    top.length > 1 ? (
      <select className="xb-select" aria-label="Qual gênero" value={genre?.id ?? ''} onChange={(e) => prefs.save({ genreId: e.target.value || null })}>
        <option value="">{favs.length ? 'Um favorito por dia' : 'Um por dia'}</option>
        {top.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </select>
    ) : null
  return { genre, picker, genres }
}

export function GeneroDestaque() {
  const { genre, picker, genres } = useGenrePick()
  return (
    <XCard page="generos" title="Gênero em destaque" to="/generos" search={genre ? { g: genre.id } : undefined} tools={picker}>
      {!genre ? (
        <XEmpty>Nenhum gênero ainda.</XEmpty>
      ) : (
        <div className="xb-genre" style={{ '--p': genreColor(genres, genre) } as CSSProperties}>
          <Link to="/generos" search={{ g: genre.id } as never} className="xb-genre-name">
            {genre.name}
          </Link>
          {genre.description && <p className="m-0 line-clamp-3 text-sm">{genre.description}</p>}
          {genre.vibe.length > 0 && (
            <span className="flex flex-wrap gap-1">
              {genre.vibe.map((v) => (
                <span key={v} className="xb-vibe">
                  {v}
                </span>
              ))}
            </span>
          )}
          {genre.examples && <small className="text-muted">Exemplos: {genre.examples}</small>}
        </div>
      )}
    </XCard>
  )
}

export function ParaVerGenero() {
  const { genres, titles, books } = useGenreData()
  const peek = usePeek((s) => s.open)
  const top = topGenres(genres)
  const favs = top.filter((g) => g.favorite)
  const base = favs.length ? favs : top
  const ids = new Set(base.flatMap((g) => [...familyIds(genres, g.id)]))
  const nameOf = (gids: string[]) => {
    const g = genres.find((x) => gids.includes(x.id) && ids.has(x.id))
    const main = g?.parentId ? genres.find((x) => x.id === g.parentId) : g
    return main ?? null
  }
  const list = [
    ...titles.filter((t) => t.status === 'quero' && t.genreIds.some((id) => ids.has(id))).map((t) => ({ key: `t:${t.id}`, open: () => peek({ tipo: 'titulo', id: t.id }), title: t.title, kind: t.kind === 'filme' ? 'Filme' : 'Série', g: nameOf(t.genreIds), pic: <Poster src={t.poster} title={t.title} className="poster-xs" /> })),
    ...books.filter((b) => b.status === 'quero' && b.genreIds.some((id) => ids.has(id))).map((b) => ({ key: `b:${b.id}`, open: () => peek({ tipo: 'livro', id: b.id }), title: b.title, kind: 'Livro', g: nameOf(b.genreIds), pic: <span className="xb-book is-xs"><HardBook book={b} /></span> })),
  ].slice(0, 8)
  return (
    <XCard page="generos" title={favs.length ? 'Dos meus gêneros favoritos' : 'Para ver e ler deste gênero'}>
      {list.length === 0 ? (
        <XEmpty>O que estiver em “Quero ver” ou “Quero ler” com {favs.length ? 'seus gêneros favoritos' : 'um gênero'} aparece aqui.</XEmpty>
      ) : (
        <ul className="xb-list">
          {list.map((x) => (
            <li key={x.key}>
              <button type="button" className="xb-media xb-press is-small" onClick={x.open}>
                {x.pic}
                <span className="flex min-w-0 flex-1 flex-col text-left">
                  <b className="truncate">{x.title}</b>
                  <small className="text-muted">{x.kind}</small>
                </span>
                {x.g && (
                  <span className="xb-vibe" style={{ '--p': genreColor(genres, x.g) } as CSSProperties}>
                    {x.g.name}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </XCard>
  )
}

export function CoresGeneros() {
  const { genres } = useGenreData()
  const top = topGenres(genres)
  return (
    <XCard page="generos" title="Cores dos gêneros">
      {top.length === 0 ? (
        <XEmpty>Nenhum gênero ainda.</XEmpty>
      ) : (
        <div className="xb-chips">
          {top.map((g) => (
            <Link key={g.id} to="/generos" search={{ g: g.id } as never} className="xb-chip is-solid" style={{ '--p': genreColor(genres, g) } as CSSProperties}>
              {g.favorite && '★ '}
              {g.name}
            </Link>
          ))}
        </div>
      )}
    </XCard>
  )
}
