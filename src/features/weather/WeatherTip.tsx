import { foodPath } from '@/domain/food'
import { useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useCollection } from '@/data/hooks'
import { calendarItemsOn } from '@/domain/calendar'
import { useCalendarData } from '@/domain/calendar-hooks'
import { sessionsOnWeekday } from '@/domain/health'
import { useHabitsForDay } from '@/domain/hooks'
import { climateKeyOf, COLD, HOT, isDry, isOutdoor, isWater, rainBetween, SKY_LABELS, skyKind, STRONG_UV } from '@/domain/weather'
import { fold } from '@/lib/search'
import { addDaysISO, hourInBrasilia, relativeDay, dateShort, todayISO, weekdayOfISO } from '@/lib/format'
import { DayDialog } from '../day/DayDialog'
import { useFood } from '../food/useFood'
import { useOpenItem } from '../item/useOpenItem'
import { useWardrobe } from '../wardrobe/useWardrobe'
import { SkyIcon } from './WeatherParts'
import { useWeather } from './useWeather'

/**
 * O clima dentro das páginas (22/12): uma linha que avisa ou sugere, só quando tem o que dizer.
 * Nada é marcado, mudado ou criado sozinho.
 */
export default function WeatherTip({ pageKey }: { pageKey: string }) {
  const { weather } = useWeather()
  if (!weather) return null
  if (pageKey === 'calendario' || pageKey === 'rotina' || pageKey === 'montar-rotina') return <AgendaTip />
  if (pageKey === 'habitos') return <HabitTip />
  if (pageKey === 'casa' || pageKey === 'casa-rotina') return <HouseTip />
  if (pageKey === 'saude-treinos') return <TrainTip />
  if (pageKey === 'beleza' || pageKey === 'beleza-rotina') return <SunTip />
  if (pageKey === 'guarda-roupa') return <WearTip />
  if (pageKey === 'alimentacao') return <FoodTip />
  if (pageKey === 'explorar') return <TripTip />
  return null
}

function Tip({ code, children }: { code: number; children: ReactNode }) {
  return (
    <div className="wx-tip" role="note" aria-label="Clima">
      <SkyIcon code={code} className="h-5 w-5" />
      <span className="wx-tip-t">{children}</span>
    </div>
  )
}
const when = (iso: string) => relativeDay(iso) ?? dateShort(iso)

function AgendaTip() {
  const { day } = useWeather()
  const { data } = useCalendarData()
  const [open, setOpen] = useState<string | null>(null)
  const today = todayISO()
  const now = `${String(hourInBrasilia()).padStart(2, '0')}:00`
  const hits = [0, 1, 2].flatMap((n) => {
    const iso = addDaysISO(today, n)
    const w = day(iso)
    return calendarItemsOn(data, iso, null)
      .filter((i) => !i.done && isOutdoor(i.title))
      .flatMap((i) => {
        const from = i.start ?? (n === 0 && now > '07:00' ? now : '07:00')
        const at = rainBetween(w, from, i.end ?? (i.start ? `${String(Math.min(23, Number(i.start.slice(0, 2)) + 1)).padStart(2, '0')}:59` : '22:00'))
        return at ? [{ iso, title: i.title, at }] : []
      })
  })
  const h = hits[0]
  if (!h) return <DayDialog date={open} onOpenChange={(o) => !o && setOpen(null)} />
  return (
    <>
      <Tip code={61}>
        <b>{h.title}</b> é ao ar livre e {when(h.iso).toLowerCase()} tem chuva às {h.at}. Quer mudar o horário?{' '}
        <button type="button" className="link-btn" onClick={() => setOpen(h.iso)}>
          Ver o dia
        </button>
        {hits.length > 1 && <small> · e mais {hits.length - 1}</small>}
      </Tip>
      <DayDialog date={open} onOpenChange={(o) => !o && setOpen(null)} />
    </>
  )
}

function HabitTip() {
  const today = todayISO()
  const w = useWeather().day(today)
  const { items } = useHabitsForDay(today)
  if (!w) return null
  const left = items.filter((x) => !x.log?.done)
  const water = w.max >= HOT && left.find((x) => isWater(x.habit.name))
  const out = left.find((x) => isOutdoor(x.habit.name))
  const rain = out && rainBetween(w, `${String(Math.max(7, hourInBrasilia())).padStart(2, '0')}:00`)
  if (!water && !rain) return null
  return (
    <Tip code={rain ? 61 : 0}>
      {water && (
        <>
          Hoje chega a {w.max}°: capriche em <b>{water.habit.name}</b>.{' '}
        </>
      )}
      {rain && (
        <>
          Para <b>{out.habit.name}</b>: tem chuva às {rain}.
        </>
      )}
    </Tip>
  )
}

