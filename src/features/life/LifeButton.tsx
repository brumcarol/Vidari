import { Milestone } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useRemove } from '@/data/hooks'
import type { Ref } from '@/domain/links'
import { localDayOf, todayISO } from '@/lib/format'

/** O que não vira marco: as coisas de todo dia, o Diário terapêutico e a própria linha. */
export const NOT_IN_LIFE = new Set(['conexao', 'diario', 'marco', 'documento', 'pessoa', 'gasto', 'tarefa', 'atividade', 'beleza', 'genero', 'habito'])
const DATE_KEYS = ['finishedOn', 'finishedAt', 'watchedOn', 'visitedOn', 'startsOn', 'date', 'startDate', 'at', 'day', 'completedAt']
const COLLECTION: Record<string, string> = { titulo: 'titles', livro: 'books', lugar: 'places', compromisso: 'events', viagem: 'trips', poema: 'poems', meta: 'goals', projeto: 'projects', consulta: 'health_items', espirito_registro: 'spirit_records', album: 'music_albums' }

/** “Pôr na linha da vida”: guarda só a ligação. O nome e a capa continuam vindo do registro. */
export function LifeButton({ me, name }: { me: Ref; name: string }) {
  const marks = useCollection('life_marks').data
  const recs = useCollection((COLLECTION[me.type] ?? 'life_marks') as 'titles').data as unknown as Record<string, unknown>[] | undefined
  const insert = useInsert('life_marks')
  const remove = useRemove('life_marks')
  const mark = marks?.find((m) => m.refType === me.type && m.refId === me.id)
  if (mark)
    return (
      <Button size="sm" variant="secondary" onClick={() => remove.mutate(mark, 'Tirado da linha da vida')}>
        <Milestone aria-hidden /> Está na linha da vida
      </Button>
    )
  const add = () => {
    const rec = recs?.find((r) => r.id === me.id)
    const raw = DATE_KEYS.map((k) => rec?.[k]).find((v): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v))
    const date = raw ? localDayOf(raw) : todayISO()
    insert.mutate({ year: Number(date.slice(0, 4)), date, title: name.slice(0, 300), body: null, photos: [], color: null, refType: me.type, refId: me.id, position: Date.now() })
    toast({ message: `${name} entrou na linha da vida, em ${date.slice(0, 4)}.` })
  }
  return (
    <Button size="sm" variant="secondary" onClick={add}>
      <Milestone aria-hidden /> Pôr na linha da vida
    </Button>
  )
}
