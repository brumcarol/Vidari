import type { CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { houseCount, houseItemsOn, houseLate, roomLabel, weekRange } from '@/domain/house'
import { addDaysISO, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { pageByKey } from '@/config/navigation'
import { useHouse } from '@/features/house/useHouse'
import { roomColor } from '@/features/house/HouseItem'
import { dayLabel, WD_LETTER, XBar, XCard, XEmpty } from './shared'

const NO_ROOM = 'var(--v-no-pillar)'

/** Cada cômodo com quanto da semana já foi feito e o que atrasou. Tocar abre o Catálogo de cômodos. */
export function CasaPorComodo() {
  const today = todayISO()
  const house = useHouse()
  const { from, to } = weekRange(today)
  const late = houseLate(house.tasks, house.blocks, house.logs, today)
  const catalog = pageByKey('casa-catalogo')?.path ?? '/casa'
  const rooms = house.rooms.map((r) => {
    const c = houseCount(house.tasks, house.blocks, house.logs, from, to, r.id)
    return { r, ...c, late: late.filter((l) => l.task.roomId === r.id).length }
  })
  return (
    <XCard page="casa" title="Casa por cômodo" to={catalog}>
      {rooms.length === 0 ? (
        <XEmpty>Nenhum cômodo ainda. Crie os cômodos no Catálogo de cômodos.</XEmpty>
      ) : (
        <div className="xb-rooms">
          {rooms.map(({ r, total, done, late: n }) => (
            <Link key={r.id} to={catalog} className={cn('xb-room', n > 0 && 'is-late')} style={{ '--p': r.color ?? NO_ROOM } as CSSProperties}>
              <b>{roomLabel(r)}</b>
              <XBar pct={total ? (done / total) * 100 : 100} color={r.color} label={`${r.name}: ${done} de ${total} na semana`} />
              <small>{n > 0 ? `${n} ${n === 1 ? 'atrasada' : 'atrasadas'}` : total === 0 ? 'nada nesta semana' : done === total ? 'tudo em dia' : `${done} de ${total} na semana`}</small>
            </Link>
          ))}
        </div>
      )}
    </XCard>
  )
}

/** A semana da rotina da casa: o que cai em cada dia, na cor do cômodo (forte = feito, clarinho = ainda vai ser feito). */
export function SemanaCasa() {
  const today = todayISO()
  const house = useHouse()
  const { from } = weekRange(today)
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(from, i))
  const byDay = days.map((d) => houseItemsOn(house.tasks, house.blocks, house.logs, d))
  const used = house.rooms.filter((r) => byDay.some((items) => items.some((it) => it.task.roomId === r.id)))
  const routine = pageByKey('casa-rotina')?.path
  return (
    <XCard page="casa" title="Semana da casa" to={routine}>
      {byDay.every((x) => !x.length) ? (
        <XEmpty>Nada da rotina da casa nesta semana.</XEmpty>
      ) : (
        <>
          <div className="xb-hweek">
            {days.map((d, i) => (
              <div key={d} className={cn('xb-hday', d === today && 'is-today')} role="group" aria-label={`${dayLabel(d)}: ${byDay[i]!.filter((x) => x.done).length} de ${byDay[i]!.length} feitas`}>
                <span className="xb-hday-l">{WD_LETTER[i]}</span>
                {byDay[i]!.map((it) => (
                  <i key={it.block.id} className={cn(it.done && 'is-on')} style={{ '--p': roomColor(house.rooms, it.task) ?? NO_ROOM } as CSSProperties} title={`${it.task.title}${it.done ? ' (feita)' : ''}`} />
                ))}
              </div>
            ))}
          </div>
          {used.length > 0 && (
            <p className="xb-legend">
              {used.map((r) => (
                <span key={r.id} style={{ '--p': r.color ?? NO_ROOM } as CSSProperties}>
                  {r.name}
                </span>
              ))}
            </p>
          )}
          <small className="text-muted">Cor forte: feito. Clarinho: ainda vai ser feito.</small>
        </>
      )}
    </XCard>
  )
}
