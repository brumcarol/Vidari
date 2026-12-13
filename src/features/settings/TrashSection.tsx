import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { RotateCcw, Trash2 } from 'lucide-react'
import { getAdapter } from '@/data'
import { useRestore } from '@/data/hooks'
import { Button, Card, Dialog, EmptyState } from '@/design-system/components'
import { addDaysISO, dateShort, formatTime, toISODateInTZ } from '@/lib/format'
import { TRASH_DAYS } from '@/data/trash'
import { SearchBox } from '../common/SearchBox'
import { filterTrash, NAME_SOURCES, purgeNote, toTrashItems, TRASHABLE, type TrashItem } from './trash'

const KEY = ['trash']

async function loadTrash() {
  const a = getAdapter()
  const [rows, sources] = await Promise.all([
    Promise.all(TRASHABLE.map(async (kind) => ({ kind, records: (await a.listDeleted(kind.c)) as unknown as TrashItem['record'][] }))),
    Promise.all(NAME_SOURCES.map(async (s) => ({ s, rows: [...((await a.list(s.c)) as unknown as Record<string, unknown>[]), ...((await a.listDeleted(s.c)) as unknown as Record<string, unknown>[])] }))),
  ])
  const names = new Map<string, string>()
  for (const { s, rows: list } of sources) for (const r of list) names.set(String(r.id), String(r[s.key] ?? ''))
  return toTrashItems(rows, names)
}

/** Lixeira geral (Sistema › Lixeira): tudo o que foi excluído, de todas as páginas. */
export function TrashSection() {
  const qc = useQueryClient()
  const { data = [], isLoading } = useQuery({ queryKey: KEY, queryFn: loadTrash })
  const [q, setQ] = useState('')
  const [module, setModule] = useState('')
  const [type, setType] = useState('')
  const [confirm, setConfirm] = useState<TrashItem | 'tudo' | null>(null)
  const [busy, setBusy] = useState(false)
  const shown = filterTrash(data, q, module, type)
  const modules = useMemo(() => [...new Set(data.map((d) => d.module))].sort((a, b) => a.localeCompare(b)), [data])
  const types = useMemo(() => [...new Set(data.filter((d) => !module || d.module === module).map((d) => d.type))].sort((a, b) => a.localeCompare(b)), [data, module])
  const drop = (ids: Set<string>) => qc.setQueryData<TrashItem[]>(KEY, (old) => (old ?? []).filter((it) => !ids.has(it.record.id)))

  const purge = async () => {
    if (!confirm) return
    setBusy(true)
    const list = confirm === 'tudo' ? data : [confirm]
    try {
      for (const it of list) await getAdapter().purge(it.c, it.record.id)
      drop(new Set(list.map((it) => it.record.id)))
    } finally {
      setBusy(false)
      setConfirm(null)
      void qc.invalidateQueries({ queryKey: KEY })
    }
  }

  return (
    <Card title="Lixeira geral" className="max-w-4xl">
      <p className="mt-0 text-sm text-muted">Tudo o que você exclui, de todas as páginas, fica aqui por {TRASH_DAYS} dias e depois é apagado de vez. Restaurar põe de volta no lugar de onde veio.</p>
      {isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : !data.length ? (
        <EmptyState title="A Lixeira está vazia" />
      ) : (
        <>
          <div className="trash-tools">
            <SearchBox value={q} onChange={setQ} label="Buscar na Lixeira" />
            <label className="trash-filter">
              <span>Página</span>
              <select className="select-sm" value={module} onChange={(e) => (setModule(e.target.value), setType(''))} aria-label="Filtrar por página">
                <option value="">Todas</option>
                {modules.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <label className="trash-filter">
              <span>Tipo</span>
              <select className="select-sm" value={type} onChange={(e) => setType(e.target.value)} aria-label="Filtrar por tipo">
                <option value="">Todos</option>
                {types.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <Button size="sm" variant="danger" className="trash-empty" onClick={() => setConfirm('tudo')}>
              <Trash2 /> Esvaziar a lixeira
            </Button>
          </div>
          <p className="m-0 text-xs text-muted" aria-live="polite">
            {shown.length === data.length ? `${data.length} ${data.length === 1 ? 'item' : 'itens'}` : `${shown.length} de ${data.length} itens`}
          </p>
          {!shown.length ? (
            <EmptyState title="Nada com esse filtro" />
          ) : (
            <ul className="trash-list" aria-label="Itens na Lixeira">
              {shown.map((it) => {
                const when = new Date(it.deletedAt)
                const day = toISODateInTZ(when)
                return (
                  <li key={`${it.c}:${it.record.id}`} className="trash-row">
                    <div className="trash-main">
                      <span className="trash-name">{it.name}</span>
                      <span className="trash-meta">
                        <span className="trash-chip">{it.type}</span>
                        <span>{it.module}</span>
                        <span>
                          excluído em {dateShort(day)} às {formatTime(when)} · some em {dateShort(addDaysISO(day, TRASH_DAYS))}
                        </span>
                      </span>
                    </div>
                    <div className="trash-actions">
                      <RestoreButton item={it} onDone={() => drop(new Set([it.record.id]))} />
                      <Button size="sm" variant="ghost" onClick={() => setConfirm(it)} aria-label={`Excluir para sempre: ${it.name}`} title="Excluir para sempre">
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
      <Dialog
        open={!!confirm}
        onOpenChange={(o) => !o && !busy && setConfirm(null)}
        title={confirm === 'tudo' ? 'Esvaziar a lixeira?' : 'Excluir para sempre?'}
        description={
          confirm === 'tudo'
            ? `${data.length === 1 ? 'O item' : `Os ${data.length} itens`} da Lixeira (de todas as páginas, mesmo o que não aparece no filtro) ${data.length === 1 ? 'será apagado' : 'serão apagados'} para sempre. Esta ação não pode ser desfeita.`
            : confirm
              ? `“${confirm.name}” será apagado para sempre. ${purgeNote(confirm.c)} Esta ação não pode ser desfeita.`.replace('  ', ' ')
              : ''
        }
      >
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => setConfirm(null)}>
            Cancelar
          </Button>
          <Button variant="danger-solid" disabled={busy} onClick={() => void purge()}>
            {confirm === 'tudo' ? 'Esvaziar' : 'Excluir para sempre'}
          </Button>
        </div>
      </Dialog>
    </Card>
  )
}

function RestoreButton({ item, onDone }: { item: TrashItem; onDone: () => void }) {
  const restore = useRestore(item.c)
  return (
    <Button
      size="sm"
      variant="secondary"
      onClick={() => {
        restore.mutate(item.record as never)
        onDone()
      }}
      aria-label={`Restaurar: ${item.name}`}
    >
      <RotateCcw /> Restaurar
    </Button>
  )
}
