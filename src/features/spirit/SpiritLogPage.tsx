import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Pencil } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection } from '@/data/hooks'
import type { SpiritualConnection } from '@/domain/entities'
import { monthLong, monthName } from '@/domain/favorites'
import { AREA_NAME, celebMeta, celebrationsOf, recordRoute } from '@/domain/spirit'
import { logDays, logEntries, logMatches, type LogEntry } from '@/domain/spirit-log'
import { cn } from '@/lib/cn'
import { addDaysISO, dateFriendly, todayISO } from '@/lib/format'
import { moonDay } from '@/lib/moon'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { PageHeader } from '../common/PageHeader'
import { PillMenu } from '../common/PillMenu'
import { SearchBox } from '../common/SearchBox'
import { Photo } from '../explore/PhotoField'
import { useGoBack } from '../item/ItemShell'
import { SpiritualConnectionDialog } from '../spirituality/SpiritualConnectionDialog'
import { CandleArt, MoonPic } from './AltarParts'
import { Binder } from './Binder'
import { CardArt } from './BookSheet'
import { CardImg } from './CardImg'
import { useSpirit, useSpiritSearch } from './data'
import { DreamArt } from './DreamArt'
import { drawingOf, dreamColor } from '@/domain/dreams'
import { Scene } from './scenes'
import { Loading, WRAP } from './ui'

