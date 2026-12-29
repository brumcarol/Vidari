import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Flame, Moon } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Card } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { useCollection, useInsert } from '@/data/hooks'
import { cardArt } from '@/domain/cards'
import { dreamColor, drawingOf } from '@/domain/dreams'
import type { SpiritNode } from '@/domain/entities'
import { isPractice, type SpiritArea } from '@/domain/practices'
import { AREA_NAME, areaOfBook, bookLabel, celebMeta, celebrationsOf, nodeRoute, pathOf, recordRoute, subtree } from '@/domain/spirit'
import { BOOKS } from '@/domain/spirit-catalog'
import { useCalendarData } from '@/domain/calendar-hooks'
import { calendarItemsOn } from '@/domain/calendar'
import { addDaysISO, dateFriendly, dateWithWeekday, formatTime, todayISO, toISODateInTZ } from '@/lib/format'
import { moonInfo, moonSign, upcomingPhases } from '@/lib/moon'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { AreaRoutine } from '../dashboard/widgets/RoutineWidget'
import { MoonDialog } from '../moon/MoonDialog'
import { Photo } from '../explore/PhotoField'
import { usePeek } from '../item/peek'
import { MiniShelf } from '../books/MiniShelf'
import { BookCover } from './BookCover'
import { CardImg } from './CardImg'
import { WeekCandles } from './ConnectionCards'
import { useSpirit, type SpiritData } from './data'
import { DreamArt } from './DreamArt'
import { useSpiritItems } from './library'
import { spiritOnly } from './scope'
import { ToBuy } from './ToBuy'
import { Loading, WRAP } from './ui'
import { NextDates } from './YearPage'

