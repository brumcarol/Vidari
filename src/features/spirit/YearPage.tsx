import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import type { SpiritNode } from '@/domain/entities'
import { CAMPOS_CELEBRACAO, makeFields } from '@/domain/spirit-catalog'
import { celebMeta, celebrationsOf, celebrationsOn, nodeRoute } from '@/domain/spirit'
import { cn } from '@/lib/cn'
import { dateWithWeekday, formatTime, todayISO, toISODateInTZ } from '@/lib/format'
import { moonDay, moonInfo, principalPhasesBetween, upcomingPhases } from '@/lib/moon'
import { PageHeader } from '../common/PageHeader'
import { ViewTabs } from '../common/PageViews'
import { MoonDialog } from '../moon/MoonDialog'
import { useSpirit, useSpiritActions, useSpiritSearch, type SpiritActions, type SpiritData } from './data'
import { NodeView } from './NodeView'
import { Heading, Loading, monthTitle, WRAP } from './ui'

const PARTS = [{ id: 'mes', label: 'Mês' }, { id: 'ano', label: 'Ano' }, { id: 'sabas', label: 'Sabás' }, { id: 'esbas', label: 'Esbás' }]
const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const pad = (n: number) => String(n).padStart(2, '0')

/** Rota do Ano: a Lua, os Sabás e os Esbás, calculados para o Hemisfério Sul. */
export function YearPage() {
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const [search, go] = useSpiritSearch()
  const navigate = useNavigate()
  const today = todayISO()
  const year = search.ano ?? Number(today.slice(0, 4))
  const part = PARTS.find((p) => p.id === search.parte)?.id ?? 'mes'
  const [month, setMonth] = useState(Number(today.slice(5, 7)))
  const cur = search.p ? data.byId.get(search.p) : undefined
  const base = { ...(search.parte ? { parte: search.parte } : {}), ...(search.ano ? { ano: search.ano } : {}) }
  const open = (n: SpiritNode) => (n.book === 'ano' ? (go({ ...base, p: n.id }), window.scrollTo({ top: 0 })) : void navigate(nodeRoute(n) as never))
  const phasePage = (name: string) => {
    const n = data.nodes.find((x) => x.builtinKey === `bruxaria-grimorio:fase-${name}`) ?? data.nodes.find((x) => x.builtinKey === 'bruxaria-grimorio:fases') ?? data.nodes.find((x) => x.builtinKey === 'bruxaria-grimorio:tempo')
    if (n) open(n)
  }
  const setYear = (ano: number) => go({ ...base, ...(cur ? { p: cur.id } : {}), ano }, true)
  const step = (d: -1 | 1) => {
    const m = month + d
    setMonth(m < 1 ? 12 : m > 12 ? 1 : m)
    if (m < 1 || m > 12) setYear(year + d)
  }
  return (
    <>
      <PageHeader page={pageByKey('rota-do-ano')!} />
      <div className={WRAP}>
        <MoonNow onPhase={phasePage} data={data} today={today} onOpen={open} />
        <div className="page-toolbar">
          <ViewTabs label="Partes da Rota do Ano" options={PARTS as never} enabled={PARTS.map((p) => p.id)} value={part} onChange={(p) => go({ ...(search.ano ? { ano: search.ano } : {}), parte: p })} />
          <span className="sp-years ml-auto" role="group" aria-label="Período">
            <button type="button" aria-label={part === 'mes' && !cur ? 'Mês anterior' : 'Ano anterior'} onClick={() => (part === 'mes' && !cur ? step(-1) : setYear(year - 1))}>
              <ChevronLeft aria-hidden />
            </button>
            <b>{part === 'mes' && !cur ? monthTitle(`${year}-${pad(month)}`) : year}</b>
            <button type="button" aria-label={part === 'mes' && !cur ? 'Próximo mês' : 'Próximo ano'} onClick={() => (part === 'mes' && !cur ? step(1) : setYear(year + 1))}>
              <ChevronRight aria-hidden />
            </button>
          </span>
        </div>
        {data.loading ? (
          <Loading data={data} />
        ) : cur ? (
          <div className="sp-paper">
            <button type="button" className="sb-back is-dark" onClick={() => go(base)}>
              <ArrowLeft aria-hidden /> Rota do Ano
            </button>
            <NodeView key={cur.id} n={cur} data={data} actions={actions} onOpen={open} onGone={() => go(base)} year={year} onYear={setYear} recordId={search.r} onRecord={(r) => go({ ...base, p: cur.id, ...(r ? { r } : {}) }, true)} />
          </div>
        ) : part === 'mes' ? (
          <Month year={year} month={month} today={today} data={data} onOpen={open} onPhase={phasePage} />
        ) : part === 'ano' ? (
          <Year year={year} data={data} onOpen={open} onPhase={phasePage} onMonth={(m) => (setMonth(m), go({ ...base, parte: 'mes' }))} />
        ) : (
          <Celebrations group={part === 'esbas' ? 'esba' : 'saba'} year={year} data={data} actions={actions} onOpen={open} />
        )}
      </div>
    </>
  )
}

