import { Heart } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { Toggle } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useUpdate } from '@/data/hooks'
import { memoriesOf, memoryOfDay, MEMORY_PREFS, type Memory, type MemoryKind, type MemoryPrefs } from '@/domain/memories'
import { addDaysISO, dateShort, todayISO } from '@/lib/format'
import { usePoemActions } from '@/features/poems/data'
import { usePreference } from '@/features/prefs/usePreference'
import '@/features/central/central.css'

const ACT: Record<MemoryKind, string> = { caixa: 'Virar tarefa', frase: 'Usar num poema', fragmento: 'Usar num poema', pessoa: 'Abrir Pessoas', diario: 'Abrir o dia' }

/** Memórias que voltam (28/12): uma por dia, na página inicial. Guardar, usar ou soltar; o original nunca muda de lugar sozinho. */
export function Memorias() {
  const today = todayISO()
  const navigate = useNavigate()
  const { value, save, loading } = usePreference<MemoryPrefs>('memorias', MEMORY_PREFS)
  const tasks = useCollection('tasks').data
  const books = useCollection('books').data
  const fragments = useCollection('poem_fragments').data
  const people = useCollection('people').data
  const days = useCollection('journal_days').data
  const task = useUpdate('tasks')
  const poem = usePoemActions()
  if (loading) return null
  const m = value.done === today ? null : memoryOfDay(memoriesOf({ tasks, books, fragments, people, days }, value, today), today)
  const end = (patch: Partial<MemoryPrefs>, message: string) => {
    const before = { back: value.back, dropped: value.dropped, done: value.done }
    save({ ...patch, done: today })
    toast({ message, action: { label: 'Desfazer', onClick: () => save(before) } })
  }
  const keep = (x: Memory) => ({ ...Object.fromEntries(Object.entries(value.back).filter(([, d]) => d > today)), [x.key]: addDaysISO(today, 120) })
  const use = (x: Memory) => {
    if (x.kind === 'caixa') {
      const t = tasks?.find((y) => y.id === x.id)
      task.mutate({ id: x.id, patch: { area: 'pendencias' } })
      save({ done: today })
      return toast({ message: 'Virou tarefa, em Pendências.', action: { label: 'Desfazer', onClick: () => (t && task.mutate({ id: t.id, patch: { area: 'inbox' } }), save({ done: value.done })) } })
    }
    if (x.kind === 'pessoa') return void navigate({ to: '/palavras/meu-diario/pessoas', search: { id: x.id } } as never)
    if (x.kind === 'diario') return void navigate({ to: '/palavras/meu-diario/dia', search: { d: x.id } } as never)
    save({ done: today, back: keep(x) })
    poem.open(poem.create({ body: x.kind === 'frase' ? `“${x.text}”\n${x.from}\n\n` : `${x.text}\n` }), true)
  }
  return (
    <section className="ce ce-mem" aria-label="Memórias que voltam">
      <blockquote>{m ? m.text : value.done === today ? 'Por hoje é só. Amanhã volta outra.' : 'O que você guardar hoje volta aqui um dia.'}</blockquote>
      <div>
        <h3>{m ? 'Você guardou isto' : 'Memórias que voltam'}</h3>
        <p className="ce-sm">{m ? [m.from, m.day ? dateShort(m.day, today) : null].filter(Boolean).join(', ') : 'Uma por dia: frases dos livros, fragmentos, o que te contaram e as anotações da Caixa de entrada com mais de duas semanas.'}</p>
        {m && (
          <div>
            <button type="button" className="ce-b is-p" onClick={() => end({ back: keep(m) }, 'Guardada. Volta daqui a uns meses.')}>
              <Heart aria-hidden /> Guardar
            </button>
            <button type="button" className="ce-b" onClick={() => use(m)}>
              {ACT[m.kind]}
            </button>
            <button type="button" className="ce-b" onClick={() => end({ dropped: [...value.dropped, m.key].slice(-2000) }, 'Não volta mais. O original continua no lugar dele.')}>
              Soltar
            </button>
          </div>
        )}
        <Toggle checked={value.diary} onChange={(diary) => save({ diary })} label="Deixar frases do Diário voltarem" />
      </div>
    </section>
  )
}
