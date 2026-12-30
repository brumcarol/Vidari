import { useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { AUTHOR_COLOR } from '@/domain/authors'
import { ARTIST_COLOR, artistKindLabel } from '@/domain/artists'
import { useCollection } from '@/data/hooks'
import { bookLabel, KIND_LABEL, RECORD_LABEL, SPIRIT_COLOR } from '@/domain/spirit'
import { CENTRAL_COLOR, centralRoute, CIRCLES, colorOfPerson, labelOf } from '@/domain/central'
import { foodPath, isRecipe } from '@/domain/food'
import { pillarVar } from '@/domain/pillars'
import { LINK_TYPE_LABELS, type LinkType, type Ref } from '@/domain/links'
import { allOptions, itemTitle } from '@/domain/wardrobe'
import { formatCurrency } from '@/lib/format'
import { usePeek, type PeekKind } from '../item/peek'

const EMPTY: never[] = []
/**
 * Uma coisa que dá para ligar. Além do nome, o que o cartão de cada tipo mostra:
 * `meta` (status, nota, quantas visitas…), `url` (o ▶ da música), `snippet` (o começo do poema), `swatches` (as cores da paleta), `amount` (o gasto).
 */
export type Linkable = { type: LinkType; id: string; title: string; sub: string; color: string; image?: string | null; meta?: string | null; url?: string | null; snippet?: string | null; swatches?: string[]; amount?: number | null }

/** Tudo o que dá para ligar, num índice só (para buscar em “+ Ligar” e mostrar o nome do outro lado). */
export function useLinkables() {
  const titles = useCollection('titles').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  const tracks = useCollection('music_tracks').data ?? EMPTY
  const albums = useCollection('music_albums').data ?? EMPTY
  const artists = useCollection('music_artists').data ?? EMPTY
  const authors = useCollection('book_authors').data ?? EMPTY
  const playlists = useCollection('music_links').data ?? EMPTY
  const places = useCollection('places').data ?? EMPTY
  const pItems = useCollection('place_items').data ?? EMPTY
  const hobbies = useCollection('hobbies').data ?? EMPTY
  const wishes = useCollection('wishlist_items').data ?? EMPTY
  const inspirations = useCollection('inspirations').data ?? EMPTY
  const genres = useCollection('genres').data ?? EMPTY
  const goals = useCollection('goals').data ?? EMPTY
  const projects = useCollection('projects').data ?? EMPTY
  const poems = useCollection('poems').data ?? EMPTY
  const fragments = useCollection('poem_fragments').data ?? EMPTY
  const wItems = useCollection('wardrobe_items').data ?? EMPTY
  const wLooks = useCollection('wardrobe_looks').data ?? EMPTY
  const wOpts = useCollection('wardrobe_options').data ?? EMPTY
  const refs = useCollection('visual_refs').data ?? EMPTY
  const panels = useCollection('visual_panels').data ?? EMPTY
  const palettes = useCollection('visual_palettes').data ?? EMPTY
  const combos = useCollection('visual_looks').data ?? EMPTY
  const products = useCollection('beauty_products').data ?? EMPTY
  const diary = useCollection('therapy_entries').data ?? EMPTY
  const expenses = useCollection('fin_expenses').data ?? EMPTY
  const hPros = useCollection('health_pros').data ?? EMPTY
  const hItems = useCollection('health_items').data ?? EMPTY
  const fSessions = useCollection('fit_sessions').data ?? EMPTY
  const fExercises = useCollection('fit_exercises').data ?? EMPTY
  const sTopics = useCollection('study_topics').data ?? EMPTY
  const sGroups = useCollection('study_groups').data ?? EMPTY
  const habits = useCollection('habits').data ?? EMPTY
  const tasks = useCollection('tasks').data ?? EMPTY
  const blocks = useCollection('routine_blocks').data ?? EMPTY
  const cares = useCollection('beauty_tasks').data ?? EMPTY
  const events = useCollection('events').data ?? EMPTY
  const situations = useCollection('health_situations').data ?? EMPTY
  const episodes = useCollection('health_episodes').data ?? EMPTY
  const spNodes = useCollection('spirit_nodes').data ?? EMPTY
  const spRecords = useCollection('spirit_records').data ?? EMPTY
  const moments = useCollection('spiritual_connections').data ?? EMPTY
  const foods = useCollection('food_items').data ?? EMPTY
  const sagas = useCollection('sagas').data ?? EMPTY
  const people = useCollection('people').data ?? EMPTY
  const trips = useCollection('trips').data ?? EMPTY
  const documents = useCollection('documents').data ?? EMPTY
  const marks = useCollection('life_marks').data ?? EMPTY
  return useMemo(() => {
    const o = allOptions(wOpts.filter((r) => !r.deletedAt))
    const alive = <T extends { deletedAt?: string | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt)
    const all: Linkable[] = [
      ...alive(titles).map((t) => ({ type: 'titulo' as const, id: t.id, title: t.title, sub: `${t.kind === 'serie' ? 'Série' : 'Filme'}${t.year ? ` · ${t.year}` : ''}`, color: '#8a3550', image: t.poster, meta: joinMeta(TITLE_STATUS[t.status], stars(t.rating)) })),
      ...alive(books).map((b) => ({ type: 'livro' as const, id: b.id, title: b.title, sub: ['Livro', b.author].filter(Boolean).join(' · '), color: '#4e8a6a', image: b.cover, meta: joinMeta(BOOK_STATUS[b.status], stars(b.rating)) })),
      ...alive(tracks).map((t) => {
        const al = t.albumId ? albums.find((a) => a.id === t.albumId) : undefined
        return { type: 'musica' as const, id: t.id, title: t.title, sub: ['Música', t.artist].filter(Boolean).join(' · '), color: '#c2577f', image: al?.cover ?? null, url: t.url ?? null, meta: joinMeta(t.durationSec ? duration(t.durationSec) : null, al ? `do álbum ${al.title}` : null) }
      }),
      ...alive(albums).map((a) => ({ type: 'album' as const, id: a.id, title: a.title, sub: ['Álbum', a.artist].filter(Boolean).join(' · '), color: '#b0703a', image: a.cover, url: a.url ?? null, meta: joinMeta(a.year ? String(a.year) : null, countOf(tracks.filter((t) => !t.deletedAt && t.albumId === a.id).length, 'música', 'músicas')) })),
      ...alive(artists).map((a) => ({ type: 'artista' as const, id: a.id, title: a.name, sub: ['Artista', artistKindLabel(a.kind)].join(' · '), color: ARTIST_COLOR, image: a.photo ?? null, url: a.url ?? null, meta: stars(a.rating) })),
      ...alive(authors).map((a) => ({ type: 'autor' as const, id: a.id, title: a.name, sub: ['Autor', a.country].filter(Boolean).join(' · '), color: AUTHOR_COLOR, image: a.photo ?? null, url: a.url ?? null, meta: stars(a.rating) })),
      ...alive(playlists).map((p) => ({ type: 'playlist' as const, id: p.id, title: p.name, sub: 'Playlist', color: '#8b6bb8', image: p.cover, url: p.url ?? null, meta: countOf(p.trackIds?.length ?? 0, 'música', 'músicas') })),
      ...alive(places).map((p) => ({ type: 'lugar' as const, id: p.id, title: p.name, sub: ['Lugar', p.kind, p.city].filter(Boolean).join(' · '), color: '#4f6fb0', image: p.photo, meta: joinMeta(PLACE_STATUS[p.status], stars(p.rating), countOf(p.visits?.length ?? 0, 'visita', 'visitas')) })),
      ...alive(pItems).map((i) => ({ type: 'item' as const, id: i.id, title: i.name, sub: ['Item', places.find((p) => p.id === i.placeId)?.name].filter(Boolean).join(' · '), color: '#8d5a86', image: i.photo ?? null, meta: joinMeta(stars(i.rating)) })),
      ...hobbies.map((h) => ({ type: 'hobby' as const, id: h.id, title: h.name, sub: 'Hobby', color: h.pillar ? pillarVar(h.pillar) : '#3f8f8f', image: h.icon ?? h.cover })),
      ...wishes.map((w) => ({ type: 'desejo' as const, id: w.id, title: w.title, sub: 'Wishlist', color: '#8a6248', image: w.image })),
      ...inspirations.map((i) => ({ type: 'inspiracao' as const, id: i.id, title: i.name, sub: 'Inspiração', color: i.pillar ? pillarVar(i.pillar) : '#8b6bb8' })),
      ...genres.map((g) => ({ type: 'genero' as const, id: g.id, title: g.name, sub: 'Gênero', color: g.color ?? '#6b3f7a' })),
      ...goals.map((g) => ({ type: 'meta' as const, id: g.id, title: g.title, sub: 'Meta', color: g.pillar ? pillarVar(g.pillar) : '#6b3f7a' })),
      ...projects.map((p) => ({ type: 'projeto' as const, id: p.id, title: p.title, sub: 'Projeto', color: '#6b3f7a' })),
      ...alive(poems).map((p) => ({ type: 'poema' as const, id: p.id, title: p.title?.trim() || firstLine(p.body) || 'Poema sem título', sub: p.status === 'pronto' ? 'Poema' : 'Poema · rascunho', color: '#7a4a8a', snippet: firstLines(p.body, 2) })),
      ...alive(fragments).map((f) => ({ type: 'fragmento' as const, id: f.id, title: firstLine(f.text, 70), sub: 'Fragmento', color: '#8a6a3a' })),
      ...alive(wItems).map((i) => ({ type: 'peca' as const, id: i.id, title: itemTitle(i, o), sub: 'Guarda-roupa', color: '#a8506e', image: i.photos[0] ?? null })),
      ...alive(wLooks).map((l) => ({ type: 'look' as const, id: l.id, title: l.name, sub: 'Look do Guarda-roupa', color: '#a8506e', image: l.elements.find((e) => e.photo)?.photo ?? null })),
      ...alive(refs).map((r) => ({ type: 'referencia' as const, id: r.id, title: r.title, sub: 'Referência visual', color: '#8b6bb8', image: r.image ?? null })),
      ...alive(panels).map((p) => ({ type: 'painel' as const, id: p.id, title: p.name, sub: 'Painel', color: '#8b6bb8' })),
      ...alive(palettes).map((p) => ({ type: 'paleta' as const, id: p.id, title: p.name, sub: 'Paleta', color: p.colors[0]?.hex ?? '#8b6bb8', swatches: p.colors.slice(0, 6).map((c) => c.hex) })),
      ...alive(combos).map((c) => ({ type: 'combinacao' as const, id: c.id, title: c.name, sub: 'Combinação do Laboratório', color: '#8b6bb8' })),
      ...alive(products).map((p) => ({ type: 'produto' as const, id: p.id, title: p.name, sub: ['Produto de beleza', p.brand].filter(Boolean).join(' · '), color: '#b0506e', image: p.photo ?? null })),
      ...alive(diary)
        .filter((e) => e.kind !== 'reflexao' || e.body.trim())
        .map((e) => ({ type: 'diario' as const, id: e.id, title: e.title?.trim() || DIARY_KIND[e.kind] || 'Registro', sub: `Diário · ${new Date(e.at).toLocaleDateString('pt-BR')}`, color: '#5b4a8a' })),
      ...alive(expenses).map((e) => ({ type: 'gasto' as const, id: e.id, title: e.description, sub: `Gasto · ${formatCurrency(e.amount)} · ${e.date.split('-').reverse().join('/')}`, color: '#3f7a5a', amount: e.amount })),
      ...alive(hPros).map((p) => ({ type: 'profissional' as const, id: p.id, title: p.name, sub: p.kind === 'clinica' ? 'Clínica' : 'Profissional de saúde', color: SAUDE })),
      ...alive(hItems).map((i) => ({ type: 'consulta' as const, id: i.id, title: i.name, sub: [HEALTH_KIND[i.kind] ?? 'Consulta', i.date ? i.date.split('-').reverse().join('/') : null].filter(Boolean).join(' · '), color: SAUDE })),
      ...alive(fSessions).map((t) => ({ type: 'treino' as const, id: t.id, title: t.name, sub: ['Treino', t.modality, t.focus].filter(Boolean).join(' · '), color: SAUDE })),
      ...alive(fExercises).map((e) => ({ type: 'exercicio' as const, id: e.id, title: e.name, sub: ['Exercício', e.modality, e.region].filter(Boolean).join(' · '), color: SAUDE })),
      ...alive(sGroups)
        .filter((g) => !g.parentId)
        .map((g) => ({ type: 'estudo_grupo' as const, id: g.id, title: `${(g.meta?.flag as string) ?? g.icon ?? ''} ${g.name}`.trim(), sub: `Estudos · ${STUDY_AREA[g.area] ?? ''}`, color: g.color ?? ESTUDOS })),
      ...alive(sTopics).map((t) => {
        const g = sGroups.find((x) => x.id === t.groupId)
        const p = g?.parentId ? sGroups.find((x) => x.id === g.parentId) : undefined
        return { type: 'estudo' as const, id: t.id, title: t.kind === 'pais' ? `${t.info?.flag ?? ''} ${t.title}`.trim() : t.title, sub: ['Estudos', p?.name, t.level ? (t.level === 'C' ? 'C1/C2' : t.level) : null, g?.name].filter(Boolean).join(' · '), color: p?.color ?? g?.color ?? ESTUDOS }
      }),
      ...alive(habits).map((h) => ({ type: 'habito' as const, id: h.id, title: h.name, sub: h.archived ? 'Hábito · arquivado' : 'Hábito', color: h.pillar ? pillarVar(h.pillar) : '#6b4ea0' })),
      ...alive(tasks).map((t) => ({ type: 'tarefa' as const, id: t.id, title: t.title, sub: ['Tarefa', t.dueDate ? t.dueDate.split('-').reverse().join('/') : null].filter(Boolean).join(' · '), color: t.pillar ? pillarVar(t.pillar) : '#6b4ea0' })),
      ...alive(blocks).map((b) => ({ type: 'atividade' as const, id: b.id, title: b.title, sub: b.beautyTaskId ? 'Rotina · Beleza' : b.houseTaskId ? 'Rotina · Casa' : 'Atividade da rotina', color: b.pillar ? pillarVar(b.pillar) : '#6b4ea0' })),
      ...alive(cares).map((c) => ({ type: 'beleza' as const, id: c.id, title: c.title, sub: 'Cuidado de beleza', color: '#a8335f' })),
      ...alive(situations).map((x) => ({ type: 'situacao' as const, id: x.id, title: x.name, sub: 'Saúde · Ocorrência', color: x.color ?? SAUDE, meta: countOf(episodes.filter((e) => !e.deletedAt && e.situationId === x.id).length, 'episódio', 'episódios') })),
      ...alive(episodes).map((e) => ({ type: 'episodio' as const, id: e.id, title: `${situations.find((x) => x.id === e.situationId)?.name ?? 'Episódio'} · ${e.startDate.split('-').reverse().join('/')}`, sub: 'Episódio de saúde', color: SAUDE, meta: e.intensity != null ? `intensidade ${e.intensity}` : null })),
      ...alive(events).map((e) => ({ type: 'compromisso' as const, id: e.id, title: e.title, sub: `Compromisso · ${e.date.split('-').reverse().join('/')}`, color: e.color ?? (e.pillar ? pillarVar(e.pillar) : '#6b4ea0') })),
      ...alive(spNodes)
        .filter((n) => n.kind !== 'modelo')
        .map((n) => ({ type: 'espirito' as const, id: n.id, title: n.title, sub: `${KIND_LABEL[n.kind]} · ${bookLabel(n.book)}`, color: n.color ?? SPIRIT_COLOR, image: n.image ?? null })),
      ...alive(spRecords).map((r) => ({ type: 'espirito_registro' as const, id: r.id, title: r.title || RECORD_LABEL[r.kind], sub: [RECORD_LABEL[r.kind], r.date ? r.date.split('-').reverse().join('/') : r.year].filter(Boolean).join(' · '), color: SPIRIT_COLOR, image: r.photos[0] ?? null })),
    ]
    all.push(...alive(moments).map((c) => ({ type: 'conexao' as const, id: c.id, title: c.title || c.type, sub: `Conexão espiritual · ${c.date.split('-').reverse().join('/')}`, color: SPIRIT_COLOR })))
    const recipes = alive(foods).filter((f) => isRecipe(f) || f.kind === 'montagem')
    all.push(
      ...recipes.map((f) => ({ type: 'receita' as const, id: f.id, title: f.name, sub: 'Receita', color: '#a8553a', image: f.photo ?? null, meta: joinMeta(f.minutes ? `${f.minutes} min` : null) })),
      ...alive(sagas).map((s) => ({ type: 'saga' as const, id: s.id, title: s.name, sub: ['Saga', s.author].filter(Boolean).join(' · '), color: '#8a5a3c', image: s.cover ?? books.find((b) => b.sagaId === s.id && !b.deletedAt && b.cover)?.cover ?? null })),
    )
    all.push(
      ...alive(people).map((p) => ({ type: 'pessoa' as const, id: p.id, title: p.name, sub: ['Pessoa', labelOf(CIRCLES, p.circle)].join(' · '), color: colorOfPerson(p), image: p.photo ?? null })),
      ...alive(trips).map((t) => ({ type: 'viagem' as const, id: t.id, title: t.name, sub: ['Viagem', t.startsOn ? t.startsOn.split('-').reverse().join('/') : null].filter(Boolean).join(' · '), color: CENTRAL_COLOR.viagens, image: t.photosAfter[0] ?? t.photosBefore[0] ?? null })),
      ...alive(documents).map((d) => ({ type: 'documento' as const, id: d.id, title: d.name, sub: ['Documento', d.dueOn ? `vence em ${d.dueOn.split('-').reverse().join('/')}` : null].filter(Boolean).join(' · '), color: CENTRAL_COLOR.documentos })),
      ...alive(marks).filter((m) => !m.refType).map((m) => ({ type: 'marco' as const, id: m.id, title: m.title, sub: `Linha da vida · ${m.year}`, color: m.color ?? CENTRAL_COLOR.vida, image: m.photos[0] ?? null })),
    )
    const byKey = new Map(all.map((x) => [`${x.type}:${x.id}`, x]))
    return { all, find: (r: Ref) => byKey.get(`${r.type}:${r.id}`) ?? null }
  }, [moments, titles, books, tracks, albums, artists, authors, playlists, places, pItems, hobbies, wishes, inspirations, genres, goals, projects, poems, fragments, wItems, wLooks, wOpts, refs, panels, palettes, combos, products, diary, expenses, hPros, hItems, fSessions, fExercises, sTopics, sGroups, habits, tasks, blocks, cares, events, situations, episodes, spNodes, spRecords, foods, sagas, people, trips, documents, marks])
}

export const typeLabel = (t: string) => LINK_TYPE_LABELS[t as LinkType] ?? 'Coisa'

const BOOK_STATUS: Record<string, string> = { quero: 'quero ler', lendo: 'lendo', lido: 'lido', abandonado: 'abandonado' }
const TITLE_STATUS: Record<string, string> = { quero: 'quero ver', assistindo: 'assistindo', finalizado: 'visto', pausado: 'pausado', abandonado: 'abandonado' }
const PLACE_STATUS: Record<string, string> = { quero: 'quero conhecer', planejado: 'planejado', visitado: 'visitado' }
const joinMeta = (...xs: (string | null | undefined)[]) => xs.filter(Boolean).join(' · ') || null
const stars = (n: number | null | undefined) => (n ? `★ ${n.toLocaleString('pt-BR')}` : null)
const countOf = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : null)
const duration = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
const firstLines = (t: string, n: number) => {
  const ls = t.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, n)
  return ls.length ? ls.join(' / ').slice(0, 160) : null
}
const firstLine = (t: string, max = 80) => {
  const l = t.split('\n').find((x) => x.trim())?.trim() ?? ''
  return l.length > max ? `${l.slice(0, max - 1)}…` : l
}
const SAUDE = 'var(--v-pillar-saude, #d9a21b)'
const ESTUDOS = 'var(--v-pillar-estudos, #4778d0)'
const STUDY_AREA: Record<string, string> = { idiomas: 'Idiomas', pessoais: 'Estudos Pessoais', curiosidades: 'Curiosidades', paises: 'Países' }
const STUDY_PATH: Record<string, string> = { idiomas: '/pilares/estudos/idiomas', pessoais: '/pilares/estudos/pessoais', curiosidades: '/pilares/estudos/curiosidades', paises: '/pilares/estudos/paises' }
const HEALTH_KIND: Record<string, string> = { consulta: 'Consulta', exame: 'Exame', procedimento: 'Procedimento', retorno: 'Retorno' }
const DIARY_KIND: Record<string, string> = { emocao: 'Registro emocional', reflexao: 'Reflexão do dia', descoberta: 'Descoberta', revisao: 'Revisão', gatilho: 'Gatilho', padrao: 'Padrão', estrategia: 'Estratégia', inventario: 'Inventário' }

