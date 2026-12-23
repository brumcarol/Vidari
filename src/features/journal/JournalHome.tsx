import { type CSSProperties } from 'react'
import { Check } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { addDaysISO, todayISO, weekdayOfISO } from '@/lib/format'
import { answered } from '@/domain/journal'
import { cn } from '@/lib/cn'
import { SubpageHub } from '../common/SubpageHub'
import { useJournal } from './data'
import { useJournalRoutine, type JournalRoutine } from './routine'
import { StatStrip } from '../common/StatStrip'
import { DayLink, dayMonthLong, dayMood, JournalFrame, WEEKDAYS_SHORT } from './ui'

/** Diário (o do dia a dia) › início: as partes, o dia de hoje, a semana e a Rotina. */
export function JournalHome() {
  const j = useJournal()
  const today = todayISO()
  const prog = j.statusOf(today)
  const month = today.slice(0, 7)
  const inMonth = j.written.filter((d) => d.startsWith(month))
  const plural = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`
  const info = {
    'diario-pessoal-dia': prog.status === 'vazio' ? 'nada escrito hoje' : `${prog.n} de ${prog.total} respondidas`,
    'diario-pessoal-arquivo': `${plural(inMonth.length, 'dia', 'dias')} neste mês`,
    'diario-pessoal-retrospectiva': 'o mês e o ano',
  }
  const week = Array.from({ length: 7 }, (_, i) => addDaysISO(today, i - 6))
  const streak = (() => {
    let n = 0
    for (let d = j.written.includes(today) ? today : addDaysISO(today, -1); j.written.includes(d); d = addDaysISO(d, -1)) n++
    return n
  })()
  const rec = j.days.get(today)
  const emos = j.emotions.get(today) ?? []
  const pages = j.pages.get(today) ?? []
  const todo: [string, string, boolean][] = [
    ['emocional', emos.length ? 'Emocional registrado' : 'Registrar como me senti', emos.length > 0],
    ['dia', prog.n ? `${prog.n} de ${prog.total} perguntas respondidas` : `${prog.total} perguntas para escolher`, prog.n > 0],
    ['dia', rec?.freeText?.trim() ? 'Escrita livre feita' : 'Escrever livremente', !!rec?.freeText?.trim()],
    ['paginas', pages.length ? plural(pages.length, 'página extra', 'páginas extras') : 'Criar uma página extra', pages.length > 0],
  ]
  const last = [...j.written].filter((d) => d < today).sort().at(-1)
  const lastRec = last ? j.days.get(last) : undefined
  const lastText = lastRec ? [...answered(lastRec).map(([, v]) => v.a), lastRec.freeText ?? ''].find((t) => t.trim()) : ''
  return (
    <JournalFrame pageKey="diario-pessoal">
      <SubpageHub parent="diario-pessoal" label="Partes do Diário" info={info} />
      <section aria-label="Os últimos 7 dias" className="card jh-week">
        <div className="pm-tt">
          <h2>Esta semana</h2>
          <span>a cor é a emoção do dia</span>
        </div>
        <div className="jn-wk">
          {week.map((d) => {
            const mood = dayMood(j.emotions.get(d))
            const has = j.written.includes(d)
            return (
              <DayLink key={d} day={d} className={cn('jn-wk-day', mood && 'has-mood', !mood && has && 'is-written', d === today && 'is-today')}>
                <span className="contents" style={mood ? ({ '--c': mood.color } as CSSProperties) : undefined}>
                  <i aria-hidden />
                  <small>{d === today ? 'hoje' : WEEKDAYS_SHORT[weekdayOfISO(d)]}</small>
                  <b>{Number(d.slice(8))}</b>
                  <em aria-hidden>{mood ? mood.emotion.toLowerCase() : has ? 'escrito' : ''}</em>
                  <span className="sr-only">{mood ? mood.emotion : has ? 'dia escrito' : 'sem registro'}</span>
                </span>
              </DayLink>
            )
          })}
        </div>
      </section>
      <StatStrip
        label="Resumo do Diário"
        items={[
          { label: 'Respondidas hoje', value: `${prog.n} de ${prog.total}`, pct: prog.total ? Math.round((prog.n / prog.total) * 100) : 0 },
          { label: 'Dias seguidos', value: streak },
          { label: 'Dias neste mês', value: inMonth.length },
          { label: 'Páginas extras', value: [...j.pages.values()].reduce((n, l) => n + l.length, 0) },
        ]}
      />
      <div className="jh-two">
        <section className="card" aria-label="Hoje">
          <h2 className="house-h2">Hoje no caderno</h2>
          <ul className="jh-todo">
            {todo.map(([aba, label, done]) => (
              <li key={label} className={done ? 'is-done' : undefined}>
                <DayLink day={today} aba={aba}>
                  <i aria-hidden>{done && <Check />}</i>
                  {label}
                </DayLink>
              </li>
            ))}
          </ul>
          <DayLink day={today} className="btn btn-primary self-start">
            {prog.status === 'vazio' ? 'Começar a escrever' : 'Continuar escrevendo'}
          </DayLink>
        </section>
        <section className="card" aria-label="A última vez que escrevi">
          <h2 className="house-h2">A última vez que escrevi</h2>
          {last ? (
            <DayLink day={last} className="jh-last">
              <small>{dayMonthLong(last)}</small>
              {lastRec?.title && <b>{lastRec.title}</b>}
              <span>{lastText || 'Neste dia ficou só o registro emocional ou uma página extra.'}</span>
            </DayLink>
          ) : (
            <p className="m-0 text-sm text-muted">O que você escrever hoje aparece aqui amanhã.</p>
          )}
        </section>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <RoutineButtons />
        <Link to={'/palavras/meu-diario/arquivo' as never} className="text-sm font-semibold text-brand">
          Ver todos os dias ›
        </Link>
      </div>
    </JournalFrame>
  )
}

/** Na Rotina (22/12): só 2 botõezinhos que ligam e desligam (o horário fica para a Rotina). */
function RoutineButtons() {
  const r = useJournalRoutine()
  return (
    <div className="jn-rt" role="group" aria-label="Na Rotina, todo dia">
      <span>Na sua Rotina, todo dia:</span>
      {(['diario', 'terapeutico'] as JournalRoutine[]).map((k) => {
        const b = r.blockOf(k)
        const name = k === 'diario' ? 'Diário' : 'Diário terapêutico'
        return b ? (
          <label key={k}>
            <b>{name}</b>
            <input type="time" aria-label={`Horário do ${name} na Rotina`} title="Sem horário até você escolher" value={b.startTime?.slice(0, 5) ?? ''} onChange={(e) => r.setTime(k, e.target.value || null)} />
          </label>
        ) : (
          <button key={k} type="button" className="chip" onClick={() => r.setOn(k, true)}>
            + {name}
          </button>
        )
      })}
    </div>
  )
}