function HouseTip() {
  const { day } = useWeather()
  const today = todayISO()
  const a = day(today)
  const b = day(addDaysISO(today, 1))
  if (!a || !b) return null
  if (isDry(a) && isDry(b)) return <Tip code={0}>Hoje e amanhã sem chuva: bom para lavar roupa de cama.</Tip>
  const next = [1, 2, 3, 4, 5].map((n) => addDaysISO(today, n)).find((d) => day(d) && isDry(day(d)!) && day(addDaysISO(d, 1)) && isDry(day(addDaysISO(d, 1))!))
  return next && !isDry(a) ? (
    <Tip code={a.code}>
      Tem chance de chuva hoje. Para lavar roupa de cama, o melhor dia é <b>{when(next).toLowerCase()}</b>.
    </Tip>
  ) : null
}

function TrainTip() {
  const today = todayISO()
  const w = useWeather().day(today)
  const sessions = useCollection('fit_sessions').data ?? []
  const out = sessionsOnWeekday(sessions, weekdayOfISO(today)).find((s) => isOutdoor(`${s.name} ${s.modality ?? ''}`))
  const rain = out && rainBetween(w, out.time ?? `${String(Math.max(6, hourInBrasilia())).padStart(2, '0')}:00`, out.time ? `${String(Math.min(23, Number(out.time.slice(0, 2)) + 1)).padStart(2, '0')}:59` : '22:00')
  return rain ? (
    <Tip code={61}>
      <b>{out.name}</b> é na rua e tem chuva às {rain}.
    </Tip>
  ) : null
}

function SunTip() {
  const w = useWeather().day(todayISO())
  return w?.uv != null && w.uv >= STRONG_UV ? <Tip code={0}>Sol forte hoje (índice UV {Math.round(w.uv)}): lembre do protetor solar.</Tip> : null
}

function WearTip() {
  const w = useWeather().day(todayISO())
  const wd = useWardrobe()
  const open = useOpenItem()
  if (!w || wd.loading) return null
  const key = climateKeyOf(w)
  const looks = wd.looks.filter((l) => !l.archived && l.climates.includes(key)).slice(0, 3)
  const items = looks.length ? [] : wd.items.filter((i) => i.climates.includes(key) && !i.archived).slice(0, 4)
  if (!looks.length && !items.length) return null
  return (
    <Tip code={w.code}>
      Hoje faz de {w.min}° a {w.max}°, {SKY_LABELS[skyKind(w.code)]}. {looks.length ? 'Looks seus que combinam: ' : 'Peças suas que combinam: '}
      {(looks.length ? looks.map((l) => ({ id: l.id, name: l.name, tipo: 'look' as const })) : items.map((i) => ({ id: i.id, name: i.name, tipo: 'peca' as const }))).map((x, i) => (
        <span key={x.id}>
          {i > 0 && ', '}
          <button type="button" className="link-btn" onClick={() => open(x.tipo, x.id)}>
            {x.name}
          </button>
        </span>
      ))}
    </Tip>
  )
}

const WARM = /\b(sopa|caldo|canja|ensopado|cha|chocolate quente|risoto|feijoada|creme de|cafe|mingau)\b/
function FoodTip() {
  const w = useWeather().day(todayISO())
  const food = useFood()
  if (!w || food.loading) return null
  const hot = w.max >= HOT
  const cold = w.max <= COLD + 4
  if (!hot && !cold) return null
  // só o que já está na biblioteca dela
  const list = food.items.filter((i) => i.kind !== 'ingrediente' && (hot ? ['sucos', 'vitaminas'].includes(i.category ?? '') || /\b(salada|gelad[oa]|suco|smoothie)\b/.test(fold(i.name)) : i.category === 'cafes' || WARM.test(fold(i.name)))).slice(0, 3)
  if (!list.length) return null
  return (
    <Tip code={hot ? 0 : w.code}>
      {hot ? `Hoje chega a ${w.max}°. Que tal algo fresco das suas receitas? ` : `Hoje a máxima é ${w.max}°. Que tal algo quente das suas receitas? `}
      {list.map((x, i) => (
        <span key={x.id}>
          {i > 0 && ', '}
          <Link to={foodPath(x) as never} search={{ item: x.id } as never} className="link-btn">
            {x.name}
          </Link>
        </span>
      ))}
    </Tip>
  )
}

function TripTip() {
  const { day } = useWeather()
  const today = todayISO()
  const places = useCollection('places').data ?? []
  const events = useCollection('events').data ?? []
  const next = places
    .flatMap((p) => {
      const e = p.visitEventId ? events.find((x) => x.id === p.visitEventId) : undefined
      return e && e.date >= today && day(e.date) ? [{ p, e, w: day(e.date)! }] : []
    })
    .sort((a, b) => a.e.date.localeCompare(b.e.date))[0]
  if (!next) return null
  const rain = rainBetween(next.w, next.e.startTime ?? '07:00', next.e.endTime ?? '22:00')
  return (
    <Tip code={next.w.code}>
      <b>{next.p.name}</b>, {when(next.e.date).toLowerCase()}: {SKY_LABELS[skyKind(next.w.code)]}, de {next.w.min}° a {next.w.max}°{rain ? `, com chuva às ${rain}` : ''}.{' '}
      {rain && isOutdoor(`${next.p.name} ${next.p.kind ?? ''} ${next.p.tags.join(' ')}`) && (
        <Link to="/calendario" className="link-btn">
          Ver no Calendário
        </Link>
      )}
    </Tip>
  )
}