function MoonNow({ onPhase, data, today, onOpen }: { onPhase: (n: string) => void; data: SpiritData; today: string; onOpen: (n: SpiritNode) => void }) {
  const now = new Date()
  const moon = moonInfo(now)
  const next = upcomingPhases(now)[0]!
  const [dlg, setDlg] = useState(false)
  const y = Number(today.slice(0, 4))
  const coming = [...celebrationsOf(data.nodes, y), ...celebrationsOf(data.nodes, y + 1)].filter((c) => c.date && c.date >= today).slice(0, 2)
  return (
    <section className="sp-now card" aria-label="A Lua agora">
      <button type="button" className="sp-now-moon" onClick={() => setDlg(true)} aria-label={`${moon.name}: abrir o painel da Lua`}>
        <MoonPhaseIcon phase={moon.phase} aria-hidden />
      </button>
      <div>
        <small>Lua de hoje</small>
        <h2>{moon.name}</h2>
        <p>{moon.description}</p>
        <button type="button" className="link-btn" onClick={() => onPhase(moon.name)}>
          Abrir no Tempo Sagrado
        </button>
      </div>
      <div>
        <small>Próxima fase</small>
        <b>{next.name}</b>
        <p>
          {dateWithWeekday(toISODateInTZ(next.at))} às {formatTime(next.at)}
        </p>
      </div>
      {coming.map((c) => (
        <button key={c.node.id + c.date} type="button" className="sp-now-next" onClick={() => onOpen(c.node)}>
          <small>{celebMeta(c.node).group === 'esba' ? 'Esbá' : 'Sabá'}</small>
          <b>{c.node.title}</b>
          <span>{dateWithWeekday(c.date!)}</span>
        </button>
      ))}
      <MoonDialog open={dlg} onOpenChange={setDlg} date={now} />
    </section>
  )
}

