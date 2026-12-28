import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { childrenOf } from '@/config/navigation'
import { useCollection } from '@/data/hooks'
import { weekRange } from '@/domain/house'
import { AREA_NAME, celebMeta, celebrationsOf } from '@/domain/spirit'
import { useSpirit } from './data'
import { DuoIcon } from '@/design-system/icons/Icon'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { addDaysISO, dateWithWeekday, formatTime, todayISO, toISODateInTZ } from '@/lib/format'
import { moonInfo, moonSign, upcomingPhases } from '@/lib/moon'
import { HubPanel, PanelEmpty, PanelRow } from '../common/HubPanel'
import { MoonDialog } from '../moon/MoonDialog'

const EMPTY: never[] = []
const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

/** O painel da Espiritualidade (item 14): Lua de hoje, próximas datas, práticas da semana e atalhos. */
export function SpiritPanel() {
  const now = new Date()
  const today = todayISO()
  const moon = moonInfo(now)
  const sign = moonSign(now)
  const [moonOpen, setMoonOpen] = useState(false)
  const events = useCollection('events').data ?? EMPTY
  const free = useCollection('spiritual_connections').data ?? EMPTY
  const { nodes, records } = useSpirit()
  const week = weekRange(today)
  // as conexões da vela e as práticas realizadas nos Livros das Sombras, juntas
  const practices = [
    ...free.filter((p) => !p.deletedAt).map((p) => ({ id: p.id, date: p.date, time: p.time ?? null, title: p.title ?? '', type: p.type })),
    ...records.filter((r) => r.kind === 'realizacao' && r.done && r.date).map((r) => ({ id: r.id, date: r.date!, time: r.time ?? null, title: r.title, type: r.area ? AREA_NAME[r.area]! : 'Prática' })),
  ]
  const inWeek = practices.filter((p) => p.date >= week.from && p.date <= week.to).sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''))
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(week.from, i))
  const limit = addDaysISO(today, 45)
  const dates = [
    ...upcomingPhases(now).map((p) => ({ key: `lua-${p.name}`, date: toISODateInTZ(p.at), title: p.name, sub: `às ${formatTime(p.at)}`, moon: true })),
    ...[Number(today.slice(0, 4)), Number(today.slice(0, 4)) + 1].flatMap((y) => celebrationsOf(nodes, y)).filter((c) => c.date && c.date >= today && c.date <= limit).map((c) => ({ key: `${c.node.id}-${c.date}`, date: c.date!, title: c.node.title, sub: celebMeta(c.node).group === 'esba' ? '· Esbá' : '· Sabá', moon: false })),
    ...events.filter((e) => e.pillar === 'espiritualidade' && e.date >= today && e.date <= limit).map((e) => ({ key: e.id, date: e.date, title: e.title, sub: e.startTime ? `às ${e.startTime}` : 'dia todo', moon: false })),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const subpages = childrenOf('espiritualidade')

  return (
    <>
      <HubPanel
        pageKey="espiritualidade"
        pageLabel="Espiritualidade"
        blocks={[
          {
            id: 'lua',
            title: 'Lua de hoje',
            size: 'p',
            body: (
              <button type="button" className="spirit-moon" onClick={() => setMoonOpen(true)} aria-label={`${moon.name}: abrir o painel da Lua`}>
                <MoonPhaseIcon phase={moon.phase} className="spirit-moon-icon" aria-hidden />
                <span className="flex min-w-0 flex-col gap-1 text-left">
                  <b>{moon.name}</b>
                  <span className="text-xs text-muted">
                    {moon.waxing ? 'crescendo' : 'diminuindo'} · Lua em {sign?.name} {sign?.symbol}
                  </span>
                  <span className="text-xs">{moon.description}</span>
                </span>
              </button>
            ),
          },
          {
            id: 'datas',
            title: 'Próximas datas',
            label: 'Próximas datas do calendário espiritual',
            size: 'p',
            body: dates.length ? (
              dates.map((d) => <PanelRow key={d.key} media={<span className="panel-ico" aria-hidden>{d.moon ? '☾' : '✦'}</span>} title={d.title} sub={`${dateWithWeekday(d.date)} ${d.sub}`} />)
            ) : (
              <PanelEmpty>Nenhuma data por agora.</PanelEmpty>
            ),
          },
          {
            id: 'praticas',
            title: 'Práticas da semana',
            size: 'p',
            body: (
              <>
                <ol className="spirit-week" aria-label="Dias da semana com prática">
                  {days.map((d) => {
                    const n = practices.filter((p) => p.date === d).length
                    return (
                      <li key={d} className={n ? 'is-on' : d === today ? 'is-today' : undefined} aria-label={`${dateWithWeekday(d)}: ${n} ${n === 1 ? 'prática' : 'práticas'}`}>
                        <span>{WD[new Date(d + 'T12:00:00').getDay()]}</span>
                        <i>{n || ''}</i>
                      </li>
                    )
                  })}
                </ol>
                {inWeek.length ? (
                  inWeek.map((p) => <PanelRow key={p.id} title={p.title || p.type} sub={[dateWithWeekday(p.date), p.time, p.title ? p.type : null].filter(Boolean).join(' · ')} />)
                ) : (
                  <PanelEmpty>Nenhuma prática registrada nesta semana.</PanelEmpty>
                )}
              </>
            ),
          },
          {
            id: 'atalhos',
            title: 'Atalhos',
            size: 'g',
            body: (
              <div className="spirit-links">
                {subpages.map((s) => (
                  <Link key={s.key} to={s.path} className="spirit-link">
                    <DuoIcon name={s.icon} size="sm" />
                    <span>{s.label}</span>
                  </Link>
                ))}
              </div>
            ),
          },
        ]}
      />
      <MoonDialog open={moonOpen} onOpenChange={setMoonOpen} date={now} />
    </>
  )
}
