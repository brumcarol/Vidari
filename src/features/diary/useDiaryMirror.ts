import { useCollection } from '@/data/hooks'
import { reflectionOf } from './content/reflections'
import { REVIEW_TYPES } from './content/tools'
import type { TherapyEntry } from '@/domain/entities'
import { mirrors, twinOfJournal, twinOfTherapy } from '@/domain/diary-mirror'
import { localDayOf } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { useDayWriter, useJournal } from '../journal/data'
import { useEntrySaver } from './data'

const EMPTY: never[] = []
type Answers = Record<string, { q: string; a: string }>
const QS: readonly string[] = REVIEW_TYPES.find((r) => r.key === 'diaria')!.questions
export const dailyReviewOf = (entries: TherapyEntry[], day: string) => entries.find((e) => e.kind === 'revisao' && !e.deletedAt && e.data?.type === 'diaria' && (e.day ?? localDayOf(e.at)) === day)

/** Leva a resposta de um diário para a mesma pergunta do outro. `before` é o que estava escrito antes desta gravação. */
export function useDiaryMirror() {
  const entries = useCollection('therapy_entries').data ?? EMPTY
  const saver = useEntrySaver()
  const journal = useJournal()
  const writer = useDayWriter()
  return {
    fromJournal: (day: string, q: string, a: string, before: string | undefined) => {
      const twin = twinOfJournal(q)
      if (!twin) return
      if (twin.where === 'revisao') {
        const rev = dailyReviewOf(entries, day), key = `r${QS.indexOf(twin.therapy)}`
        const answers = (rev?.data?.answers ?? {}) as Answers
        if (!mirrors(answers[key]?.a, before)) return
        const data = { type: 'diaria', ...rev?.data, answers: { ...answers, [key]: { q: twin.therapy, a } } }
        if (rev) saver.update(rev.id, { data })
        else if (a.trim()) saver.create('revisao', { title: `${day.slice(8, 10)}/${day.slice(5, 7)}`, day, at: day === localDayOf(nowISO()) ? nowISO() : `${day}T15:00:00.000Z`, data })
        return
      }
      const ref = entries.find((e) => e.kind === 'reflexao' && !e.deletedAt && e.day === day), sug = reflectionOf(day, 0)
      if (ref ? ref.data?.q !== twin.therapy || !mirrors(ref.body, before) : sug.q !== twin.therapy) return
      if (ref) saver.update(ref.id, { body: a })
      else if (a.trim()) saver.create('reflexao', { day, at: nowISO(), title: sug.theme.label, body: a, data: { q: sug.q, theme: sug.theme.key } })
    },
    fromTherapy: (day: string, q: string, a: string, before: string | undefined) => {
      const twin = twinOfTherapy(q)
      const cat = twin && journal.cats.find((c) => c.qs.some((x) => x.text === twin.journal)), to = cat?.qs.find((x) => x.text === twin!.journal)
      const rec = journal.days.get(day)
      if (!cat || !to || !mirrors(rec?.answers[to.id]?.a, before)) return
      writer.answer(day, rec, to.id, { q: to.text, c: cat.id, a })
    },
  }
}
