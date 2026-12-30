import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Flame, GitCommitVertical, LayoutGrid } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import { useCollection, useInsert } from '@/data/hooks'
import { moreOfRecord, unpackMoment, type MomentMore } from '@/domain/connection'
import type { SpiritRecord, SpiritualConnection } from '@/domain/entities'
import { AREA_NAME, areaOfBook, celebMeta, celebrationsOf, isWritten, nodeRoute, recordRoute } from '@/domain/spirit'
import { cn } from '@/lib/cn'
import { lightMoon } from '@/domain/dreams'
import { moonDay } from '@/lib/moon'
import { toast } from '@/design-system/components/Toaster'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { dateWithWeekday, formatTime, todayISO } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import { PageHeader } from '../common/PageHeader'
import { SearchBox } from '../common/SearchBox'
import { ViewTabs } from '../common/PageViews'
import { PillMenu } from '../common/PillMenu'
import { usePreference } from '../prefs/usePreference'
import { ConnectionCards, MonthCandle } from './ConnectionCards'
import { Candle } from '../dashboard/Candle'
import { Photo } from '../explore/PhotoField'
import { SpiritualConnectionDialog } from '../spirituality/SpiritualConnectionDialog'
import { useSpiritualDone } from '../spirituality/useSpiritualDone'
import { useSpirit, useSpiritActions, useSpiritSearch } from './data'
import { PickPractice } from './PickPractice'
import { RecordDialog, type RecordDraft } from './RecordDialog'
import { practiceDraft } from './SpiritCalendarPage'
import { SpiritLog } from './SpiritLog'
import { Heading, Loading, recordText, WRAP } from './ui'

const EMPTY: never[] = []
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
type Row = { id: string; date: string; time: string | null; title: string; what: string; area: string | null; done: boolean; text: string; photos: string[]; videos: number; more: MomentMore; free?: SpiritualConnection; rec?: SpiritRecord }

