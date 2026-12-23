import { useMemo, useState } from 'react'
import { Plus, X } from 'lucide-react'
import type { StudyGroup, StudyTopic } from '@/domain/entities'
import { AREA_LABELS } from '@/domain/studies'
import { groupPlanId } from '@/domain/study-plan'
import { matchesQuery } from '@/lib/search'
import { SearchBox } from '../common/SearchBox'

/** “Escolher dos Estudos”, no Montar a rotina: põe em “Para encaixar” um tópico, idioma, país ou categoria. Sem busca, sugere os idiomas e as categorias dela. */
export function StudyAdder({ topics, groups, has, onAdd }: { topics: StudyTopic[]; groups: StudyGroup[]; has: string[]; onAdd: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const found = useMemo(() => {
    if (!open) return []
    const main = groups.filter((g) => !g.deletedAt && !g.parentId)
    const gs = main.filter((g) => (q.trim() ? matchesQuery(`${g.name} ${AREA_LABELS[g.area]}`, q) : g.area === 'idiomas' || g.area === 'pessoais')).map((g) => ({ id: groupPlanId(g.id), title: g.name, sub: AREA_LABELS[g.area] }))
    const ts = q.trim() ? topics.filter((t) => !t.deletedAt && matchesQuery(t.title, q)).map((t) => ({ id: t.id, title: t.title, sub: groups.find((g) => g.id === t.groupId)?.name ?? AREA_LABELS[t.area] })) : []
    return [...gs, ...ts].filter((x) => !has.includes(x.id)).slice(0, 12)
  }, [open, q, topics, groups, has])
  if (!open)
    return (
      <button type="button" className="text-add self-start" onClick={() => setOpen(true)}>
        <Plus aria-hidden /> Escolher dos Estudos
      </button>
    )
  return (
    <div className="rw-study" role="group" aria-label="Escolher dos Estudos">
      <div className="flex items-center gap-2">
        <SearchBox label="Buscar nos Estudos" placeholder="Tópico, idioma, país ou categoria" value={q} onChange={setQ} className="flex-1" />
        <button type="button" className="icon-btn" aria-label="Fechar a busca dos Estudos" onClick={() => (setOpen(false), setQ(''))}>
          <X className="h-4 w-4" />
        </button>
      </div>
      {found.length > 0 ? (
        <ul className="rw-study-list">
          {found.map((x) => (
            <li key={x.id} className="min-w-0">
              <button type="button" onClick={() => onAdd(x.id)}>
                {x.title} <small>{x.sub}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">{q.trim() ? 'Nada com esse nome nos Estudos.' : 'Escreva o que quer estudar.'}</p>
      )}
    </div>
  )
}
