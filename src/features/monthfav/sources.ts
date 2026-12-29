import { artistKindLabel } from '@/domain/artists'
import { useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useCollection } from '@/data/hooks'
import type { FavItem, FavSnapshot, Review } from '@/domain/entities'
import { foldKey, isManual } from '@/domain/favorites'
import { answeredList } from '@/domain/review-questions'
import { areaOfBook } from '@/domain/spirit'
import { useOpenRef, useLinkables, type Linkable } from '../links/useLinkables'
import type { LinkType } from '@/domain/links'

const EMPTY: never[] = []
/** De onde sai um favorito: o registro de verdade, com as etiquetas que as subcategorias usam para filtrar. */
export type FavSource = Omit<Linkable, 'type'> & { type: string; tags: string[]; tall?: boolean; rating?: number | null; by?: string | null; facts?: string | null; quotes?: string[]; note?: string | null; place?: string | null; parent?: { type: LinkType; id: string } }
export type SourceReview = { id: string; label: string; rating: number | null; text: string | null; date: string | null }

/** Como cada origem se chama no botão “Abrir …” e na tabela. */
export const ORIGIN: Record<string, string> = {
  titulo: 'Assistir', temporada: 'Assistir', personagem: 'Assistir', cena: 'Assistir', trilha: 'Assistir', franquia: 'Assistir', livro: 'Biblioteca', autor: 'Biblioteca', saga: 'Biblioteca', trecho: 'Biblioteca', musica: 'Ouvir', album: 'Ouvir', artista: 'Ouvir', playlist: 'Ouvir',
  lugar: 'Explorar', item: 'Explorar', receita: 'Alimentação', ingrediente: 'Alimentação', hobby: 'Hobbies', desejo: 'Wishlist', compra: 'Compras', gasto: 'Finanças', produto: 'Beleza', beleza: 'Beleza', look: 'Guarda-roupa', peca: 'Guarda-roupa', combinacao: 'Identidade Visual', referencia: 'Identidade Visual', painel: 'Identidade Visual', paleta: 'Identidade Visual',
  estudo: 'Estudos', estudo_grupo: 'Estudos', material: 'Estudos', espirito: 'Espiritualidade', espirito_registro: 'Espiritualidade', poema: 'Poemas', fragmento: 'Poemas', diario: 'Diário terapêutico', dia: 'Diário', habito: 'Hábitos', meta: 'Metas', projeto: 'Metas e projetos', inspiracao: 'Inspirações', genero: 'Gêneros', tarefa: 'Pendências', atividade: 'Rotina', compromisso: 'Calendário', treino: 'Treinos', exercicio: 'Treinos', profissional: 'Saúde', consulta: 'Saúde', situacao: 'Saúde', episodio: 'Saúde',
}
const REVIEW_OF: Record<Review['targetType'], string> = { filme: 'titulo', serie: 'titulo', temporada: 'titulo', episodio: 'titulo', franquia: 'franquia', livro: 'livro', saga: 'saga', lugar: 'lugar', album: 'album', desejo: 'desejo', compra: 'compra' }
const br = (d?: string | null) => (d ? d.split('-').reverse().join('/') : null)
const join = (...x: (string | null | undefined | false)[]) => x.filter(Boolean).join(' · ') || null