const EMPTY: never[] = []
const COLOR = '#6b4c9a'
const TABS = [{ id: 'dia', label: 'O dia' }, { id: 'mes', label: 'Calendário' }] as const
type Tab = (typeof TABS)[number]['id']
const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const weekday = (d: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long' }).format(new Date(`${d}T12:00:00Z`))
const things = (n: number) => `${n} ${n === 1 ? 'registro' : 'registros'}`
const pad = (n: number) => String(n).padStart(2, '0')

/** O desenho de um registro: a foto dela, as cartas, o sonho, a folha ou a vela. */
function Pic({ e }: { e: LogEntry }) {
  if (e.photos[0]) return <Photo src={e.photos[0]} alt="" />
  if (e.cards.length) return <span className="alt-fan">{e.cards.slice(0, 3).map((c, i) => <CardImg key={i} n={c.node} />)}</span>
  if (e.rec?.kind === 'sonho') return <DreamArt items={drawingOf(e.rec)} color={dreamColor(e.rec.id)} />
  if (e.node?.kind === 'celebracao') return <Scene n={e.node} />
  return e.node ? <CardArt n={e.node} /> : <CandleArt />
}

/** Registros (29/12): o caderno do que ela fez em cada dia, no modelo do fichário. Abre também pelo Caderno do Altar. */
export function SpiritLogPage() {
  const data = useSpirit()
  const free = useCollection('spiritual_connections').data ?? EMPTY
  const [search, go] = useSpiritSearch()
  const navigate = useNavigate()
  const back = useGoBack(() => void navigate({ to: '/pilares/espiritualidade' } as never))
  const today = todayISO()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<SpiritualConnection | null>(null)
  const all = useMemo(() => logEntries(data.records, free, data.byId), [data.records, data.byId, free])
  const days = useMemo(() => logDays(all), [all])
  const tab: Tab = search.v === 'mes' ? 'mes' : 'dia'
  const day = search.d ?? days.at(-1) ?? today
  const [ym, setYm] = useState(day.slice(0, 7))
  useEffect(() => setYm(day.slice(0, 7)), [day])
  const show = (d: string, v?: Tab) => (setQ(''), go({ d, ...(v === 'mes' ? { v } : {}) }, true))
  const open = (e: LogEntry) => (e.rec ? void navigate(recordRoute(e.rec, data.byId) as never) : setEdit(e.free ?? null))
  const entries = all.filter((e) => e.date === day)
  const prev = days.filter((d) => d < day).at(-1)
  const next = days.find((d) => d > day)
  const found = q.trim() ? all.filter((e) => logMatches(e, q)).reverse() : null
  const moon = moonDay(day)
  const celebs = useMemo(() => celebrationsOf(data.nodes, Number(day.slice(0, 4))).filter((c) => c.date === day), [data.nodes, day])
  const years = [...new Set([today.slice(0, 4), ym.slice(0, 4), ...days.map((d) => d.slice(0, 4))])].sort().reverse()
  const month = all.filter((e) => e.date.startsWith(ym))
  const move = (n: number) => setYm(new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5)) - 1 + n, 15)).toISOString().slice(0, 7))
  const cals = tab === 'mes' && !found

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (tab !== 'dia' || q || (e.target as HTMLElement).closest('input, textarea, [role=dialog], [role=tab]')) return
      const to = e.key === 'ArrowLeft' ? prev : e.key === 'ArrowRight' ? next : null
      if (to) go({ d: to }, true)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const pager = (
    <>
      <button type="button" className="icon-btn icon-btn-sm" aria-label="Dia anterior" disabled={!prev} onClick={() => prev && show(prev)}>
        <ChevronLeft aria-hidden />
      </button>
      {days.includes(day) ? `${days.indexOf(day) + 1} de ${days.length}` : dateFriendly(day)}
      <button type="button" className="icon-btn icon-btn-sm" aria-label="Próximo dia" disabled={!next} onClick={() => next && show(next)}>
        <ChevronRight aria-hidden />
      </button>
    </>
  )
  const left = cals ? (
    <>
      <span className="bnd-img slog-sky" aria-hidden><MoonPic phase={moonDay(`${ym}-15`).phase} /></span>
      <h2 className="slog-t">{monthName(ym).replace(/^./, (c) => c.toUpperCase())}<small>{ym.slice(0, 4)}</small></h2>
      <dl className="bnd-dl">
        <dt>Dias com registro</dt>
        <dd>{new Set(month.map((e) => e.date)).size}</dd>
        {(['Prática', 'Conexão espiritual', 'Celebração', 'Tiragem', 'Sonho'] as const).map((w) => {
          const n = month.filter((e) => e.what === w).length
          return n ? [<dt key={w}>{{ Prática: 'Práticas', 'Conexão espiritual': 'Conexões', Celebração: 'Celebrações', Tiragem: 'Tiragens', Sonho: 'Sonhos' }[w]}</dt>, <dd key={`${w}n`}>{n}</dd>] : null
        })}
      </dl>
    </>
  ) : (
    <>
      <span className="bnd-img slog-sky" aria-hidden>{celebs[0] ? <Scene n={celebs[0].node} /> : <MoonPic phase={moon.phase} />}</span>
      <h2 className="slog-t">
        {Number(day.slice(8))} de {monthName(day.slice(0, 7))}
        <small>{weekday(day)}, {day.slice(0, 4)}</small>
      </h2>
      <dl className="bnd-dl">
        <dt>Lua</dt>
        <dd>{moon.name}</dd>
        {celebs.map((c) => [<dt key={c.node.id}>{celebMeta(c.node).group === 'esba' ? 'Esbá' : 'Sabá'}</dt>, <dd key={`${c.node.id}n`}>{c.node.title}</dd>])}
        <dt>Neste dia</dt>
        <dd>{entries.length ? things(entries.length) : 'nada registrado'}</dd>
      </dl>
    </>
  )
  return (
    <>
      <PageHeader page={pageByKey('espiritual-registros')!} />
      <div className={`${WRAP} slog`}>
        {data.loading ? (
          <Loading data={data} />
        ) : (
          <>
            <div className="bnd-top">
              <button type="button" className="sb-back is-dark" onClick={back}>
                <ArrowLeft aria-hidden /> Voltar
              </button>
              <SearchBox className="tb-search ml-auto" label="Buscar ritual ou data" value={q} onChange={setQ} />
            </div>
            <Binder color={COLOR} label="Caderno de registros" left={left} tabs={[...TABS]} tab={tab} onTab={(v) => show(day, v)} foot={found || cals ? undefined : pager}>
              {found ? (
                <section className="slog-found" aria-label="O que encontrei">
                  <h3>{found.length ? things(found.length) : 'Nada com esse nome ou essa data.'}</h3>
                  {found.map((e) => (
                    <button key={e.id} type="button" onClick={() => show(e.date)}>
                      <span className="slog-pic" aria-hidden><Pic e={e} /></span>
                      <span>
                        <b>{e.title}</b>
                        <small>{dateFriendly(e.date)}, {e.what.toLowerCase()}</small>
                        {e.parts[0] && <i>{e.parts[0].a}</i>}
                      </span>
                    </button>
                  ))}
                </section>
              ) : cals ? (
                <section aria-label={`Calendário de ${monthLong(ym)}`}>
                  <div className="slog-bar">
                    <PillMenu label="Mês" value={ym.slice(5)} onChange={(m) => setYm(`${ym.slice(0, 4)}-${m}`)} options={Array.from({ length: 12 }, (_, i) => ({ value: pad(i + 1), label: monthName(`2026-${pad(i + 1)}`) }))} />
                    <PillMenu label="Ano" value={ym.slice(0, 4)} onChange={(y) => setYm(`${y}-${ym.slice(5)}`)} options={years.map((y) => ({ value: y, label: y }))} />
                    <span className="ml-auto flex gap-1">
                      <button type="button" className="icon-btn icon-btn-sm" aria-label="Mês anterior" onClick={() => move(-1)}><ChevronLeft aria-hidden /></button>
                      <button type="button" className="icon-btn icon-btn-sm" aria-label="Próximo mês" onClick={() => move(1)}><ChevronRight aria-hidden /></button>
                    </span>
                  </div>
                  <Month ym={ym} list={month} today={today} day={day} onDay={(d) => show(d)} />
                </section>
              ) : entries.length ? (
                <div key={day} className="slog-day">
                  {entries.map((e) => (
                    <article key={e.id} aria-label={e.title}>
                      <header>
                        <span className="slog-pic" aria-hidden><Pic e={e} /></span>
                        <span>
                          <h3>{e.title}</h3>
                          <small>{[e.time, e.what, e.area ? AREA_NAME[e.area] : null].filter(Boolean).join(', ')}</small>
                        </span>
                        <button type="button" className="icon-btn icon-btn-sm" aria-label={`${e.rec ? 'Abrir' : 'Editar'} ${e.title}`} title={e.rec ? 'Abrir a página' : 'Editar'} onClick={() => open(e)}>
                          {e.rec ? <ArrowUpRight aria-hidden /> : <Pencil aria-hidden />}
                        </button>
                      </header>
                      {e.tags.length > 0 && <p className="slog-tags">{e.tags.map((t) => <span key={t}>{t}</span>)}</p>}
                      {e.cards.length > 0 && (
                        <ul className="slog-cards">
                          {e.cards.map((c, i) => (
                            <li key={i}>
                              <span className={cn(c.reversed && 'is-rev')}><CardImg n={c.node} /></span>
                              <b>{c.node.title}</b>
                              {(c.position || c.reversed) && <small>{[c.position, c.reversed && 'invertida'].filter(Boolean).join(', ')}</small>}
                              {c.note && <p>{c.note}</p>}
                            </li>
                          ))}
                        </ul>
                      )}
                      {e.parts.map((p) => (
                        <section key={p.q}>
                          <h4>{p.q}</h4>
                          <p>{p.a}</p>
                        </section>
                      ))}
                      {e.photos.length > 0 && <div className="slog-photos">{e.photos.map((p) => <Photo key={p.slice(-40)} src={p} alt="" />)}</div>}
                    </article>
                  ))}
                </div>
              ) : (
                <div className="slog-none">
                  <CalendarDays aria-hidden />
                  <p>{days.length ? 'Nada registrado neste dia.' : 'O que você fizer no Altar, nos Livros das Sombras, nas tiragens e nos sonhos aparece aqui, um dia em cada página.'}</p>
                </div>
              )}
            </Binder>
          </>
        )}
      </div>
      <SpiritualConnectionDialog open={!!edit} edit={edit} onOpenChange={(o) => !o && setEdit(null)} />
    </>
  )
}