export function ConnectionPage() {
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const [search, go] = useSpiritSearch()
  const navigate = useNavigate()
  const today = todayISO()
  const lit = useSpiritualDone(today)
  const free = useCollection('spiritual_connections').data ?? EMPTY
  const [year, setYear] = useState(today.slice(0, 4))
  const [area, setArea] = useState('tudo')
  const [state, setState] = useState('feitas')
  const [q, setQ] = useState('')
  const [pick, setPick] = useState(false)
  const [moment, setMoment] = useState(false)
  const [editing, setEditing] = useState<SpiritualConnection | null>(null)
  const view = usePreference('conexao-visao', { view: 'linha' })
  const insert = useInsert('spiritual_connections')
  const quick = () => {
    insert.mutate({ type: 'Momento de conexão', title: null, notes: null, date: today, time: formatTime(new Date()), durationMinutes: null, extraNotes: null })
    toast({ message: 'A vela acendeu. O momento ficou na linha do tempo.' })
  }
  const [draft, setDraft] = useState<RecordDraft | null>(null)

  const rows = useMemo<Row[]>(
    () => [
      ...data.records
        .filter((r) => r.kind === 'realizacao' || (r.kind === 'ano' && (r.date || r.year)))
        .map((r) => {
          const n = data.byId.get(r.nodeId ?? '')
          return { more: { ...moreOfRecord(r.data), usei: [...moreOfRecord(r.data).usei, ...r.materials.map((m) => m.name)] }, id: r.id, date: r.date ?? `${r.year}-12-31`, time: r.time ?? null, title: r.kind === 'ano' ? (n?.title ?? r.title) : r.title || 'Prática', what: r.kind === 'ano' ? (n && celebMeta(n).group === 'esba' ? 'Esbá' : 'Sabá') : (data.byId.get(n?.typeId ?? '')?.title ?? 'Prática'), area: r.area ?? (n ? areaOfBook(n.book) : null), done: r.done, text: recordText(r), photos: r.photos, videos: r.links.length, rec: r }
        }),
      // os momentos registrados na vela da página principal
      ...free.filter((c) => !c.deletedAt).map((c) => ({ id: c.id, date: c.date, time: c.time ?? null, title: c.title || c.type, what: c.type, area: null, done: true, text: c.notes ?? '', photos: [], videos: 0, more: unpackMoment(c.extraNotes), free: c })),
    ],
    [data.records, data.byId, free],
  )
  const years = [...new Set([today.slice(0, 4), ...rows.map((r) => r.date.slice(0, 4))])].sort().reverse()
  const inScope = rows.filter((r) => (year === 'tudo' || r.date.startsWith(year)) && (area === 'tudo' || (area === 'livre' ? !r.area : r.area === area)) && (!q.trim() || matchesQuery(`${r.title} ${r.what} ${r.text}`, q)))
  const list = inScope.filter((r) => (state === 'tudo' ? true : state === 'feitas' ? r.done : !r.done)).sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? ''))
  const done = inScope.filter((r) => r.done)
  const perMonth = MONTHS.map((_, i) => done.filter((r) => Number(r.date.slice(5, 7)) === i + 1).length)
  const top = Math.max(1, ...perMonth)
  const never = data.nodes.filter((n) => n.kind === 'pratica' && n.status !== 'arquivado' && (area === 'tudo' || areaOfBook(n.book) === area) && !data.records.some((r) => r.nodeId === n.id && r.done) && (!q.trim() || matchesQuery(n.title, q)))
  const celebrated = celebrationsOf(data.nodes, Number(year === 'tudo' ? today.slice(0, 4) : year)).map((c) => ({ ...c, rec: data.records.find((r) => r.kind === 'ano' && r.nodeId === c.node.id && String(r.year) === (year === 'tudo' ? today.slice(0, 4) : year)) }))
  const rec = search.r ? data.records.find((r) => r.id === search.r) : undefined
  // um momento rápido aberto por um vínculo ou pelo “Tudo que escrevi”
  const linked = search.r && !rec ? free.find((c) => c.id === search.r && !c.deletedAt) : undefined

  return (
    <>
      <PageHeader page={pageByKey('conexao-espiritual')!} />
      <div className={WRAP}>
        {data.loading ? (
          <Loading data={data} />
        ) : (
          <>
            <section className={cn('night', lit && 'is-lit')} aria-label="A vela de hoje">
              <div>
                <h2>{lit ? 'A vela está acesa' : 'A vela está apagada'}</h2>
                <p>{lit ? 'Você já se conectou hoje. Ela fica acesa até a meia-noite.' : 'Ela acende quando você registra um momento de hoje, de qualquer tamanho.'}</p>
                <span className="flex flex-wrap gap-2">
                  <Button onClick={() => setMoment(true)}>
                    <Flame aria-hidden /> Registrar conexão
                  </Button>
                  <Button variant="secondary" onClick={() => setPick(true)}>
                    Registrar uma prática
                  </Button>
                  <Button variant="secondary" onClick={quick}>
                    Só um momento agora
                  </Button>
                </span>
              </div>
              <Candle lit={lit} onClick={() => setMoment(true)} />
            </section>

            <SpiritLog data={data} />

            <ConnectionCards rows={rows.filter((r) => r.done)} today={today} />

            <section className="card" aria-label="O ano em velas">
              <Heading title={year === 'tudo' ? 'Todos os anos em velas' : `${year} em velas`} count={done.length === 1 ? '1 momento' : `${done.length} momentos`}>
                <PillMenu label="Ano" value={year} onChange={setYear} options={[...years.map((y) => ({ value: y, label: y })), { value: 'tudo', label: 'Todos os anos' }]} />
              </Heading>
              <ol className="year-candles">
                {perMonth.map((n, i) => (
                  <li key={i} aria-label={`${MONTHS[i]}: ${n}`}>
                    <MonthCandle size={n / top} on={n > 0} />
                    <small>{MONTHS[i]}</small>
                    <b>{n}</b>
                  </li>
                ))}
              </ol>
            </section>

            <section aria-label="Sabás e Esbás">
              <Heading title={`Sabás e Esbás de ${year === 'tudo' ? today.slice(0, 4) : year}`} count={`${celebrated.filter((c) => c.rec?.done).length} celebrados`} />
              <ul className="sp-celebs">
                {celebrated.map((c) => (
                  <li key={c.node.id}>
                    <button type="button" className={cn(c.rec?.done && 'is-done')} onClick={() => void navigate({ ...nodeRoute(c.node), search: { p: c.node.id, ano: Number(year === 'tudo' ? today.slice(0, 4) : year) } } as never)}>
                      <b>{c.node.title}</b>
                      <small>{c.date ? dateWithWeekday(c.date) : 'sem data'}</small>
                      {c.rec?.done && <span>{recordText(c.rec) || 'Celebrado'}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-label="Linha do tempo">
              <Heading title="Linha do tempo" count={list.length}>
                <ViewTabs label="Jeito de ver" options={[{ id: 'linha', label: 'Linha', icon: GitCommitVertical }, { id: 'cartoes', label: 'Cartões', icon: LayoutGrid }] as never} enabled={['linha', 'cartoes']} value={view.value.view} onChange={(v) => view.save({ view: v })} />
              </Heading>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <PillMenu label="Tradição" value={area} neutral="tudo" onChange={setArea} options={[{ value: 'tudo', label: 'Todas' }, { value: 'bruxaria', label: 'Bruxaria' }, { value: 'pombagira', label: 'Pombagira' }, { value: 'livre', label: 'Momentos livres' }]} />
                <PillMenu label="Realizadas" value={state} neutral="feitas" onChange={setState} options={[{ value: 'feitas', label: 'Realizadas' }, { value: 'faltam', label: 'Não realizadas' }, { value: 'tudo', label: 'Todas' }]} />
                <SearchBox className="tb-search ml-auto" label="Buscar nos momentos" value={q} onChange={setQ} />
              </div>
              <ol className={view.value.view === 'cartoes' ? 'moments is-cards' : 'moments'}>
                {list.map((r) => (
                  <li key={r.id} className={cn(!r.done && 'is-plan')}>
                    <button type="button" onClick={() => (r.rec ? void navigate(recordRoute(r.rec, data.byId) as never) : setEditing(r.free ?? null))}>
                      <MoonPhaseIcon phase={lightMoon(moonDay(r.date).phase)} aria-hidden />
                      <small>{[dateWithWeekday(r.date), r.time, r.area ? AREA_NAME[r.area] : null, r.what === r.title ? null : r.what].filter(Boolean).join(' · ')}</small>
                      <b>{r.title}</b>
                      {r.text && <span>{r.text}</span>}
                      {(r.more.antes || r.more.depois) && <small>{[r.more.antes && `cheguei ${r.more.antes.toLowerCase()}`, r.more.depois && `saí ${r.more.depois.toLowerCase()}`].filter(Boolean).join(', ')}</small>}
                      {r.photos.length > 0 && (
                        <span className="sp-row-photos">
                          {r.photos.slice(0, 8).map((p) => (
                            <Photo key={p.slice(-40)} src={p} alt="" />
                          ))}
                        </span>
                      )}
                      {r.videos > 0 && <small>{r.videos} {r.videos === 1 ? 'vídeo ou link' : 'vídeos e links'}</small>}
                    </button>
                  </li>
                ))}
              </ol>
              {!list.length && <p className="text-muted">{state === 'faltam' ? 'Nenhuma prática marcada esperando.' : 'As práticas realizadas aparecem aqui sozinhas.'}</p>}
            </section>

            {state !== 'feitas' && never.length > 0 && (
              <section aria-label="Nunca realizadas">
                <Heading title="Fichas ainda não realizadas" count={never.length} />
                <ul className="sp-list is-2">
                  {never.map((n) => (
                    <li key={n.id} className="sp-row">
                      <button type="button" className="sp-row-open" onClick={() => void navigate(nodeRoute(n) as never)}>
                        <span className="sp-row-media">✦</span>
                        <span>
                          <b>{n.title}</b>
                          <small>{[AREA_NAME[areaOfBook(n.book) ?? ''], isWritten(n) ? null : 'em branco'].filter(Boolean).join(' · ')}</small>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
      <PickPractice open={pick} data={data} onClose={() => setPick(false)} onPick={(n) => (setPick(false), setDraft(practiceDraft(n, today, true)))} />
      <SpiritualConnectionDialog open={moment || !!editing || !!linked} edit={editing ?? linked ?? null} onOpenChange={(o) => !o && (setMoment(false), setEditing(null), linked && go({}))} />
      <RecordDialog rec={rec} draft={rec ? null : draft} data={data} actions={actions} onOpenNode={(n) => void navigate(nodeRoute(n) as never)} onClose={() => (setDraft(null), search.r && go({}))} />
    </>
  )
}