/** Todos os registros do app que podem virar favorito, num índice só, e as avaliações de cada um. */
export function useFavSources() {
  const { all } = useLinkables()
  const titles = useCollection('titles').data ?? EMPTY
  const franchises = useCollection('franchises').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  const tracks = useCollection('music_tracks').data ?? EMPTY
  const albums = useCollection('music_albums').data ?? EMPTY
  const artists = useCollection('music_artists').data ?? EMPTY
  const authors = useCollection('book_authors').data ?? EMPTY
  const places = useCollection('places').data ?? EMPTY
  const items = useCollection('place_items').data ?? EMPTY
  const foods = useCollection('food_items').data ?? EMPTY
  const shop = useCollection('shop_items').data ?? EMPTY
  const products = useCollection('beauty_products').data ?? EMPTY
  const hobbies = useCollection('hobbies').data ?? EMPTY
  const days = useCollection('journal_days').data ?? EMPTY
  const materials = useCollection('study_materials').data ?? EMPTY
  const topics = useCollection('study_topics').data ?? EMPTY
  const genres = useCollection('genres').data ?? EMPTY
  const nodes = useCollection('spirit_nodes').data ?? EMPTY
  const records = useCollection('spirit_records').data ?? EMPTY
  const reviews = useCollection('reviews').data ?? EMPTY

  const sources = useMemo(() => {
    const ix = <T extends { id: string }>(xs: readonly T[]) => new Map(xs.map((x) => [x.id, x]))
    const T = ix(titles)
    const B = ix(books)
    const M = ix(tracks)
    const A = ix(albums)
    const AR = ix(artists)
    const AU = ix(authors)
    const L = ix(places)
    const I = ix(items)
    const F = ix(foods)
    const P = ix(products)
    const H = ix(hobbies)
    const N = ix(nodes)
    const R = ix(records)
    const G = ix(genres)
    const names = (ids: string[] | undefined) => (ids ?? []).map((g) => G.get(g)?.name).filter(Boolean).join(', ')
    const nodeTags = (id: string | null | undefined): string[] => {
      const n = id ? N.get(id) : undefined
      if (!n) return []
      const out = [`e:${n.kind}`]
      const area = areaOfBook(n.book)
      if (area) out.push(`e:${area}`, ...(n.kind === 'pratica' ? [`e:${area}-pratica`] : []))
      const t = n.typeId ? N.get(n.typeId) : undefined
      if (t) out.push(`e:${foldKey(t.title)}`)
      for (let p = n.parentId ? N.get(n.parentId) : undefined, i = 0; p && i < 12; p = p.parentId ? N.get(p.parentId) : undefined, i++) out.push(`e:${foldKey(p.title)}`)
      return out
    }
    const out: FavSource[] = all.map((x): FavSource => {
      const s: FavSource = { ...x, tags: [x.type] }
      const add = (p: Partial<FavSource>, ...tags: string[]) => Object.assign(s, p, { tags: [...s.tags, ...tags] })
      if (x.type === 'titulo') {
        const t = T.get(x.id)
        if (t) add({ tall: true, rating: t.rating, by: t.creators, facts: join(names(t.genreIds), t.finishedOn && `visto em ${br(t.finishedOn)}`), quotes: t.favorites.filter((f) => f.kind === 'frase').map((f) => f.text) }, t.kind)
      } else if (x.type === 'livro') {
        const b = B.get(x.id)
        if (b) add({ tall: true, rating: b.rating, by: b.author, facts: join(names(b.genreIds), b.finishedOn && `lido em ${br(b.finishedOn)}`), quotes: b.quotes.map((q) => q.text) })
      } else if (x.type === 'saga') add({ tall: true })
      else if (x.type === 'musica') {
        const m = M.get(x.id)
        if (m) add({ rating: m.rating, by: m.artist, facts: join(names(m.genreIds), m.albumId && A.get(m.albumId)?.title), note: m.notes })
      } else if (x.type === 'album') {
        const m = A.get(x.id)
        if (m) add({ rating: m.rating, by: m.artist, facts: join(m.year ? String(m.year) : null, names(m.genreIds)), note: m.notes })
      } else if (x.type === 'artista') {
        const m = AR.get(x.id)
        if (m) add({ rating: m.rating, by: null, facts: join(artistKindLabel(m.kind), names(m.genreIds), m.country), note: m.notes })
      } else if (x.type === 'autor') {
        const m = AU.get(x.id)
        if (m) add({ rating: m.rating, by: null, facts: join(names(m.genreIds), m.country), note: m.notes })
      } else if (x.type === 'lugar') {
        const p = L.get(x.id)
        if (p) add({ rating: p.rating, by: p.kind, place: join(p.address, p.city), facts: join(p.city, p.visitedOn && `visitado em ${br(p.visitedOn)}`), image: p.photo ?? p.photos[0] ?? null }, ...(p.kind ? [`lugar:${foldKey(p.kind)}`] : []))
      } else if (x.type === 'item') {
        const i = I.get(x.id)
        if (i) add({ rating: i.rating, by: i.placeId ? (L.get(i.placeId)?.name ?? null) : null, facts: join(i.category, i.triedOn && `experimentado em ${br(i.triedOn)}`), note: i.comments, image: i.photo ?? i.photos[0] ?? null }, ...(i.kind ? [`item:${i.kind}`] : ['item:comida', 'item:bebida', 'item:produto', 'item:experiencia']))
      } else if (x.type === 'receita') {
        const f = F.get(x.id)
        if (f) add({ facts: join(f.minutes ? `${f.minutes} min` : null, f.difficulty), note: f.notes })
      } else if (x.type === 'produto') {
        const p = P.get(x.id)
        if (p) add({ rating: p.rating, by: p.brand, facts: p.category, note: p.notes })
      } else if (x.type === 'hobby') {
        const h = H.get(x.id)
        if (h) add({ rating: h.rating, facts: h.category, image: h.cover ?? null })
      } else if (x.type === 'espirito') add({}, ...nodeTags(x.id))
      else if (x.type === 'espirito_registro') {
        const r = R.get(x.id)
        if (r) add({ image: r.photos[0] ?? (r.nodeId ? N.get(r.nodeId)?.image : null) ?? null, facts: br(r.date) }, `e:${r.kind}`, ...(r.area ? [`e:${r.area}`, ...(r.kind === 'realizacao' ? [`e:${r.area}-pratica`] : [])] : []), ...nodeTags(r.nodeId).filter((t) => t !== 'e:ficha' && t !== 'e:pagina'))
      }
      return s
    })
    const extra = (p: Omit<FavSource, 'color' | 'tags'> & { color?: string }) => out.push({ color: '#6b4c9a', tags: [p.type], ...p })
    for (const t of titles) {
      if (t.deletedAt) continue
      const parent = { type: 'titulo' as const, id: t.id }
      for (const s of t.seasons) extra({ type: 'temporada', id: `${t.id}#${s.id}`, title: `${t.title} · ${s.name || `${s.number}ª temporada`}`, sub: 'Temporada', image: t.poster, tall: true, parent })
      for (const s of t.seasons) for (const e of s.episodes) extra({ type: 'temporada', id: `${t.id}#${s.id}#${e.id}`, title: `${t.title} · ${s.number}x${String(e.number).padStart(2, '0')}${e.name ? ` ${e.name}` : ''}`, sub: 'Episódio', image: t.poster, tall: true, parent })
      for (const c of t.characters) extra({ type: 'personagem', id: `${t.id}#${c.id}`, title: c.name, sub: `Personagem · ${t.title}`, by: t.title, image: c.photo ?? null, tall: true, note: c.note ?? null, parent })
      for (const f of t.favorites) if (f.text.trim()) extra({ type: f.kind === 'frase' ? 'trecho' : 'cena', id: `${t.id}#${f.id}`, title: f.text.slice(0, 200), sub: `${f.kind === 'frase' ? 'Frase' : 'Cena'} · ${t.title}`, by: t.title, image: t.poster, tall: true, quotes: f.kind === 'frase' ? [f.text] : [], parent })
      for (const s of t.soundtrack) extra({ type: 'trilha', id: `${t.id}#${s.id}`, title: s.title, sub: join('Trilha sonora', t.title)!, by: s.artist ?? null, image: t.poster, tall: true, parent })
    }
    for (const f of franchises) if (!f.deletedAt) extra({ type: 'franquia', id: f.id, title: f.name, sub: 'Coleção de filmes ou séries', image: titles.find((t) => t.franchiseId === f.id && !t.deletedAt && t.poster)?.poster ?? null, tall: true })
    for (const b of books) if (!b.deletedAt) for (const q of b.quotes) if (q.text.trim()) extra({ type: 'trecho', id: `${b.id}#${q.id}`, title: q.text.slice(0, 200), sub: `Frase · ${b.title}`, by: b.title, image: b.cover, tall: true, quotes: [q.text], color: '#4e8a6a', parent: { type: 'livro', id: b.id } })
    for (const f of foods) if (!f.deletedAt && (f.kind === 'ingrediente' || f.kind === 'produto')) extra({ type: 'ingrediente', id: f.id, title: f.name, sub: 'Ingrediente ou produto', by: f.brand ?? null, image: f.photo, color: '#a8553a' })
    for (const s of shop) if (!s.deletedAt && s.status === 'comprado') extra({ type: 'compra', id: s.id, title: s.name, sub: 'Compra', by: s.boughtStore ?? s.store ?? null, image: s.image, facts: s.boughtOn ? `comprado em ${br(s.boughtOn)}` : null, color: '#8a6248' })
    for (const d of days) if (!d.deletedAt) extra({ type: 'dia', id: d.id, title: d.title?.trim() || `Dia ${br(d.day)}`, sub: `Diário · ${br(d.day)}`, color: '#5b4a8a' })
    for (const m of materials) if (!m.deletedAt) extra({ type: 'material', id: m.id, title: m.title, sub: join('Material de estudo', topics.find((t) => t.id === m.topicId)?.title)!, note: m.notes ?? null, color: '#4778d0', parent: { type: 'estudo', id: m.topicId } })
    return out
  }, [all, titles, franchises, books, tracks, albums, artists, authors, places, items, foods, shop, products, hobbies, days, materials, topics, genres, nodes, records])

  const byKey = useMemo(() => new Map(sources.map((s) => [`${s.type}:${s.id}`, s])), [sources])
  const byTarget = useMemo(() => {
    const m = new Map<string, Review[]>()
    for (const r of reviews) if (!r.deletedAt) m.set(`${REVIEW_OF[r.targetType]}:${r.targetId}`, [...(m.get(`${REVIEW_OF[r.targetType]}:${r.targetId}`) ?? []), r])
    return m
  }, [reviews])

  const find = (type: string | null | undefined, id: string | null | undefined) => (type && id ? (byKey.get(`${type}:${id}`) ?? null) : null)
  /** As avaliações de um registro (a nova primeiro). As de música e de item de lugar moram neles mesmos. */
  const reviewsOf = (s: FavSource | null): SourceReview[] => {
    if (!s) return []
    if (s.type === 'item') return s.rating || s.note ? [{ id: `item-${s.id}`, label: 'Avaliação do item', rating: s.rating ?? null, text: s.note ?? null, date: null }] : []
    if (s.type === 'musica') return s.rating || s.note ? [{ id: `musica-${s.id}`, label: 'Avaliação da música', rating: s.rating ?? null, text: s.note ?? null, date: null }] : []
    const [base, season] = s.type === 'temporada' ? [s.parent!.id, titles.find((t) => t.id === s.parent!.id)?.seasons.find((x) => x.id === s.id.split('#')[1])?.number] : [s.id, undefined]
    return [...(byTarget.get(`${s.type === 'temporada' ? 'titulo' : s.type}:${base}`) ?? [])]
      .filter((r) => season === undefined || r.season === season)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((r) => {
        const qa = answeredList(r.targetType, r.answers)
        const what = r.targetType === 'temporada' ? `Temporada ${r.season}` : r.targetType === 'episodio' ? `Episódio ${r.season}x${r.episode}` : 'Avaliação'
        return { id: r.id, label: `${what}${r.finishedOn ? ` · ${br(r.finishedOn)}` : ''}${r.status === 'rascunho' ? ' · começada' : ''}`, rating: r.rating ?? null, text: r.answers.frase || qa.find((x) => x.a.length <= 280)?.a || qa[0]?.a || null, date: r.finishedOn ?? null }
      })
  }
  return { sources, find, reviewsOf }
}
export type FavSources = ReturnType<typeof useFavSources>