/** O mês inteiro: cada dia com a Lua e o desenho do que foi feito. */
function Month({ ym, list, today, day, onDay }: { ym: string; list: LogEntry[]; today: string; day: string; onDay: (d: string) => void }) {
  const first = `${ym}-01`
  const n = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0)).getUTCDate()
  const gap = new Date(`${first}T12:00:00Z`).getUTCDay()
  return (
    <div className="slog-cal" style={{ '--g': gap + 1 } as CSSProperties}>
      {WD.map((w, i) => <small key={i} aria-hidden>{w}</small>)}
      {Array.from({ length: n }, (_, i) => addDaysISO(first, i)).map((d) => {
        const es = list.filter((e) => e.date === d)
        return (
          <button key={d} type="button" className={cn(es.length > 0 && 'has', d === today && 'is-today', d === day && 'is-on')} disabled={!es.length} aria-label={`${dateFriendly(d)}: ${es.length ? es.map((e) => e.title).join(', ') : 'nada registrado'}`} title={es.map((e) => e.title).join('\n') || undefined} onClick={() => onDay(d)}>
            {es[0] && <span className="slog-cell" aria-hidden><Pic e={es[0]} /></span>}
            <b>{Number(d.slice(8))}</b>
            {es.length ? es.length > 1 && <em>+{es.length - 1}</em> : <MoonPhaseIcon phase={moonDay(d).phase} aria-hidden />}
          </button>
        )
      })}
    </div>
  )
}
