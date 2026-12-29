import { useMemo, useState, type ReactNode } from 'react'
import * as RD from '@radix-ui/react-dialog'
import * as Popover from '@radix-ui/react-popover'
import { useNavigate } from '@tanstack/react-router'
import { BookOpen, Flame, NotebookTabs, Sparkles, X } from 'lucide-react'
import { Button } from '@/design-system/components'
import { candleLeaves, goodToday, leavesOfDate, weekdayName } from '@/domain/altar'
import type { SpiritNode, SpiritRecord } from '@/domain/entities'
import { useSpiritualForDay } from '@/domain/day'
import { AREA_NAME, celebMeta, celebrationsOf, isWritten, nodeRoute, pathOf, recordRoute } from '@/domain/spirit'
import { BOOKS, DECK_BOOKS, DECK_GRIMOIRES } from '@/domain/spirit-catalog'
import { formatLongDate, todayISO, toISODateInTZ } from '@/lib/format'
import { moonInfo, upcomingPhases } from '@/lib/moon'
import { cn } from '@/lib/cn'
import { SkyScene } from '../dashboard/SkyScene'
import { useSkyNow } from '../dashboard/useSkyNow'
import { MoonDialog } from '../moon/MoonDialog'
import { useAltar } from '../spirituality/altarState'
import { CandleArt, MoonPic } from './AltarParts'
import { CardArt, iconOf } from './BookSheet'
import { CardImg } from './CardImg'
import { useSpirit } from './data'
import { Scene } from './scenes'
import { Glyph } from './ui'

const PHASE_AT: Record<string, number> = { 'Lua nova': 0, 'Quarto crescente': 0.25, 'Lua cheia': 0.5, 'Quarto minguante': 0.75 }
const when = (iso: string, today: string) => {
  const n = Math.round((Date.parse(iso) - Date.parse(today)) / 86_400_000)
  const d = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(new Date(`${iso}T12:00:00Z`)).replace(/^1 /, '1º ')
  return `${d}, ${n > 1 ? `faltam ${n} dias` : n === 1 ? 'é amanhã' : 'é hoje'}`
}
const DOORS = {
  Grimório: [...BOOKS.filter((b) => b.part === 'grimorio'), ...Object.values(DECK_GRIMOIRES)],
  'Livro das Sombras': [...BOOKS.filter((b) => b.part === 'sombras'), ...Object.values(DECK_BOOKS)],
}

function Tile({ pic, moon, over, name, sub, onClick }: { pic: ReactNode; moon?: boolean; over: string; name: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" className="alt-card" onClick={onClick}>
      <span className={cn('alt-pic', moon && 'is-moon')} aria-hidden>{pic}</span>
      <span className="alt-tx">
        <small>{over}</small>
        <b>{name}</b>
        <small>{sub}</small>
      </span>
    </button>
  )
}