export const matchesSrc = (s: FavSource, src: string[]) => !src.length || s.tags.some((t) => src.includes(t))
/** O resumo guardado com o favorito: só aparece se o original sumir. */
export const snapshotOf = (s: FavSource, r?: SourceReview | null): FavSnapshot => ({ title: s.title, image: s.image ?? null, sub: s.by || s.sub || null, rating: r?.rating ?? s.rating ?? null, review: r?.text?.slice(0, 4000) ?? null })

/** Um favorito pronto para mostrar: o que é do original vem do original; a reflexão é do mês. */
export function resolveFav(i: FavItem, src: FavSources) {
  const s = src.find(i.refType, i.refId)
  const reviews = src.reviewsOf(s)
  const review = reviews.find((r) => r.id === i.reviewId) ?? reviews[0] ?? null
  const manual = isManual(i)
  const gone = !manual && !s
  return {
    source: s,
    reviews,
    review: review ?? (gone && i.snapshot.review ? { id: '', label: 'Avaliação', rating: i.snapshot.rating ?? null, text: i.snapshot.review, date: null } : null),
    gone,
    manual,
    title: s?.title || i.title || i.snapshot.title || 'Sem nome',
    // a foto que ela pôs neste favorito vale mais; depois a do original
    image: i.image || s?.image || (gone ? i.snapshot.image : null) || null,
    by: s?.by || s?.sub || (gone ? i.snapshot.sub : null) || null,
    facts: s?.facts ?? null,
    original: s ? (review?.rating ?? s.rating ?? null) : gone ? (i.snapshot.rating ?? null) : null,
    tall: s?.tall ?? false,
    color: s?.color ?? '#7b6b96',
    origin: !manual && i.refType ? (ORIGIN[i.refType] ?? 'Vidari') : null,
  }
}
export type Resolved = ReturnType<typeof resolveFav>

/** Abre o registro original (a página dele, já nele) ou a avaliação. */
export function useOpenSource() {
  const openRef = useOpenRef(true)
  const navigate = useNavigate()
  const days = useCollection('journal_days').data ?? EMPTY
  const foods = useCollection('food_items').data ?? EMPTY
  return {
    review: (id: string) => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'avaliacao', id } } as never),
    source: (s: FavSource) => {
      const { type, id } = s
      if (type === 'dia') return void navigate({ to: '/palavras/meu-diario/dia', search: { d: days.find((x) => x.id === id)?.day } } as never)
      if (type === 'ingrediente' && foods.length) return void navigate({ to: '/corpo/alimentacao/biblioteca', search: { item: id } } as never)
      if (type === 'compra') return void navigate({ to: '/pilares/financas/compras/gerais' } as never)
      if (type === 'franquia') return void navigate({ to: '/assistir/filmes', search: { f: id } } as never)
      // o que mora dentro de outra coisa (personagem, trecho, temporada) abre a página dela
      openRef(s.parent ? { type: s.parent.type, id: s.parent.id } : { type: type as LinkType, id })
    },
  }
}
