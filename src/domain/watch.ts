import type { Episode, Franchise, Review, ReviewTarget, Season, Title, TitleKind, TitleStatus } from './entities'

/**
 * Assistir: filmes e séries.
 * - Séries guardam as temporadas e os episódios dentro do próprio título.
 * - Marcar o primeiro episódio passa a série para "Assistindo"; marcar o último, para "Finalizada".
 * - Quando algo termina (filme, série, temporada, franquia inteira), aparece em "Para escrever" nas Avaliações.
 */

export const TITLE_KIND_LABELS: Record<TitleKind, { one: string; many: string; novo: string }> = {
  filme: { one: 'Filme', many: 'Filmes', novo: 'Novo filme' },
  serie: { one: 'Série', many: 'Séries', novo: 'Nova série' },
}

/** Nome do status, no feminino para séries (Finalizada, Pausada…). */
export function statusLabel(status: TitleStatus, kind: TitleKind = 'filme'): string {
  const f = kind === 'serie'
  return { quero: 'Quero assistir', assistindo: 'Assistindo', finalizado: f ? 'Finalizada' : 'Finalizado', pausado: f ? 'Pausada' : 'Pausado', abandonado: f ? 'Abandonada' : 'Abandonado' }[status]
}

export function titleCounts(titles: Pick<Title, 'status'>[]) {
  const n = (s: TitleStatus) => titles.filter((t) => t.status === s).length
  return { todos: titles.length, quero: n('quero'), assistindo: n('assistindo'), finalizado: n('finalizado'), pausado: n('pausado'), abandonado: n('abandonado') }
}

/** Datas que acompanham a troca de status (sem apagar o que ela já escreveu). */
export function statusPatch(t: Pick<Title, 'startedOn' | 'finishedOn'>, status: TitleStatus, today: string): Partial<Title> {
  if (status === 'assistindo') return { status, startedOn: t.startedOn ?? today }
  if (status === 'finalizado') return { status, startedOn: t.startedOn ?? today, finishedOn: t.finishedOn ?? today }
  return { status }
}

/* ---------- Temporadas e episódios ---------- */

export const allEpisodes = (seasons: Season[]) => seasons.flatMap((s) => s.episodes.map((e) => ({ season: s, episode: e })))
export function episodeProgress(seasons: Season[]) {
  const all = allEpisodes(seasons)
  return { watched: all.filter((x) => x.episode.watched).length, total: all.length }
}
export const seasonDone = (s: Season) => s.episodes.length > 0 && s.episodes.every((e) => e.watched)

/** O próximo episódio a ver (o primeiro não visto, na ordem). */
export function nextEpisode(seasons: Season[]): { season: Season; episode: Episode } | null {
  const sorted = [...seasons].sort((a, b) => a.number - b.number)
  for (const s of sorted) {
    const e = [...s.episodes].sort((a, b) => a.number - b.number).find((x) => !x.watched)
    if (e) return { season: s, episode: e }
  }
  return null
}

/** Marca (ou desmarca) um episódio e devolve o que muda no título: temporadas e, se for o caso, o status e as datas. */
export function toggleEpisode(t: Pick<Title, 'seasons' | 'status' | 'startedOn' | 'finishedOn'>, seasonId: string, episodeId: string, today: string): Partial<Title> {
  const seasons = t.seasons.map((s) => (s.id !== seasonId ? s : { ...s, episodes: s.episodes.map((e) => (e.id !== episodeId ? e : e.watched ? { ...e, watched: false, watchedOn: null } : { ...e, watched: true, watchedOn: today })) }))
  const p = episodeProgress(seasons)
  const patch: Partial<Title> = { seasons }
  if (p.total > 0 && p.watched === p.total && t.status !== 'finalizado') Object.assign(patch, statusPatch(t, 'finalizado', today))
  else if (p.watched > 0 && t.status === 'quero') Object.assign(patch, statusPatch(t, 'assistindo', today))
  else if (p.watched < p.total && t.status === 'finalizado') patch.status = 'assistindo'
  return patch
}

/** "+1 episódio": marca o próximo. */
export function watchNext(t: Pick<Title, 'seasons' | 'status' | 'startedOn' | 'finishedOn'>, today: string): Partial<Title> | null {
  const n = nextEpisode(t.seasons)
  return n ? toggleEpisode(t, n.season.id, n.episode.id, today) : null
}

export const episodeLabel = (season: number, episode: number) => `T${season} E${episode}`

/* ---------- Avaliações ---------- */

export interface ReviewRef {
  targetType: ReviewTarget
  targetId: string
  season?: number | null
  episode?: number | null
}
const same = (r: ReviewRef, x: ReviewRef) => r.targetType === x.targetType && r.targetId === x.targetId && (r.season ?? null) === (x.season ?? null) && (r.episode ?? null) === (x.episode ?? null)
export const findReview = (reviews: Review[], ref: ReviewRef) => reviews.find((r) => same(r, ref)) ?? null

/** Item que pede avaliação (ou uma avaliação começada e não terminada). */
export interface ToWrite {
  ref: ReviewRef
  /** título, franquia ou livro de onde vem o pôster */
  source: Title | Franchise
  label: string
  kindLabel: string
  /** quando terminou (para ordenar e mostrar "terminou ontem") */
  date: string | null
  draft: boolean
}

/**
 * O que falta escrever: filmes e séries finalizados, temporadas vistas inteiras (em séries com 2 ou mais temporadas)
 * e franquias com todos os filmes vistos, sem avaliação concluída. As começadas (rascunho) também aparecem.
 */
