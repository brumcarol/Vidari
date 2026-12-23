import { useCollection } from '@/data/hooks'
import { Card, Checkbox, ItemRow, StatusBadge } from '@/design-system/components'
import { iconOf, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'
import { PAGES, pageByKey, type PageDef } from '@/config/navigation'
import type { Task } from '@/domain/entities'
import { PANEL_STATUS_LABELS, PLACE_STATUS_LABELS, WISH_STATUS_LABELS } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { isOpen, sortTasksForDisplay, TASK_ORDER_OUTSIDE, taskOrderGroup, useTasks, useToggleTask } from '@/domain/hooks'
import { DragHandle, useDragReorder } from '../common/Reorder'
import { effectiveStatus } from '@/domain/statuses'
import { toWrite } from '@/domain/watch'
import { booksToReview } from '@/domain/books'
import { todayISO } from '@/lib/format'

/** Uma linha de um bloco: cor (do pilar, cômodo, gênero…), nome, um selinho e, às vezes, o progresso. */
export interface BlockRow {
  id: string
  title: string
  color?: string | null
  meta?: string | null
  pct?: number | null
  task?: Task
}

export interface PageSummary {
  /** número do bloco e do contador (null = a página ainda não tem o que contar) */
  count: number | null
  unit: string
  rows: BlockRow[]
}

const money = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

/**
 * O resumo de qualquer página para o bloco e o contador da página principal.
 * Páginas novas, sem caso aqui, entram com a frase delas e o botão Abrir.
 */
export function useSummaryData() {
  const { tasks } = useTasks()
  return {
    tasks,
    wish: useCollection('wishlist_items').data ?? [],
    places: useCollection('places').data ?? [],
    insp: useCollection('inspirations').data ?? [],
    titles: useCollection('titles').data ?? [],
    franchises: useCollection('franchises').data ?? [],
    reviews: useCollection('reviews').data ?? [],
    books: useCollection('books').data ?? [],
    hobbies: useCollection('hobbies').data ?? [],
    genres: useCollection('genres').data ?? [],
    tracks: useCollection('music_tracks').data ?? [],
    visualPanels: useCollection('visual_panels').data ?? [],
    wardrobeItems: useCollection('wardrobe_items').data ?? [],
  }
}
export type SummaryData = ReturnType<typeof useSummaryData>

export const usePageSummary = (key: string) => pageSummary(key, useSummaryData(), todayISO())

export function pageSummary(key: string, d: SummaryData, today: string): PageSummary {
  const page = pageByKey(key)
  const { tasks, wish, places, insp, titles, franchises, reviews, books, hobbies, genres, tracks } = d
  const visualPanels = d.visualPanels ?? []
  const wardrobeItems = (d.wardrobeItems ?? []).filter((i) => !i.deletedAt && !i.archived)
  const s = (count: number | null, unit: string, rows: BlockRow[]): PageSummary => ({ count, unit, rows })
  const watchRows = (kind?: 'filme' | 'serie') =>
    titles.filter((t) => t.status === 'assistindo' && (!kind || t.kind === kind)).map((t) => ({ id: t.id, title: t.title, meta: t.kind === 'serie' ? 'Série' : 'Filme' }))
  const writeRows = () => [
    ...toWrite(titles, franchises, reviews).map((w) => ({ id: `${w.ref.targetType}:${w.ref.targetId}`, title: w.label, meta: w.draft ? 'Rascunho' : w.kindLabel })),
    ...booksToReview(books, reviews).map((b) => ({ id: `livro:${b.book.id}`, title: b.book.title, meta: b.draft ? 'Rascunho' : 'Livro' })),
  ]
  switch (key) {
    case 'wishlist': {
      const open = wish.filter((w) => w.status !== 'comprado')
      return s(open.length, open.length === 1 ? 'desejo' : 'desejos', open.map((w) => ({ id: w.id, title: w.title, meta: w.price != null ? money(w.price) : WISH_STATUS_LABELS[w.status] })))
    }
    case 'explorar': {
      const list = places.filter((p) => p.status !== 'visitado').sort((a, b) => Number(b.status === 'planejado') - Number(a.status === 'planejado'))
      return s(list.length, list.length === 1 ? 'lugar' : 'lugares', list.map((p) => ({ id: p.id, title: p.name, meta: PLACE_STATUS_LABELS[p.status] })))
    }
    case 'inspiracoes': {
      const subs = insp.filter((i) => i.parentId)
      return s(subs.length, subs.length === 1 ? 'pasta' : 'pastas', [...subs].sort((a, b) => Number(b.favorite) - Number(a.favorite)).map((i) => ({ id: i.id, title: i.name, meta: i.favorite ? '♥' : null })))
    }
    case 'assistir': {
      const rows = watchRows()
      return s(rows.length, 'assistindo', rows)
    }
    case 'assistir-filmes':
    case 'assistir-series': {
      const rows = watchRows(key === 'assistir-filmes' ? 'filme' : 'serie')
      return s(rows.length, 'assistindo', rows)
    }
    case 'avaliacoes':
    case 'assistir-avaliacoes':
    case 'biblioteca-avaliacoes': {
      const rows = writeRows().filter((r) => key === 'avaliacoes' || (key === 'biblioteca-avaliacoes' ? r.id.startsWith('livro:') : !r.id.startsWith('livro:')))
      return s(rows.length, 'para escrever', rows)
    }
    case 'biblioteca':
    case 'biblioteca-livros': {
      const reading = books.filter((b) => b.status === 'lendo')
      return s(reading.length, 'lendo', reading.map((b) => ({ id: b.id, title: b.title, meta: b.author ?? null, pct: b.pages && b.currentPage ? Math.round((b.currentPage / b.pages) * 100) : null })))
    }
    case 'biblioteca-estante': {
      const read = books.filter((b) => b.status === 'lido')
      return s(read.length, read.length === 1 ? 'lido' : 'lidos', read.map((b) => ({ id: b.id, title: b.title, meta: b.author ?? null })))
    }
    case 'hobbies': {
      const on = hobbies.filter((h) => h.status === 'praticando')
      return s(on.length, 'praticando', on.map((h) => ({ id: h.id, title: h.name, meta: h.category ?? null })))
    }
    case 'generos': {
      const top = genres.filter((g) => !g.parentId)
      return s(top.length, top.length === 1 ? 'gênero' : 'gêneros', [...top].sort((a, b) => Number(b.favorite) - Number(a.favorite)).map((g) => ({ id: g.id, title: g.name, color: g.color ?? null })))
    }
    case 'identidade-visual': {
      // os painéis dela (favoritos primeiro), em vez das pendências da Beleza
      const live = visualPanels.filter((p) => !p.archived).sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt))
      return s(live.length, live.length === 1 ? 'painel' : 'painéis', live.map((p) => ({ id: p.id, title: p.name, meta: PANEL_STATUS_LABELS[p.status] })))
    }
    case 'guarda-roupa': {
      // as peças dela (favoritas primeiro), em vez das pendências da Beleza
      const list = [...wardrobeItems].sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.createdAt.localeCompare(a.createdAt))
      return s(list.length, list.length === 1 ? 'peça' : 'peças', list.map((i) => ({ id: i.id, title: i.name.trim() || 'Peça sem nome', meta: i.favorite ? 'Favorita' : null })))
    }
    case 'musica': {
      const fav = tracks.filter((t) => t.favorite)
      return s(tracks.length, tracks.length === 1 ? 'música' : 'músicas', fav.map((t) => ({ id: t.id, title: t.title, meta: t.artist ?? null })))
    }
  }
  if (page?.pillar) {
    const open = sortTasksForDisplay(
      tasks.filter((t) => t.pillar === page.pillar && t.area !== 'inbox' && isOpen(t)),
      today,
    )
    return s(open.length, open.length === 1 ? 'pendência' : 'pendências', open.map((t) => ({ id: t.id, title: t.title, task: t, meta: t.dueDate ? effectiveStatus(t, today) : null })))
  }
  return s(null, '', [])
}