/** Altar de hoje (29/12, prévia aprovada): a paisagem de perto, a Lua e as próximas datas, as folhas boas para hoje e o que já foi feito. */
export default function AltarDialog() {
  const { close, openVela } = useAltar()
  const data = useSpirit()
  const navigate = useNavigate()
  const [now] = useState(() => new Date())
  const sky = useSkyNow(now)
  const [moonOpen, setMoonOpen] = useState(false)
  const today = todayISO()
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay()
  const moon = moonInfo(now)
  const { items: moments } = useSpiritualForDay(today)
  const go = (r: { to: string; search?: object; hash?: string }) => (close(), void navigate(r as never))
  const coming = useMemo(() => {
    const y = Number(today.slice(0, 4))
    const all = [...celebrationsOf(data.nodes, y), ...celebrationsOf(data.nodes, y + 1)].filter((c) => c.date && c.date >= today)
    const isEsba = (n: SpiritNode) => celebMeta(n).group === 'esba'
    const p = upcomingPhases(now)[0]
    return [
      ...(p ? [{ over: 'Próxima Lua', name: p.name as string, date: toISODateInTZ(p.at), phase: PHASE_AT[p.name], node: undefined as SpiritNode | undefined }] : []),
      ...([['Próximo Sabá', all.find((c) => !isEsba(c.node))], ['Próximo Esbá', all.find((c) => isEsba(c.node))]] as const).flatMap(([over, c]) => (c ? [{ over, name: c.node.title, date: c.date!, phase: undefined, node: c.node as SpiritNode | undefined }] : [])),
    ].sort((a, b) => a.date.localeCompare(b.date))
  }, [data.nodes, today, now])
  const mine = useMemo(() => new Set(candleLeaves(data.nodes).map((n) => n.id)), [data.nodes])
  /** boas para hoje: as da data (se for Sabá ou Esbá), depois as que combinam com a Lua e com o dia da semana */
  const good = useMemo(() => {
    const year = Number(today.slice(0, 4))
    const why = new Map<string, string[]>()
    for (const c of celebrationsOf(data.nodes, year).filter((x) => x.date === today)) for (const n of leavesOfDate(c.node, data.nodes, data.records, year)) why.set(n.id, [...(why.get(n.id) ?? []), c.node.title])
    const dated = new Set(why.keys())
    for (const n of data.nodes.filter((x) => mine.has(x.id) || (x.book.endsWith('-grimorio') && (x.kind === 'pagina' || x.kind === 'ficha') && isWritten(x)))) {
      const w = goodToday(n, moon.name, weekday, n.propertyIds.flatMap((id) => data.byId.get(id)?.title ?? []))
      if (w.length) why.set(n.id, [...(why.get(n.id) ?? []), ...w])
    }
    const score = (x: { n: SpiritNode; why: string[] }) => (dated.has(x.n.id) ? 10 : 0) + x.why.length + (mine.has(x.n.id) ? 0.5 : 0)
    return [...why].flatMap(([id, w]) => (data.byId.has(id) ? [{ n: data.byId.get(id)!, why: [...new Set(w)] }] : [])).sort((a, b) => score(b) - score(a)).slice(0, 8)
  }, [data.nodes, data.records, data.byId, mine, moon.name, weekday, today])
  const done = [
    ...data.records.filter((r) => r.date === today && (r.kind === 'tiragem' || (r.done && (r.kind === 'realizacao' || r.kind === 'ano')))).map((r) => ({ id: r.id, time: r.time ?? '', r: r as SpiritRecord | undefined, name: r.title, sub: '' })),
    ...moments.filter((m) => !m.deletedAt).map((m) => ({ id: m.id, time: m.time ?? '', r: undefined as SpiritRecord | undefined, name: m.title || m.type, sub: 'Conexão espiritual' })),
  ].sort((a, b) => a.time.localeCompare(b.time))
  const n = sky.practices
  const lit = Math.min(5, 2 + n)
  return (
    <RD.Root open onOpenChange={(o) => !o && close()}>
      <RD.Portal>
        <RD.Overlay className="dialog-overlay" />
        <RD.Content className="dialog-content altar-page" aria-describedby={undefined}>
          <header className="alt-top">
            <SkyScene {...sky} close />
            <RD.Close className="alt-x" aria-label="Fechar">
              <X aria-hidden />
            </RD.Close>
            <div className="alt-head">
              <div>
                <small>{formatLongDate(now)}</small>
                <RD.Title>Altar de hoje</RD.Title>
              </div>
              <div className="alt-lit">
                <span aria-hidden>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= lit ? 'is-on' : undefined} />)}</span>
                <small>{n ? `${n} ${n === 1 ? 'prática hoje' : 'práticas hoje'}` : 'Cada prática acende uma vela'}</small>
              </div>
            </div>
          </header>
          <div className="alt-body">
            <div className="alt-tiles">
              <Tile moon pic={<MoonPic phase={moon.phase} />} over="Lua de hoje" name={moon.name} sub={weekdayName(weekday)} onClick={() => setMoonOpen(true)} />
              {coming.map((c) => (
                <Tile key={c.over} moon={!c.node} pic={c.node ? <Scene n={c.node} /> : <MoonPic phase={c.phase ?? 0} />} over={c.over} name={c.name} sub={when(c.date, today)} onClick={() => (c.node ? go(nodeRoute(c.node)) : setMoonOpen(true))} />
              ))}
            </div>
            <section aria-label="Boas para hoje">
              <div className="alt-h">
                <h3>Boas para hoje</h3>
                <span className="alt-doors">
                  {Object.entries(DOORS).map(([label, books]) => (
                    <Popover.Root key={label}>
                      <Popover.Trigger className="alt-door">
                        <BookOpen aria-hidden /> {label}
                      </Popover.Trigger>
                      <Popover.Portal>
                        <Popover.Content align="end" sideOffset={6} collisionPadding={10} className="pill-menu-list" aria-label={label}>
                          {books.map((b) => (
                            <button key={b.path} type="button" onClick={() => go({ to: b.path })}>
                              <span>{AREA_NAME[b.area]}</span>
                            </button>
                          ))}
                        </Popover.Content>
                      </Popover.Portal>
                    </Popover.Root>
                  ))}
                </span>
              </div>
              {good.length ? (
                <div className="alt-leaves">
                  {good.map(({ n: f, why }) => (
                    <button key={f.id} type="button" onClick={() => (mine.has(f.id) ? openVela({ nodeId: f.id }) : go(nodeRoute(f)))}>
                      <CardArt n={f} />
                      <span>
                        <b>
                          <Glyph name={iconOf(f)} /> {f.title}
                        </b>
                        <small>{pathOf(f, data.byId).at(-1)?.title}</small>
                        <small className="alt-why">{why.join(' · ')}</small>
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="alt-none">Nada ligado a esta Lua, a este dia ou a uma data de hoje ainda. A Lua e os dias se marcam nas propriedades de cada folha.</p>
              )}
            </section>
            <section aria-label="Feito hoje">
              <div className="alt-h">
                <h3>Feito hoje</h3>
                {done.length > 0 && <small>{done.length}</small>}
              </div>
              {done.length ? (
                <div className="alt-tiles">
                  {done.map((d) => {
                    const node = d.r?.nodeId ? data.byId.get(d.r.nodeId) : undefined
                    const cards = (d.r?.cards ?? []).flatMap((c) => data.byId.get(c.cardId ?? '') ?? []).slice(0, 3)
                    return (
                      <Tile
                        key={d.id}
                        pic={cards.length ? <span className="alt-fan">{cards.map((c, i) => <CardImg key={i} n={c} />)}</span> : node ? <CardArt n={node} /> : <CandleArt />}
                        over={d.time || 'Hoje'}
                        name={d.name || node?.title || 'Tiragem'}
                        sub={d.sub || (d.r?.kind === 'tiragem' ? 'Tiragem' : (node && pathOf(node, data.byId).at(-1)?.title) || 'Prática')}
                        onClick={() => go(d.r ? recordRoute(d.r, data.byId) : { to: '/pilares/espiritualidade/conexao-espiritual' })}
                      />
                    )
                  })}
                </div>
              ) : (
                <p className="alt-none">Nada ainda. Escolha uma prática e a vela acende no altar.</p>
              )}
            </section>
            <div className="alt-acts">
              <Button onClick={() => openVela()}>
                <Flame aria-hidden /> Acender a vela
              </Button>
              <Button variant="secondary" onClick={() => openVela({ tab: 'momento' })}>
                <Sparkles aria-hidden /> Só um momento de conexão
              </Button>
              <Button variant="secondary" onClick={() => go({ to: '/pilares/espiritualidade/conexao-espiritual', hash: 'caderno' })}>
                <NotebookTabs aria-hidden /> Caderno
              </Button>
            </div>
          </div>
          <MoonDialog open={moonOpen} onOpenChange={setMoonOpen} date={now} />
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}
