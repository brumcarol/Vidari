import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, Moon, Plus, Sun, X } from 'lucide-react'
import * as RD from '@radix-ui/react-dialog'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import type { SpiritNode } from '@/domain/entities'
import { meaningOf, textOf } from '@/domain/sheet'
import { celebMeta, celebrationsOf, nodeRoute } from '@/domain/spirit'
import { todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { ViewTabs } from '../common/PageViews'
import { PillMenu } from '../common/PillMenu'
import { BinderPager, SwapImage } from './Binder'
import { BookLinks, CelebrationSheet, dayOf, kindOf, leftFor, TABS, type SheetTab } from './CelebrationSheet'
import { CapLinksFor } from './CapLinksFor'
import { useSpirit, useSpiritActions, useSpiritSearch } from './data'
import { NodeView } from './NodeView'
import { Scene } from './scenes'
import { Loading, WRAP } from './ui'

const PARTS = [{ id: 'tudo', label: 'Tudo' }, { id: 'sabas', label: 'Sabás', icon: Sun }, { id: 'esbas', label: 'Esbás', icon: Moon }]
type Cel = { node: SpiritNode; date: string | null; year: number }

/** Cada Sabá e Esbá na próxima vez em que acontece. */
function comingOf(nodes: SpiritNode[], today: string): Cel[] {
  const year = Number(today.slice(0, 4))
  const at = (y: number): Cel[] => celebrationsOf(nodes, y).map((c) => ({ ...c, year: y }))
  return [...at(year), ...at(year + 1)].filter((c, _, all) => (c.date ? c.date >= today : c.year === year) && !all.some((x) => x.node.id === c.node.id && x.year < c.year && x.date && x.date >= today)).sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'))
}
const nextOf = (coming: Cel[]) => (['esba', 'saba'] as const).map((g) => coming.find((c) => c.date && (celebMeta(c.node).group ?? 'saba') === g)).filter((c): c is Cel => !!c).sort((a, b) => a.date!.localeCompare(b.date!))

/** O próximo Esbá e o próximo Sabá, em cena grande. Também na inicial de Espiritualidade e de Bruxaria. */
export function NextDates({ data, only }: { data: ReturnType<typeof useSpirit>; only?: 'saba' | 'esba' }) {
  const navigate = useNavigate()
  const [mini, setMini] = useState<Cel | null>(null)
  const next = nextOf(comingOf(data.nodes, todayISO())).filter((c) => !only || (celebMeta(c.node).group ?? 'saba') === only)
  if (!next.length) return null
  return (
    <>
      <section className="nexts" aria-label="As próximas datas">
        {next.map((c) => (
          <button key={c.node.id} type="button" className="cel is-wide" onClick={() => setMini(c)}>
            <Scene n={c.node} />
            <small>
              Próximo {kindOf(c.node)} · {leftFor(c.date)}
            </small>
            <b>{c.node.title}</b>
            <small>{dayOf(c.date!, true)}</small>
          </button>
        ))}
      </section>
      {mini && <MiniCelebration c={mini} data={data} onClose={() => setMini(null)} onOpen={() => void navigate(nodeRoute(mini.node) as never)} />}
    </>
  )
}

/** Roda do Ano: os Sabás e os Esbás na ordem em que chegam, calculados para o Hemisfério Sul. */
export function YearPage() {
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const [search, go] = useSpiritSearch()
  const navigate = useNavigate()
  const today = todayISO()
  const thisYear = Number(today.slice(0, 4))
  const part = PARTS.find((p) => p.id === search.parte)?.id ?? 'tudo'
  const [mini, setMini] = useState<Cel | null>(null)
  const base = { ...(search.parte ? { parte: search.parte } : {}), ...(search.ano ? { ano: search.ano } : {}) }

  const at = (year: number): Cel[] => celebrationsOf(data.nodes, year).map((c) => ({ ...c, year }))
  // sem ano escolhido: cada uma na próxima vez em que acontece
  const coming = comingOf(data.nodes, today)
  const all = search.ano ? at(search.ano) : coming
  const list = all.filter((c) => part === 'tudo' || (celebMeta(c.node).group ?? 'saba') === (part === 'esbas' ? 'esba' : 'saba'))

  const rec = search.r ? data.records.find((r) => r.id === search.r) : undefined
  const cur = search.p ? data.byId.get(search.p) : undefined
  const curYear = rec?.year ?? search.ano ?? coming.find((c) => c.node.id === cur?.id)?.year ?? thisYear
  const top = () => window.scrollTo({ top: 0 })
  const open = (n: SpiritNode, ano?: number) => (n.book === 'ano' ? (go({ ...(search.parte ? { parte: search.parte } : {}), p: n.id, ...(ano ? { ano } : {}) }), top()) : void navigate(nodeRoute(n) as never))
  const add = () => {
    const group = part === 'esbas' ? 'esba' : 'saba'
    open({ id: actions.add({ book: 'ano', kind: 'celebracao', title: group === 'saba' ? 'Nova celebração' : 'Nova Lua', position: 900 + data.nodes.length, meta: { group } }), book: 'ano' } as SpiritNode)
  }

  const page = pageByKey('rota-do-ano')!
  if (cur && !data.loading) {
    const i = all.findIndex((c) => c.node.id === cur.id)
    return (
      <>
        <PageHeader page={page} />
        <div className={WRAP}>
          {search.v === 'pagina' ? (
            <div className="sp-paper">
              <button type="button" className="sb-back is-dark" onClick={() => go({ ...base, p: cur.id })}>
                <ArrowLeft aria-hidden /> Voltar à folha
              </button>
              <NodeView key={cur.id} n={cur} data={data} actions={actions} onOpen={open} onGone={() => go(base)} recordId={search.r} onRecord={(r) => go({ ...base, p: cur.id, v: 'pagina', ...(r ? { r } : {}) })} />
            </div>
          ) : (
            <CapLinksFor data={data} book="bruxaria-grimorio" id={cur.id} onOpen={(n) => void navigate(nodeRoute(n) as never)}>
            <CelebrationSheet
              n={cur}
              year={curYear}
              data={data}
              actions={actions}
              tab={(TABS.find((t) => t.id === search.v)?.id ?? 'significado') as SheetTab}
              onTab={(v) => go({ ...base, p: cur.id, ano: curYear, v }, true)}
              onBack={() => go(search.parte ? { parte: search.parte } : {})}
              onYear={(ano) => go({ ...base, p: cur.id, ano, v: 'plano' })}
              onFull={() => (go({ ...base, p: cur.id, v: 'pagina' }), top())}
              foot={<BinderPager i={i} total={all.length} onGo={(k) => open(all[k]!.node, search.ano ? search.ano : all[k]!.year)} />}
            />
            </CapLinksFor>
          )}
        </div>
      </>
    )
  }
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        {data.loading ? (
          <Loading data={data} />
        ) : (
          <>
            <NextDates data={data} />
            <div className="page-toolbar">
              <ViewTabs label="Partes da Roda do Ano" options={PARTS as never} enabled={PARTS.map((p) => p.id)} value={part} onChange={(p) => go({ ...(search.ano ? { ano: search.ano } : {}), ...(p === 'tudo' ? {} : { parte: p }) })} />
              <span className="ml-auto flex items-center gap-2">
                <PillMenu label="Próximas datas" neutral="" value={search.ano ? String(search.ano) : ''} onChange={(v) => go({ ...(search.parte ? { parte: search.parte } : {}), ...(v ? { ano: Number(v) } : {}) })} options={[{ value: '', label: 'Próximas datas' }, ...Array.from({ length: 5 }, (_, i) => String(thisYear + 2 - i)).map((y) => ({ value: y, label: y }))]} />
                <Button size="sm" onClick={add}>
                  <Plus aria-hidden /> Data
                </Button>
              </span>
            </div>
            <ul className="cels" aria-label="Sabás e Esbás">
              {list.map((c) => (
                <li key={c.node.id}>
                  <button type="button" className="cel" onClick={() => setMini(c)}>
                    <Scene n={c.node} />
                    <b>{c.node.title}</b>
                    <small>{[c.date ? dayOf(c.date) : 'escolha a data', kindOf(c.node)].join(' · ')}</small>
                  </button>
                  <SwapImage name={c.node.title} own={!!c.node.image} onChange={(image) => actions.patch(c.node, { image })} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {mini && <MiniCelebration c={{ ...mini, node: data.byId.get(mini.node.id) ?? mini.node }} data={data} onClose={() => setMini(null)} onOpen={() => (setMini(null), open(mini.node, search.ano ? mini.year : undefined))} />}
    </>
  )
}

/** A paginazinha: o desenho, o significado e o Deus e a Deusa; o resto fica na folha. */
function MiniCelebration({ c, data, onClose, onOpen }: { c: Cel; data: ReturnType<typeof useSpirit>; onClose: () => void; onOpen: () => void }) {
  const blocks = meaningOf(c.node)
  const gods = [textOf(blocks, 'deus'), textOf(blocks, 'deusa')].filter(Boolean)
  const caps = blocks.filter((b) => b.kind === 'caps' && b.items?.length).slice(0, 3)
  return (
    <RD.Root open onOpenChange={(o) => !o && onClose()}>
      <RD.Portal>
        <RD.Overlay className="dialog-overlay" />
        <RD.Content className="cel-mini" aria-describedby={undefined}>
          <div className="cel is-top">
            <Scene n={c.node} />
            <small>{[kindOf(c.node), c.date && dayOf(c.date), leftFor(c.date)].filter(Boolean).join(' · ')}</small>
            <RD.Title asChild>
              <b>{c.node.title}</b>
            </RD.Title>
            <RD.Close className="cel-x" aria-label="Fechar">
              <X aria-hidden />
            </RD.Close>
          </div>
          <div className="cel-mini-in">
            {c.node.summary && <p>{c.node.summary}</p>}
            {gods.length > 0 && (
              <>
                <h3>O Deus e a Deusa</h3>
                <p>{gods.join(' ')}</p>
              </>
            )}
            {!c.node.summary && !gods.length && (caps.length ? caps.map((b) => <p key={b.id}><b>{b.title}:</b> {b.items!.map((x) => x.t).join(', ')}</p>) : <p className="text-muted">O significado que você escrever na folha aparece aqui.</p>)}
            <BookLinks n={c.node} data={data} />
          </div>
          <div className="cel-mini-ft">
            <Button size="sm" variant="ghost" onClick={onClose}>
              Fechar
            </Button>
            <Button size="sm" onClick={onOpen}>
              Abrir a folha <ArrowRight aria-hidden />
            </Button>
          </div>
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}