/** O bloco de uma página que não tem bloco próprio: as coisas dela em linhas coloridas, ou só o número. */
export function PageBlock({ pageKey, mode }: { pageKey: string; mode?: 'lista' | 'numero' }) {
  const page = pageByKey(pageKey)!
  const tokens = useGlobalTokens()
  const sum = usePageSummary(pageKey)
  const toggle = useToggleTask()
  const today = todayISO()
  const color = pageIconColor(page, tokens)
  const taskRows = sum.rows.flatMap((r) => (r.task ? [r.task] : []))
  const reorder = useDragReorder('tasks', taskRows, { groupOf: (t) => taskOrderGroup(t, today), outside: TASK_ORDER_OUTSIDE })
  return (
    <Card icon={iconOf(page, tokens)} title={blockLabel(page)} action={{ label: 'Abrir', to: page.path }}>
      {mode === 'numero' || (sum.rows.length === 0 && sum.count != null) ? (
        <BigNumber value={sum.count} unit={sum.unit} color={color} empty={sum.count == null ? page.summary : undefined} />
      ) : sum.rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">{page.summary}</p>
      ) : (
        <div className="flex flex-col gap-1" {...reorder.listProps}>
          {sum.rows.map((r) =>
            r.task ? (
              <ItemRow key={r.id} pillar={r.task.pillar} done={r.task.status === 'concluido'} className={cn('is-tinted', reorder.rowProps(r.id).className)} reorderId={r.id}>
                <DragHandle {...reorder.handleProps(r.id, r.title)} />
                <Checkbox checked={r.task.status === 'concluido'} onChange={(v) => toggle(r.task!, v)} label={`Concluir: ${r.title}`} />
                <span className="item-title min-w-0 truncate">{r.title}</span>
                <StatusBadge status={effectiveStatus(r.task, today)} />
              </ItemRow>
            ) : (
              <ItemRow key={r.id} color={r.color ?? color} className="is-tinted">
                <span className="item-title min-w-0 truncate">{r.title}</span>
                {r.pct != null && (
                  <span className="blk-pct" role="img" aria-label={`${r.pct}%`}>
                    <i style={{ width: `${r.pct}%` }} />
                  </span>
                )}
                {r.meta && <span className="blk-meta">{r.meta}</span>}
              </ItemRow>
            ),
          )}
        </div>
      )}
    </Card>
  )
}