const VISUAL = '/pilares/beleza/identidade-visual'
/** Os tipos que abrem a página deles (os outros abrem a paginazinha). */
const PAGE_OF: Partial<Record<LinkType, (id: string) => { to: string; params?: Record<string, string>; search?: Record<string, string> }>> = {
  poema: (id) => ({ to: '/palavras/poemas/poema/$id', params: { id } }),
  estudo: (id) => ({ to: '/ver/$tipo/$id', params: { tipo: 'estudo', id } }),
  fragmento: () => ({ to: '/palavras/poemas/fragmentos' }),
  combinacao: (id) => ({ to: VISUAL, search: { parte: 'laboratorio', id } }),
  diario: (id) => ({ to: '/palavras/diario/arquivo', search: { abrir: id } }),
  gasto: () => ({ to: '/pilares/financas/despesas-variaveis' }),
  habito: (id) => ({ to: '/ver/$tipo/$id', params: { tipo: 'habito', id } }),
  tarefa: (id) => ({ to: '/ver/$tipo/$id', params: { tipo: 'tarefa', id } }),
  beleza: (id) => ({ to: '/ver/$tipo/$id', params: { tipo: 'beleza', id } }),
  atividade: (id) => ({ to: '/ver/$tipo/$id', params: { tipo: 'atividade', id } }),
  compromisso: (id) => ({ to: '/ver/$tipo/$id', params: { tipo: 'compromisso', id } }),
  espirito: (id) => ({ to: '/ver/$tipo/$id', params: { tipo: 'espirito', id } }),
  espirito_registro: (id) => ({ to: '/ver/$tipo/$id', params: { tipo: 'espirito', id } }),
  conexao: (id) => ({ to: '/pilares/espiritualidade/conexao-espiritual', search: { r: id } }),
  saga: (id) => ({ to: '/ver/$tipo/$id', params: { tipo: 'saga', id } }),
  situacao: (id) => ({ to: '/pilares/saude/ocorrencias', search: { id } }),
  pessoa: (id) => centralRoute(`pessoa:${id}`),
  viagem: (id) => centralRoute(`viagem:${id}`),
  documento: (id) => centralRoute(`documento:${id}`),
  marco: (id) => centralRoute(`marco:${id}`),
}