const EMPTY: never[] = []
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Os livros, só as capas, soltos na página. */
export function Shelf({ area }: { area?: SpiritArea }) {
  const data = useSpirit()
  return (
    <section className="sp-books" aria-label="Meus livros">
      <h2>Meus livros</h2>
      <ul className="sp-shelf" aria-label="Livros">
        {BOOKS.filter((b) => !area || b.area === area).map((b) => {
          const node = data.of('livro', b.book)[0]
          return (
            <li key={b.book}>
              <Link to={b.path as never} aria-label={area ? `Abrir ${b.short}` : `Abrir ${node?.title ?? b.name}`}>
                <BookCover info={b} node={node} />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export const SpiritHome = () => <Home />
export const WitchHome = () => <Home area="bruxaria" />
export const PombagiraHome = () => <Home area="pombagira" />

/** A inicial de Espiritualidade, de Bruxaria e de Pombagira: os atalhos, as próximas datas, os blocos do dia e os livros no fim. */
function Home({ area }: { area?: SpiritArea }) {
  const data = useSpirit()
  const key = area ?? 'espiritualidade'
  return (
    <>
      <PageHeader page={pageByKey(key)!} />
      <div className={`${WRAP}${area ? ` sp-area is-${area}` : ''}`}>
        {data.loading ? <Loading data={data} /> : <Body area={area} data={data} />}
      </div>
    </>
  )
}

function Body({ area, data }: { area?: SpiritArea; data: SpiritData }) {
  const today = todayISO()
  const key = area ?? 'espiritualidade'
  const { data: cal } = useCalendarData()
  const lib = useSpiritItems(data)
  const books = lib.filter((x) => x.item.type === 'livro' && (!area || x.cats.has(area)))
  const blocks = (useCollection('routine_blocks').data ?? EMPTY).filter((b) => isPractice(b, area))
  const topics = (a: SpiritArea) => data.nodes.filter((n) => (n.book === `${a}-grimorio` || n.book === `${a}-sombras`) && (n.kind === 'capitulo' || n.kind === 'pagina' || n.kind === 'ficha'))
  const doing = (a: SpiritArea) => topics(a).filter((n) => n.study === 'em_andamento').length
  const now = calendarItemsOn(spiritOnly(cal, area), today, null).filter((i) => i.checkable || i.kind === 'event').length
  const props = data.of('propriedade').length
  const dreams = data.records.filter((r) => r.kind === 'sonho')
  const start = (a: SpiritArea) => (doing(a) ? plural(doing(a), 'estudo andando', 'estudos andando') : plural(topics(a).length, 'página', 'páginas'))
  const nextSaba = [Number(today.slice(0, 4)), Number(today.slice(0, 4)) + 1].flatMap((y) => celebrationsOf(data.nodes, y)).filter((c) => c.date && c.date >= today).sort((a, b) => a.date!.localeCompare(b.date!))[0]
  const lit = useConnectionWeek(data).n
  const stock = (useCollection('food_items').data ?? EMPTY).filter((i) => i.marketCat?.startsWith('b-') && i.stock != null).length
  const left = nextSaba ? Math.round((Date.parse(nextSaba.date!) - Date.parse(today)) / 86_400_000) : null
  const info: Record<string, ReactNode> = area
    ? {
        [`${area}-estudos`]: plural(topics(area).length, 'tópico', 'tópicos'),
        [`${area}-biblioteca`]: plural(books.length, 'livro', 'livros'),
        [`${area}-calendario`]: now ? plural(now, 'coisa hoje', 'coisas hoje') : 'nada para hoje',
        [`${area}-praticas`]: plural(blocks.length, 'prática', 'práticas'),
        [`${area}-montar`]: 'a sua semana',
        [`${area}-propriedades`]: plural(props, 'propriedade', 'propriedades'),
      }
    : {
        bruxaria: start('bruxaria'),
        pombagira: start('pombagira'),
        'calendario-espiritual': now ? plural(now, 'coisa hoje', 'coisas hoje') : 'nada para hoje',
        'biblioteca-espiritual': plural(books.length, 'livro', 'livros'),
        'conexao-espiritual': `${plural(lit, 'dia', 'dias')} na semana`,
        taro: plural(data.cards('taro').length, 'carta', 'cartas'),
        'baralho-cigano': plural(data.cards('cigano').length, 'carta', 'cartas'),
        sonhos: plural(dreams.length, 'sonho', 'sonhos'),
        'estoque-espiritual': stock ? plural(stock, 'item', 'itens') : 'ervas, incensos, velas',
        'rota-do-ano': left === null ? undefined : left === 0 ? 'é hoje' : left === 1 ? 'falta 1 dia' : `faltam ${left} dias`,
        'propriedades-magicas': plural(props, 'propriedade', 'propriedades'),
      }
  return (
    <>
      <div className={area ? 'hub-scenes' : 'hub-ten'}>
        <SubpageHub parent={key} hide={area ? [`${area}-grimorio`, `${area}-sombras`] : ['bruxaria-grimorio']} info={info} label={`Partes de ${pageByKey(key)!.label}`} />
      </div>
      {area !== 'pombagira' && <NextDates data={data} />}
      <div className="sp-mas">
        <AreaRoutine area={key} title="Rotina de hoje" icon="sunrise" to={area ? pageByKey(`${area}-calendario`)!.path : pageByKey('calendario-espiritual')!.path} empty="Nada para hoje" emptyWeek="Nada nesta semana" emptyMonth="Nada neste mês" ornament="moon" />
        {!area && <WeekConnection data={data} />}
        <YearShelf wide={area !== 'bruxaria'} books={books.map((b) => b.item.id)} to={pageByKey(area ? `${area}-biblioteca` : 'biblioteca-espiritual')!.path} />
        <MoonToday />
        <Studying area={area} data={data} />
        {!area && <CardToStudy data={data} />}
        {!area && <LastDream data={data} />}
        {!area && <Dates data={data} />}
        <LastPages area={area} data={data} />
        {area !== 'pombagira' && <ToBuy wide={!area} />}
      </div>
      <Shelf area={area} />
    </>
  )
}

/* ---------- Os blocos ---------- */

function MoonToday() {
  const [open, setOpen] = useState(false)
  const now = new Date()
  const moon = moonInfo(now)
  const sign = moonSign(now)
  return (
    <Card icon="moon" label="Lua de hoje" title="Lua de hoje">
      <button type="button" className="spirit-moon" onClick={() => setOpen(true)} aria-label={`${moon.name}: abrir o painel da Lua`}>
        <MoonPhaseIcon phase={moon.phase} className="spirit-moon-icon" aria-hidden />
        <span className="flex min-w-0 flex-col gap-1 text-left">
          <b>{moon.name}</b>
          <span className="text-xs text-muted">
            {moon.waxing ? 'crescendo' : 'diminuindo'} · Lua em {sign.name} {sign.symbol}
          </span>
          <span className="text-xs">{moon.description}</span>
        </span>
      </button>
      <MoonDialog open={open} onOpenChange={setOpen} date={now} />
    </Card>
  )
}

/** Os livros de espiritualidade terminados neste ano, em pé na estante. */
function YearShelf({ books: ids, to, wide }: { wide?: boolean; books: string[]; to: string }) {
  const year = todayISO().slice(0, 4)
  const peek = usePeek((s) => s.open)
  const all = useCollection('books').data ?? EMPTY
  const read = all.filter((b) => ids.includes(b.id) && (b.finishedOn?.startsWith(year) || (b.readLog ?? []).some((r) => r.date?.startsWith(year)))).sort((a, b) => (a.finishedOn ?? '').localeCompare(b.finishedOn ?? ''))
  return (
    <Card className={wide ? 'is-two' : undefined} icon="library" label="Minha estante do ano" title="Minha estante do ano" action={{ label: 'Ver tudo', to }}>
      <p className="m-0 mb-2 text-sm text-muted">{read.length ? `${plural(read.length, 'livro lido', 'livros lidos')} em ${year}` : `Os livros que você terminar em ${year} ficam em pé aqui.`}</p>
      {read.length > 0 && <MiniShelf books={read} scale={6} label={`Lidos em ${year}`} onOpen={(b) => peek({ tipo: 'livro', id: b.id })} />}
    </Card>
  )
}

/** Os últimos sete dias e em quais houve conexão (vela ou prática feita). */
function useConnectionWeek(data: SpiritData) {
  const today = todayISO()
  const free = useCollection('spiritual_connections').data ?? EMPTY
  const has = new Set([...free.filter((c) => !c.deletedAt).map((c) => c.date), ...data.records.filter((r) => r.kind === 'realizacao' && r.done && r.date).map((r) => r.date!)])
  const week = Array.from({ length: 7 }, (_, i) => addDaysISO(today, i - 6))
  const n = week.filter((d) => has.has(d)).length
  return { has, week, n }
}

function WeekConnection({ data }: { data: SpiritData }) {
  const today = todayISO()
  const insert = useInsert('spiritual_connections')
  const { has, week, n } = useConnectionWeek(data)
  const light = () => {
    insert.mutate({ type: 'Momento de conexão', title: null, notes: null, date: today, time: formatTime(new Date()), durationMinutes: null, extraNotes: null })
    toast({ message: 'A vela acendeu. O momento ficou na linha do tempo.' })
  }
  return (
    <Card icon="flame" label="Conexão da semana" title={<>Conexão da semana <span className="card-count">{plural(n, 'dia', 'dias')}</span></>} action={{ label: 'Ver tudo', to: pageByKey('conexao-espiritual')!.path }}>
      <WeekCandles week={week} has={has} />
      <Button size="sm" className="mt-3" onClick={light}>
        <Flame aria-hidden /> Registrar conexão
      </Button>
    </Card>
  )
}

/** O que está em andamento nos livros, por capítulo, e nas cartas. */
function Studying({ area, data }: { area?: SpiritArea; data: SpiritData }) {
  const navigate = useNavigate()
  const groups = new Map<string, { title: string; sub: string; to: SpiritNode; done: number; all: number }>()
  for (const n of data.nodes) {
    if (n.study !== 'em_andamento' || (area && areaOfBook(n.book) !== area)) continue
    const top = pathOf(n, data.byId)[0] ?? n
    if (groups.has(top.id)) continue
    const under = subtree(top.id, data.kids)
    const xs = under.length ? under : [top]
    groups.set(top.id, { title: top.title, sub: AREA_NAME[areaOfBook(n.book) ?? ''] ?? bookLabel(n.book), to: under.length ? n : top, done: xs.filter((x) => x.study === 'estudado').length, all: xs.length })
  }
  const list = [...groups.values()].slice(0, 4)
  return (
    <Card icon="graduation-cap" label="Estudando agora" title="Estudando agora" action={{ label: 'Ver tudo', to: pageByKey(area ? `${area}-estudos` : 'bruxaria-estudos')!.path }}>
      {list.length ? (
        <ul className="sp-study">
          {list.map((g) => (
            <li key={g.to.id}>
              <button type="button" onClick={() => void navigate(nodeRoute(g.to) as never)}>
                <b>{g.title}</b> <small>{g.sub} · {g.done} de {g.all}</small>
                <i>
                  <span style={{ width: `${Math.max(4, (g.done / g.all) * 100)}%` }} />
                </i>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">Marque um tópico como “Estudando” e ele aparece aqui.</p>
      )}
    </Card>
  )
}

/** A carta que ela está estudando ou, se não houver, uma das que faltam, diferente a cada dia. */
function CardToStudy({ data }: { data: SpiritData }) {
  const navigate = useNavigate()
  const cards = data.cards('taro').filter((c) => c.image || cardArt(c))
  const doing = cards.filter((c) => c.study === 'em_andamento')
  const from = doing.length ? doing : cards.filter((c) => c.study !== 'estudado')
  const c = from[Math.floor(Date.parse(todayISO()) / 86_400_000) % (from.length || 1)]
  if (!c) return null
  return (
    <Card icon="wand-sparkles" label="Carta para estudar" title="Carta para estudar">
      <div className="sp-card1">
        <CardImg n={c} />
        <span>
          <b>{c.title}</b>
          {c.summary && <small>{c.summary}</small>}
          <Button size="sm" variant="secondary" onClick={() => void navigate(nodeRoute(c) as never)}>
            Abrir a folha
          </Button>
        </span>
      </div>
    </Card>
  )
}

function LastDream({ data }: { data: SpiritData }) {
  const navigate = useNavigate()
  const r = data.records.filter((x) => x.kind === 'sonho').sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.createdAt.localeCompare(a.createdAt))[0]
  return (
    <Card icon="cloud-moon" label="Último sonho" title="Último sonho" action={{ label: 'Caderno', to: pageByKey('sonhos')!.path }}>
      {r ? (
        <button type="button" className="sp-dream1" onClick={() => void navigate(recordRoute(r, data.byId) as never)}>
          <span>{r.photos[0] && r.data.imagem !== 'desenho' ? <Photo src={r.photos[0]} alt="" className="dream-art" /> : <DreamArt items={drawingOf(r)} color={dreamColor(r.id)} />}</span>
          <b>{r.title || 'Sonho sem título'}</b>
          {r.date && <small>{dateFriendly(r.date)}</small>}
        </button>
      ) : (
        <p className="m-0 text-sm text-muted">O último sonho que você escrever aparece aqui.</p>
      )}
    </Card>
  )
}

function Dates({ data }: { data: SpiritData }) {
  const today = todayISO()
  const events = useCollection('events').data ?? EMPTY
  const limit = addDaysISO(today, 45)
  const y = Number(today.slice(0, 4))
  const list = [
    ...upcomingPhases(new Date()).map((p) => ({ key: `lua-${p.name}`, date: toISODateInTZ(p.at), title: p.name, sub: `às ${formatTime(p.at)}` })),
    ...[y, y + 1].flatMap((k) => celebrationsOf(data.nodes, k)).filter((c) => c.date && c.date >= today && c.date <= limit).map((c) => ({ key: `${c.node.id}-${c.date}`, date: c.date!, title: c.node.title, sub: celebMeta(c.node).group === 'esba' ? 'Esbá' : 'Sabá' })),
    ...events.filter((e) => !e.deletedAt && e.pillar === 'espiritualidade' && e.date >= today && e.date <= limit).map((e) => ({ key: e.id, date: e.date, title: e.title, sub: e.startTime ? `às ${e.startTime}` : 'dia todo' })),
  ].sort((a, b) => a.date.localeCompare(b.date))
  return (
    <Card icon="calendar-days" label="Próximas datas" title="Próximas datas" action={{ label: 'Ver tudo', to: pageByKey('calendario-espiritual')!.path }}>
      <ul className="sp-lines">
        {list.slice(0, 6).map((d) => (
          <li key={d.key}>
            <span>{d.title}</span>
            <small>
              {dateWithWeekday(d.date)} · {d.sub}
            </small>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function LastPages({ area, data }: { area?: SpiritArea; data: SpiritData }) {
  const navigate = useNavigate()
  const list = data.nodes
    .filter((n) => BOOKS.some((b) => b.book === n.book && (!area || b.area === area)) && n.kind !== 'livro' && n.kind !== 'modelo' && Date.parse(n.updatedAt) - Date.parse(n.createdAt) > 1000)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 6)
  return (
    <Card icon="feather" label="Últimas páginas escritas" title="Últimas páginas escritas">
      {list.length ? (
        <ul className="sp-lines">
          {list.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => void navigate(nodeRoute(n) as never)}>
                <span>{n.title}</span>
                <small>{BOOKS.find((b) => b.book === n.book)?.short}{area ? '' : ` · ${AREA_NAME[areaOfBook(n.book) ?? '']}`}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">
          <Moon className="mr-1 inline h-4 w-4" aria-hidden />O que você escrever nos livros aparece aqui.
        </p>
      )}
    </Card>
  )
}