function Month({ year, month, today, data, onOpen, onPhase }: { year: number; month: number; today: string; data: SpiritData; onOpen: (n: SpiritNode) => void; onPhase: (n: string) => void }) {
  const days = useMemo(() => {
    const n = new Date(year, month, 0).getDate()
    const exact = principalPhasesBetween(`${year}-${pad(month)}-01`, `${year}-${pad(month)}-${pad(n)}`, toISODateInTZ)
    return Array.from({ length: n }, (_, i) => moonDay(`${year}-${pad(month)}-${pad(i + 1)}`, exact))
  }, [year, month])
  const first = new Date(`${year}-${pad(month)}-01T12:00:00`).getDay()
  return (
    <section aria-label="Mês" className="card">
      <div className="sp-cal" role="grid" aria-label={monthTitle(`${year}-${pad(month)}`)}>
        {WD.map((w, i) => (
          <span key={i} className="sp-cal-wd" aria-hidden>
            {w}
          </span>
        ))}
        {Array.from({ length: first }, (_, i) => (
          <span key={`v${i}`} />
        ))}
        {days.map((d, i) => {
          const iso = `${year}-${pad(month)}-${pad(i + 1)}`
          const cs = celebrationsOn(data.nodes, iso)
          return (
            <div key={iso} role="gridcell" className={cn('sp-cal-day', iso === today && 'is-today', d.exact && 'is-exact', cs.length > 0 && 'has-c')}>
              <button type="button" className="sp-cal-moon" onClick={() => onPhase(d.name)} aria-label={`${dateWithWeekday(iso)}: ${d.name}`} title={d.exact ? `${d.name} às ${formatTime(d.exact.at)}` : d.name}>
                <span>{i + 1}</span>
                <MoonPhaseIcon phase={d.phase} aria-hidden />
              </button>
              {d.exact && <small>{d.exact.name}</small>}
              {cs.map((c) => (
                <button key={c.id} type="button" className="sp-cal-c" onClick={() => onOpen(c)}>
                  {c.title}
                </button>
              ))}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Year({ year, data, onOpen, onPhase, onMonth }: { year: number; data: SpiritData; onOpen: (n: SpiritNode) => void; onPhase: (n: string) => void; onMonth: (m: number) => void }) {
  const phases = useMemo(() => [...principalPhasesBetween(`${year}-01-01`, `${year}-12-31`, toISODateInTZ)].map(([date, p]) => ({ date, name: p.name })), [year])
  const cs = celebrationsOf(data.nodes, year)
  return (
    <section aria-label={`Ano de ${year}`} className="sp-yr">
      {Array.from({ length: 12 }, (_, i) => {
        const m = `${year}-${pad(i + 1)}`
        return (
          <article key={m} className="card" aria-label={monthTitle(m)}>
            <button type="button" className="sp-yr-t" onClick={() => onMonth(i + 1)}>
              {monthTitle(m)}
            </button>
            <ul>
              {phases.filter((p) => p.date.startsWith(m)).map((p) => (
                <li key={p.date + p.name}>
                  <button type="button" onClick={() => onPhase(p.name)} aria-label={`${p.name}, ${dateWithWeekday(p.date)}`} title={p.name}>
                    <MoonPhaseIcon phase={{ 'Lua nova': 0, 'Quarto crescente': 0.25, 'Lua cheia': 0.5, 'Quarto minguante': 0.75 }[p.name as 'Lua nova'] ?? 0} aria-hidden /> {Number(p.date.slice(8))}
                  </button>
                </li>
              ))}
            </ul>
            {cs.filter((c) => c.date?.startsWith(m)).map((c) => (
              <button key={c.node.id} type="button" className={cn('sp-yr-c', `is-${celebMeta(c.node).group ?? 'saba'}`)} onClick={() => onOpen(c.node)}>
                <b>{Number(c.date!.slice(8))}</b> {c.node.title}
              </button>
            ))}
          </article>
        )
      })}
    </section>
  )
}

function Celebrations({ group, year, data, actions, onOpen }: { group: 'saba' | 'esba'; year: number; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void }) {
  const list = celebrationsOf(data.nodes, year).filter((c) => (celebMeta(c.node).group ?? 'saba') === group)
  const name = group === 'saba' ? 'Sabás' : 'Esbás'
  return (
    <section aria-label={name}>
      <Heading title={`${name} de ${year}`} count={list.length}>
        <Button size="sm" onClick={() => onOpen({ id: actions.add({ book: 'ano', kind: 'celebracao', title: group === 'saba' ? 'Nova celebração' : 'Nova denominação', position: 900 + list.length, fields: makeFields(CAMPOS_CELEBRACAO), meta: { group } }), book: 'ano' } as SpiritNode)}>
          <Plus aria-hidden /> {group === 'saba' ? 'Celebração' : 'Denominação'}
        </Button>
      </Heading>
      <ul className="sp-celebs">
        {list.map((c) => {
          const rec = data.records.find((r) => r.kind === 'ano' && r.nodeId === c.node.id && r.year === year)
          return (
            <li key={c.node.id}>
              <button type="button" className={cn(rec?.done && 'is-done')} onClick={() => onOpen(c.node)}>
                <b>{c.node.title}</b>
                <small>{c.date ? dateWithWeekday(c.date) : 'escolha a data'}</small>
                <span>{rec ? (rec.done ? 'Celebrado' : 'Planejado') : 'Sem plano ainda'}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="text-sm text-muted">{group === 'saba' ? 'Datas do Hemisfério Sul. Equinócios e solstícios são calculados; as outras são as datas tradicionais. Todas podem ser mudadas dentro da celebração.' : 'Cada Esbá é a Lua cheia do seu mês, calculada no horário de Brasília. O nome, a data e o mês podem ser mudados.'}</p>
    </section>
  )
}