/** Abrir o outro lado de uma ligação: a página dele (poema, peça, painel, Diário…) ou a paginazinha (filme, livro, lugar…). */
/** `full`: vai direto para a página do registro, sem a paginazinha antes. */
export function useOpenRef(full = false) {
  const open = usePeek((s) => s.open)
  const close = usePeek((s) => s.close)
  const navigate = useNavigate()
  const sGroups = useCollection('study_groups').data ?? EMPTY
  const foods = useCollection('food_items').data ?? EMPTY
  return (r: Ref) => {
    if (r.type === 'receita') {
      const f = foods.find((x) => x.id === r.id)
      close()
      return void navigate({ to: f ? foodPath(f) : '/corpo/alimentacao/receitas', search: { item: r.id } } as never)
    }
    if (r.type === 'estudo_grupo') {
      // idioma, categoria ou continente: a página da área, aberta nele
      const g = sGroups.find((x) => x.id === r.id)
      close()
      return void navigate({ to: g ? STUDY_PATH[g.area] : '/pilares/estudos', search: g ? { g: g.parentId ?? g.id } : {} } as never)
    }
    const page = PAGE_OF[r.type as LinkType]
    if (!page && !full) return open({ tipo: r.type as PeekKind, id: r.id })
    close()
    void navigate((page ? page(r.id) : { to: '/ver/$tipo/$id', params: { tipo: r.type, id: r.id } }) as never)
  }
}