/** "Só o número": o número grande na cor da página. */
export function BigNumber({ value, unit, color, empty }: { value: number | null; unit: string; color: string; empty?: string }) {
  if (value == null) return <p className="m-0 text-sm text-muted">{empty}</p>
  return (
    <p className="blk-big" style={{ '--c': color } as React.CSSProperties}>
      <b>{value}</b>
      <span>{unit}</span>
    </p>
  )
}

/** Páginas que ganham bloco genérico (as do Sistema ficam de fora; as que têm bloco próprio também). */
const OWN_BLOCK: Record<string, string> = { rotina: 'rotina', habitos: 'habitos', pendencias: 'pendencias', casa: 'casa', beleza: 'beleza', metas: 'metas', calendario: 'minicalendario', ouvir: 'musica', inbox: 'inbox' }
export const ownBlockOf = (pageKey: string) => OWN_BLOCK[pageKey]
export const genericPages = (): PageDef[] => PAGES.filter((p) => p.group !== 'sistema' && p.key !== 'dashboard' && !OWN_BLOCK[p.key])

/** Nome da página no bloco e no Personalizar: as subpáginas levam o nome da página-mãe junto. */
export const blockLabel = (p: PageDef) => (p.parent ? `${pageByKey(p.parent)?.label ?? ''} › ${p.label}` : p.label)