export function toWrite(titles: Title[], franchises: Franchise[], reviews: Review[], kind?: TitleKind): ToWrite[] {
  const out: ToWrite[] = []
  const pending = (ref: ReviewRef) => {
    const r = findReview(reviews, ref)
    return { open: !r || r.status !== 'feita', draft: !!r && r.status === 'rascunho' }
  }
  for (const t of titles) {
    if (kind && t.kind !== kind) continue
    if (t.status === 'finalizado') {
      const p = pending({ targetType: t.kind, targetId: t.id })
      if (p.open) out.push({ ref: { targetType: t.kind, targetId: t.id }, source: t, label: t.title, kindLabel: t.kind === 'serie' ? 'Série' : 'Filme', date: t.finishedOn ?? null, draft: p.draft })
    }
    if (t.kind === 'serie' && t.seasons.length > 1)
      for (const s of t.seasons) {
        if (!seasonDone(s)) continue
        const ref = { targetType: 'temporada' as const, targetId: t.id, season: s.number }
        const p = pending(ref)
        const last = s.episodes.map((e) => e.watchedOn ?? '').sort().pop() || null
        if (p.open) out.push({ ref, source: t, label: `${t.title} · Temporada ${s.number}`, kindLabel: 'Série · temporada', date: last, draft: p.draft })
      }
  }
  if (!kind || kind === 'filme')
    for (const f of franchises) {
      const films = titles.filter((t) => t.franchiseId === f.id && t.kind === 'filme')
      if (films.length < 2 || films.some((t) => t.status !== 'finalizado')) continue
      const ref = { targetType: 'franquia' as const, targetId: f.id }
      const p = pending(ref)
      const last = films.map((t) => t.finishedOn ?? '').sort().pop() || null
      if (p.open) out.push({ ref, source: f, label: f.name, kindLabel: 'Franquia inteira', date: last, draft: p.draft })
    }
  // episódios começados também aparecem, para terminar
  for (const r of reviews)
    if (r.status === 'rascunho' && r.targetType === 'episodio') {
      const t = titles.find((x) => x.id === r.targetId)
      if (t && (!kind || kind === 'serie')) out.push({ ref: { targetType: 'episodio', targetId: r.targetId, season: r.season ?? null, episode: r.episode ?? null }, source: t, label: `${t.title} · ${episodeLabel(r.season ?? 0, r.episode ?? 0)}`, kindLabel: 'Episódio', date: r.finishedOn ?? null, draft: true })
    }
  return out.sort((a, b) => Number(b.draft) - Number(a.draft) || (b.date ?? '').localeCompare(a.date ?? ''))
}

/** Rótulo de uma avaliação: "[Série A] · T1 E6", "[Franquia]"… */
export function reviewLabel(r: Review, titles: Title[], franchises: Franchise[]): { label: string; kind: string; source: Title | Franchise | null } {
  if (r.targetType === 'franquia') {
    const f = franchises.find((x) => x.id === r.targetId) ?? null
    return { label: f?.name ?? 'Franquia', kind: 'franquia inteira', source: f }
  }
  const t = titles.find((x) => x.id === r.targetId) ?? null
  const name = t?.title ?? '(título apagado)'
  if (r.targetType === 'temporada') return { label: `${name} · Temporada ${r.season}`, kind: 'temporada', source: t }
  if (r.targetType === 'episodio') return { label: `${name} · ${episodeLabel(r.season ?? 0, r.episode ?? 0)}`, kind: 'episódio', source: t }
  if (r.targetType === 'serie') return { label: name, kind: 'série inteira', source: t }
  if (t?.franchiseId) {
    const films = titles.filter((x) => x.franchiseId === t.franchiseId).sort(byFranchiseOrder)
    return { label: name, kind: `filme ${films.findIndex((x) => x.id === t.id) + 1} de ${films.length} da franquia`, source: t }
  }
  return { label: name, kind: 'filme', source: t }
}

export const byFranchiseOrder = (a: Title, b: Title) => (a.franchiseOrder ?? 999) - (b.franchiseOrder ?? 999) || (a.year ?? 9999) - (b.year ?? 9999) || a.title.localeCompare(b.title, 'pt-BR')

/* ---------- O seu ano ---------- */

export function yearStats(titles: Title[], year: string) {
  const done = titles.filter((t) => t.status === 'finalizado' && t.finishedOn?.startsWith(year))
  const rated = done.filter((t) => t.rating)
  return {
    filmes: done.filter((t) => t.kind === 'filme').length,
    series: done.filter((t) => t.kind === 'serie').length,
    media: rated.length ? rated.reduce((n, t) => n + (t.rating ?? 0), 0) / rated.length : null,
    done,
  }
}

/** "4,5" */
export const fmtRating = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

export const platformsOf = (titles: Pick<Title, 'platform'>[]) => [...new Set(titles.map((t) => t.platform?.trim()).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'pt-BR'))

/** Pessoas (direção, elenco, "vi com") como etiquetas: guardadas no texto separadas por vírgula. */
export const peopleOf = (s: string | null | undefined) => (s ?? '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean)
/** Junta as etiquetas cabendo no limite do campo (as que passam ficam de fora). */
export function peopleToText(v: string[], max: number): string | null {
  let out = ''
  for (const p of v) {
    const next = out ? `${out}, ${p}` : p
    if (next.length > max) break
    out = next
  }
  return out || null
}
/** Todos os nomes já usados num campo, para sugerir. */
export const peopleUsed = (titles: { creators?: string | null; castList?: string | null; watchedWith?: string | null }[], field: 'creators' | 'castList' | 'watchedWith') =>
  [...new Set(titles.flatMap((t) => peopleOf(t[field])))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
