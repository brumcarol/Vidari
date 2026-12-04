import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { RotateCcw, Trash2 } from 'lucide-react'
import { getAdapter, type CollectionName } from '@/data'
import { useRestore } from '@/data/hooks'
import { Button, Card, Dialog, EmptyState } from '@/design-system/components'
import { addDaysISO, formatShortDate, toISODateInTZ } from '@/lib/format'
import { TRASH_DAYS } from '@/data/trash'

/** Coleções que aparecem na Lixeira, com o nome amigável e o campo de título. */
const TRASHABLE: { c: CollectionName; label: string; title: string; fallback?: string }[] = [
  { c: 'tasks', label: 'Tarefa', title: 'title' },
  { c: 'events', label: 'Compromisso', title: 'title' },
  { c: 'habits', label: 'Hábito', title: 'name' },
  { c: 'routine_blocks', label: 'Rotina', title: 'title' },
  { c: 'goals', label: 'Meta', title: 'title' },
  { c: 'projects', label: 'Projeto', title: 'title' },
  { c: 'views', label: 'Visualização', title: 'name' },
  { c: 'spiritual_connections', label: 'Conexão espiritual', title: 'title', fallback: 'type' },
  { c: 'spiritual_types', label: 'Tipo de conexão', title: 'name' },
  { c: 'palettes', label: 'Paleta', title: 'name' },
  { c: 'custom_ornaments', label: 'Ornamento', title: 'name' },
  { c: 'mini_routines', label: 'Mini rotina', title: 'title' },
  { c: 'titles', label: 'Filme ou série', title: 'title' },
  { c: 'franchises', label: 'Franquia', title: 'name' },
  { c: 'reviews', label: 'Avaliação', title: 'targetType' },
  { c: 'genres', label: 'Gênero', title: 'name' },
  { c: 'books', label: 'Livro', title: 'title' },
  { c: 'shelf_items', label: 'Enfeite da estante', title: 'kind' },
  { c: 'hobbies', label: 'Hobby', title: 'name' },
  { c: 'music_tracks', label: 'Música', title: 'title' },
  { c: 'music_albums', label: 'Álbum', title: 'title' },
  { c: 'music_links', label: 'Playlist', title: 'name' },
]

type Item = { c: CollectionName; label: string; title: string; record: Record<string, unknown> & { id: string; deletedAt: string } }

export function TrashSection() {
  const qc = useQueryClient()
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['trash'],
    queryFn: async () => {
      const all: Item[] = []
      for (const t of TRASHABLE) {
        const rows = (await getAdapter().listDeleted(t.c)) as unknown as Item['record'][]
        rows.forEach((r) => all.push({ c: t.c, label: t.label, title: String(r[t.title] ?? (t.fallback ? r[t.fallback] : '') ?? ''), record: r }))
      }
      return all.sort((a, b) => b.record.deletedAt.localeCompare(a.record.deletedAt))
    },
  })
  const [confirm, setConfirm] = useState<Item | null>(null)

  return (
    <Card title="Lixeira" className="max-w-3xl">
      <p className="mt-0 text-sm text-muted">Itens excluídos ficam aqui por {TRASH_DAYS} dias e depois são apagados definitivamente.</p>
      {isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : !data?.length ? (
        <EmptyState title="A Lixeira está vazia" />
      ) : (
        <ul className="m-0 list-none p-0">
          {data.map((it) => {
            const deletedDay = toISODateInTZ(new Date(it.record.deletedAt))
            const until = addDaysISO(deletedDay, TRASH_DAYS)
            return (
              <li key={it.record.id} className="flex flex-wrap items-center gap-2 border-t border-line py-2 text-sm first:border-0">
                <span className="w-24 shrink-0 text-xs text-muted">{it.label}</span>
                <span className="min-w-40 flex-1">{it.title}</span>
                <span className="text-xs text-muted">até {formatShortDate(new Date(until + 'T12:00:00'))}</span>
                <RestoreButton item={it} onDone={() => void refetch()} />
                <Button size="sm" variant="ghost" onClick={() => setConfirm(it)} aria-label={`Excluir definitivamente: ${it.title}`}>
                  <Trash2 />
                </Button>
              </li>
            )
          })}
        </ul>
      )}
      <Dialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Excluir definitivamente?"
        description={confirm ? `“${confirm.title}” será apagado para sempre. Esta ação não pode ser desfeita.` : ''}
      >
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirm(null)}>
            Cancelar
          </Button>
          <Button
            variant="danger-solid"
            onClick={async () => {
              if (!confirm) return
              await getAdapter().purge(confirm.c, confirm.record.id)
              setConfirm(null)
              await qc.invalidateQueries({ queryKey: ['trash'] })
            }}
          >
            Excluir para sempre
          </Button>
        </div>
      </Dialog>
    </Card>
  )
}

function RestoreButton({ item, onDone }: { item: Item; onDone: () => void }) {
  const restore = useRestore(item.c)
  return (
    <Button
      size="sm"
      variant="secondary"
      onClick={() => {
        restore.mutate(item.record as never)
        setTimeout(onDone, 600)
      }}
    >
      <RotateCcw /> Restaurar
    </Button>
  )
}
