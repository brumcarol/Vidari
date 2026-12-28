import { useMemo } from 'react'
import { useCollection } from '@/data/hooks'
import { goodDays } from '@/domain/good-days'
import { addDaysISO, todayISO } from '@/lib/format'
import { useDayMarks } from '../calendar/useDayMarks'
import { strongestByDay } from './emotion'

const EMPTY: never[] = []
/** O que combina com seus dias bons (28/12): as emoções cruzadas com tudo o que o app sabe de cada dia, nos últimos 180 dias. */
export function GoodDays() {
  const entries = useCollection('therapy_entries').data ?? EMPTY
  const habits = useCollection('habits').data ?? EMPTY
  const logs = useCollection('habit_logs').data ?? EMPTY
  const marks = useDayMarks()
  const to = todayISO()
  const rows = useMemo(() => goodDays(strongestByDay(entries.filter((e) => !e.deletedAt)), marks, habits, logs, addDaysISO(to, -179), to).slice(0, 8), [entries, habits, logs, marks, to])
  return (
    <section className="card dt-form" aria-labelledby="dt-good">
      <h2 id="dt-good" className="dt-h2">
        O que combina com seus dias bons
      </h2>
      <p className="m-0 text-sm text-muted">Nos últimos 180 dias, em quantos dias a emoção mais forte foi boa (alegria, calma, tranquilidade, entusiasmo, gratidão, esperança ou alívio). É só uma contagem do que você registrou: não quer dizer que uma coisa causa a outra.</p>
      {rows.length ? (
        <ul className="good-l">
          {rows.map((r) => (
            <li key={r.key}>
              <b>{r.label}</b>
              <span className="good-b">
                <i style={{ width: `${r.withGood}%` }} />
              </span>
              <small>
                {r.withGood}% dos {r.withDays} dias com; {r.withoutGood}% dos {r.withoutDays} dias sem
              </small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">Aparece quando houver pelo menos 5 dias com registro emocional em que a coisa aconteceu e 5 em que não aconteceu.</p>
      )}
    </section>
  )
}
