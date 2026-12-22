import { Link } from '@tanstack/react-router'
import { addDaysISO, todayISO, weekdayOfISO } from '@/lib/format'
import { answered } from '@/domain/journal'
import { cn } from '@/lib/cn'
import { SubpageHub } from '../common/SubpageHub'
import { useJournal } from './data'
import { JOURNAL_ROUTINE_TITLE, useJournalRoutine, type JournalRoutine } from './routine'
import { DayLink, dayMonthLong, JournalFrame, longDay, ProgressRing, WEEKDAYS, WEEKDAYS_SHORT } from './ui'

/** Diário (o do dia a dia) › início: as partes, o dia de hoje, a semana e a Rotina. */
export function JournalHome() {
  const j = useJournal()
  const today = todayISO()
  const rec = j.days.get(today)
  const prog = j.statusOf(today)
  const pages = j.pages.get(today) ?? []
  const emos = j.emotions.get(today) ?? []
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
  const last = [...j.written].reverse().filter((d) => d !== today).slice(0, 5)
  const firstLine = rec ? (answered(rec)[0]?.[1].a ?? rec.freeText ?? '') : ''
  return (
    <JournalFrame pageKey="diario-pessoal">
      <SubpageHub parent="diario-pessoal" label="Partes do Diário" info={info} />
      <div className="jn-today">
        <section className="card jn-today-card" aria-label="Hoje">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <span className="jn-kicker">{WEEKDAYS[weekdayOfISO(today)]}</span>
              <p className="jn-bigdate">{dayMonthLong(today)}</p>
              {rec?.title ? <p className="jn-today-title">“{rec.title}”</p> : firstLine ? <p className="jn-today-line">{firstLine.slice(0, 160)}</p> : <p className="m-0 text-sm text-muted">A página de hoje ainda está em branco. Ela só passa a existir quando você escrever.</p>}
            </div>
            <ProgressRing pct={prog.pct} label={`${prog.n} de ${prog.total} perguntas respondidas hoje`} />
          </div>
          <div className="flex flex-wrap gap-2">
            <DayLink day={today} className="btn btn-primary">
              {prog.status === 'vazio' ? 'Começar a escrever' : 'Continuar escrevendo'}
            </DayLink>
            <DayLink day={today} aba="emocional" className="btn btn-ghost">
              + Registro emocional{emos.length ? ` (${emos.length})` : ''}
            </DayLink>
            <DayLink day={today} aba="paginas" className="btn btn-ghost">
              + Página extra{pages.length ? ` (${pages.length})` : ''}
            </DayLink>
          </div>
          <div className="jn-week" aria-label="Os últimos 7 dias">
            {week.map((d) => {
              const s = j.statusOf(d).status
              return (
                <DayLink key={d} day={d} className={cn('jn-week-day', s === 'completo' && 'is-full', s === 'parcial' && 'is-part', d === today && 'is-today')}>
                  <small>{WEEKDAYS_SHORT[weekdayOfISO(d)]}</small>
                  {Number(d.slice(8))}
                  <span className="sr-only">{s === 'vazio' ? 'sem registro' : s}</span>
                </DayLink>
              )
            })}
          </div>
        </section>
        <div className="flex min-w-0 flex-col gap-5">
          <section className="card jn-side" aria-label="Dias recentes">
            <h2 className="jn-h2">Dias recentes</h2>
            {last.length ? (
              <ul className="jn-recent">
                {last.map((d) => (
                  <li key={d}>
                    <DayLink day={d}>
                      <b>{j.days.get(d)?.title || longDay(d)}</b>
                      <small>
                        {j.days.get(d)?.title ? `${longDay(d)} · ` : ''}
                        {j.statusOf(d).status === 'vazio' ? 'só emocional ou páginas' : j.statusOf(d).status}
                        {j.pages.get(d)?.length ? ` · ${plural(j.pages.get(d)!.length, 'página extra', 'páginas extras')}` : ''}
                      </small>
                    </DayLink>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-sm text-muted">Os dias que você escrever aparecem aqui.</p>
            )}
            <Link to={'/palavras/meu-diario/arquivo' as never} className="text-sm text-brand">
              Ver o Arquivo ›
            </Link>
          </section>
          <RoutineCard />
        </div>
      </div>
    </JournalFrame>
  )
}

/** Os Diários na Rotina: ligar, desligar e escolher o horário (sem horário até ela escolher). */
function RoutineCard() {
  const r = useJournalRoutine()
  const row = (k: JournalRoutine) => {
    const b = r.blockOf(k)
    return (
      <div key={k} className="jn-rt">
        <label className="jn-switch">
          <input type="checkbox" role="switch" checked={!!b} onChange={(e) => r.setOn(k, e.target.checked)} aria-label={`${JOURNAL_ROUTINE_TITLE[k]} na Rotina, todo dia`} />
          <span aria-hidden />
        </label>
        <span className="min-w-0">
          <b>{JOURNAL_ROUTINE_TITLE[k]}</b>
          <small>{b ? `todo dia${b.startTime ? ` · ${b.startTime}` : ' · sem horário'}` : 'fora da Rotina'}</small>
        </span>
        {b && (
          <label className="jn-time">
            <span className="sr-only">Horário de {JOURNAL_ROUTINE_TITLE[k]}</span>
            <input type="time" className="input input-sm" value={b.startTime ?? ''} onChange={(e) => r.setTime(k, e.target.value || null)} />
          </label>
        )}
      </div>
    )
  }
  return (
    <section className="card jn-side" aria-label="Na Rotina">
      <h2 className="jn-h2">Na Rotina</h2>
      <p className="m-0 text-sm text-muted">Viram atividades de todo dia na Rotina, com check e histórico. O “Abrir” de lá traz você direto para o Diário.</p>
      {row('diario')}
      {row('terapeutico')}
    </section>
  )
}
