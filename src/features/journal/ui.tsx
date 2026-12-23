import { type CSSProperties, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import type { TherapyEntry } from '@/domain/entities'
import { MONTHS_LONG } from '@/domain/journal'
import { addDaysISO, todayISO, weekdayOfISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { emotionColor, strongestByDay } from '../diary/emotion'
import { dataList } from '../diary/data'
import { isISODay } from './search'

export const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
export const WEEKDAYS_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

/** "22 de dezembro" */
export const dayMonthLong = (iso: string) => `${Number(iso.slice(8, 10))} de ${MONTHS_LONG[Number(iso.slice(5, 7)) - 1]}`
/** "terça-feira, 22 de dezembro de 2026" */
export const longDay = (iso: string) => `${WEEKDAYS[weekdayOfISO(iso)]}, ${dayMonthLong(iso)} de ${iso.slice(0, 4)}`
export { isISODay }

/** Moldura das páginas do Diário: o cabeçalho do menu e a área do conteúdo. */
export function JournalFrame({ pageKey, label, children }: { pageKey: string; label?: string; children: ReactNode }) {
  const page = pageByKey(pageKey)!
  return (
    <>
      <PageHeader page={label ? { ...page, label } : page} />
      <div className="jn mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">{children}</div>
    </>
  )
}

/** ‹ dia anterior · ir para a data · dia seguinte › (e “Hoje”). */
export function DayNav({ day, onGo, extra, arrows = true }: { day: string; onGo: (d: string) => void; extra?: ReactNode; /** false: as setas ficam na própria folha */ arrows?: boolean }) {
  const today = todayISO()
  return (
    <div className="jn-daynav" role="group" aria-label="Escolher o dia">
      {arrows && (
        <button type="button" className="jn-round" onClick={() => onGo(addDaysISO(day, -1))} aria-label="Dia anterior">
          <ChevronLeft aria-hidden />
        </button>
      )}
      <div className="jn-daynav-mid">
        <span className="jn-kicker">{day === today ? 'Hoje' : WEEKDAYS[weekdayOfISO(day)]}</span>
        <b className="jn-daynav-date">
          {dayMonthLong(day)} <span>de {day.slice(0, 4)}</span>
        </b>
      </div>
      {arrows && (
        <button type="button" className="jn-round" onClick={() => onGo(addDaysISO(day, 1))} aria-label="Dia seguinte">
          <ChevronRight aria-hidden />
        </button>
      )}
      <label className="jn-goto">
        <span className="sr-only">Ir para a data</span>
        <input type="date" className="input input-sm" value={day} onChange={(e) => isISODay(e.target.value) && onGo(e.target.value)} />
      </label>
      {day !== today && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onGo(today)}>
          Hoje
        </button>
      )}
      {extra}
    </div>
  )
}

/** As emoções de um registro, com a cor de cada uma (só para ver). */
export function EmotionChips({ entry, levels }: { entry: TherapyEntry; levels?: Record<string, number> }) {
  return (
    <span className="jn-emos">
      {dataList(entry, 'emotions').map((e, i) => (
        <span key={e} className={i === 0 ? 'jn-emo is-main' : 'jn-emo'} style={{ '--ec': emotionColor(e) } as CSSProperties}>
          {e}
          {levels?.[e] ? <small>{levels[e]}</small> : null}
        </span>
      ))}
    </span>
  )
}

/** Anel do quanto o dia foi preenchido. */
export function ProgressRing({ pct, label }: { pct: number; label: string }) {
  return (
    <span className="jn-ring" style={{ '--p': pct } as CSSProperties} role="img" aria-label={label}>
      <span>{pct}%</span>
    </span>
  )
}

/** Link para a página de um dia. */
export function DayLink({ day, children, className, aba, style }: { day: string; children: ReactNode; className?: string; aba?: string; style?: CSSProperties }) {
  return (
    <Link to={'/palavras/meu-diario/dia' as never} search={{ d: day, ...(aba ? { aba } : {}) } as never} className={className} style={style}>
      {children}
    </Link>
  )
}

/** A cor do dia: a da emoção mais forte registrada nele (sem registro emocional, nenhuma). */
export function dayMood(entries: TherapyEntry[] | undefined) {
  const e = entries?.length ? [...strongestByDay(entries).values()][0]?.emotion : undefined
  return e ? { emotion: e, color: emotionColor(e) } : null
}
