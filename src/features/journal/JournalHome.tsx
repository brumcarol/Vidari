import { useState, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDaysISO, todayISO, weekdayOfISO } from '@/lib/format'
import { answered } from '@/domain/journal'
import { cn } from '@/lib/cn'
import { SubpageHub } from '../common/SubpageHub'
import { useJournal } from './data'
import { useJournalRoutine, type JournalRoutine } from './routine'
import { DayLink, dayMonthLong, dayMood, JournalFrame, WEEKDAYS, WEEKDAYS_SHORT } from './ui'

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
    'diario-pessoal-caderno': plural(j.written.length, 'dia escrito', 'dias escritos'),
    'diario-pessoal-arquivo': `${plural(inMonth.length, 'dia', 'dias')} neste mês`,
    'diario-pessoal-retrospectiva': 'o mês e o ano',
  }
  const week = Array.from({ length: 7 }, (_, i) => addDaysISO(today, i - 6))
  // o caderno aberto: os dias escritos na ordem, hoje sempre por último (à direita)
  const days = [...j.written.filter((d) => d < today).sort(), today]
  const [back, setBack] = useState(0)
  const right = Math.max(days.length === 1 ? 0 : 1, days.length - 1 - back * 2)
  const pair = [right > 0 ? days[right - 1] : undefined, days[right]]
  return (
    <JournalFrame pageKey="diario-pessoal">
      <SubpageHub parent="diario-pessoal" label="Partes do Diário" info={info} />
      <div className={cn('jn-spread is-home', back === 0 && 'has-today')} key={back}>
        {pair.map((d, i) =>
          d ? (
            <HomeLeaf key={d} j={j} day={d} />
          ) : (
            <section key={i} className="jn-leaf" aria-label="Ontem">
              <p className="jn-leaf-empty">Amanhã, o que você escrever hoje aparece deste lado.</p>
            </section>
          ),
        )}
      </div>
      {days.length > 2 && (
        <div className="jn-nbbar" role="group" aria-label="Folhear os dias">
          <button type="button" className="jn-turn" onClick={() => setBack(back + 1)} disabled={right <= 1} aria-label="Dias mais antigos">
            <ChevronLeft aria-hidden /> <span>mais antigos</span>
          </button>
          {back > 0 && (
            <button type="button" className="jn-turn" onClick={() => setBack(0)}>
              hoje
            </button>
          )}
          <button type="button" className="jn-turn" onClick={() => setBack(back - 1)} disabled={back === 0} aria-label="Dias mais novos">
            <span>mais novos</span> <ChevronRight aria-hidden />
          </button>
        </div>
      )}
      <section aria-label="Os últimos 7 dias" className="flex flex-col gap-3">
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
                  <span className="sr-only">{mood ? mood.emotion : has ? 'dia escrito' : 'sem registro'}</span>
                </span>
              </DayLink>
            )
          })}
        </div>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <RoutineButtons />
        <Link to={'/palavras/meu-diario/arquivo' as never} className="text-sm font-semibold text-brand">
          Ver todos os dias ›
        </Link>
      </div>
    </JournalFrame>
  )
}

/** Uma folha do caderno aberto: hoje (com o convite para escrever) ou um dia já escrito. */
function HomeLeaf({ j, day }: { j: ReturnType<typeof useJournal>; day: string }) {
  const today = todayISO()
  const rec = j.days.get(day)
  const text = rec ? [...answered(rec).map(([, v]) => v.a), rec.freeText ?? ''].filter((t) => t.trim()).join('\n\n') : ''
  const isToday = day === today
  const emos = j.emotions.get(day) ?? []
  const pages = j.pages.get(day) ?? []
  return (
    <section className={cn('jn-leaf', isToday && 'is-today')} aria-label={isToday ? 'Hoje' : dayMonthLong(day)}>
      <span className="jn-leaf-day">
        {isToday ? 'hoje, ' : day === addDaysISO(today, -1) ? 'ontem, ' : ''}
        {WEEKDAYS[weekdayOfISO(day)]}
      </span>
      <p className="jn-bigdate">{dayMonthLong(day)}</p>
      {!isToday && rec?.title && <h2 className="jn-leaf-title">{rec.title}</h2>}
      <DayLink day={day} className="jn-lines">
        {isToday && rec?.title && <b>{rec.title}</b>}
        {text || (isToday ? !rec?.title && 'A página de hoje ainda está em branco. Como foi o seu dia?' : 'Neste dia ficou só o registro emocional ou uma página extra.')}
      </DayLink>
      <div className="jn-leaf-acts">
        {isToday ? (
          <>
            <DayLink day={day} className="btn btn-primary">
              {j.statusOf(day).status === 'vazio' ? 'Começar a escrever' : 'Continuar escrevendo'}
            </DayLink>
            <DayLink day={day} aba="emocional">
              + Registro emocional{emos.length ? ` (${emos.length})` : ''}
            </DayLink>
            <DayLink day={day} aba="paginas">
              + Página extra{pages.length ? ` (${pages.length})` : ''}
            </DayLink>
          </>
        ) : (
          <DayLink day={day}>ler o dia inteiro ›</DayLink>
        )}
      </div>
    </section>
  )
}

/** Na Rotina (22/12): só 2 botõezinhos que ligam e desligam (o horário fica para a Rotina). */
function RoutineButtons() {
  const r = useJournalRoutine()
  return (
    <div className="jn-rt-btns" role="group" aria-label="Na Rotina, todo dia">
      {(['diario', 'terapeutico'] as JournalRoutine[]).map((k) => {
        const on = !!r.blockOf(k)
        return (
          <button key={k} type="button" className="chip count-chip" aria-pressed={on} onClick={() => r.setOn(k, !on)} title={on ? 'Está na Rotina, todo dia. Toque para tirar.' : 'Pôr na Rotina, todo dia'}>
            {on ? '✓' : '+'} {k === 'diario' ? 'Diário' : 'Diário terapêutico'} na Rotina
          </button>
        )
      })}
    </div>
  )
}
