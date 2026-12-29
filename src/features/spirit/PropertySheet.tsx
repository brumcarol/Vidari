import { useState, type CSSProperties } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ArrowUpRight, BookOpen, MoonStar, Pencil, Plus, Repeat, X } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { hasIcon, Icon } from '@/design-system/icons/Icon'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { lightMoon, MOON4, moon4, PHASE4 } from '@/domain/dreams'
import type { SpiritNode } from '@/domain/entities'
import { aboutOf, linkedMatches, lookOf, matchesOf, momentOf, newMatch, newMatchGroup, sameName, type Match, type MatchGroup, type Moment } from '@/domain/property'
import { colorOfWord } from '@/domain/sheet'
import { AREA_NAME, areaOfBook, leafOf, nodeRoute, pathOf } from '@/domain/spirit'
import { bookInfo } from '@/domain/spirit-catalog'
import { MOON_PHASE_NAMES } from '@/lib/moon'
import { RoutineDialog, type RoutineDraft } from '../routine/RoutineDialog'
import { Photo } from '../explore/PhotoField'
import { Binder, BinderPager, SheetBlocks, SwapImage } from './Binder'
import type { SpiritActions, SpiritData } from './data'
import { NodeDialog } from './NodeView'
import { AutoText, FavHeart, Glyph } from './ui'

export type Area = 'bruxaria' | 'pombagira'
const DAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const HOURS: [string, string][] = [['Manhã', 'sunrise'], ['Tarde', 'sun'], ['Noite', 'moon'], ['Madrugada', 'sparkles']]

/** O que se liga a uma propriedade (ou a um tipo), nos dois livros ou só nos de uma tradição. */
export function linkedTo(n: SpiritNode, data: SpiritData, area?: Area) {
  const all = data.nodes.filter((x) => (x.propertyIds.includes(n.id) || x.typeId === n.id) && x.kind !== 'capitulo' && x.kind !== 'modelo' && (!area || areaOfBook(x.book) === area))
  return { shadows: all.filter((x) => x.kind === 'pratica' || bookInfo(x.book)?.part === 'sombras'), grimoire: all.filter((x) => x.kind !== 'pratica' && bookInfo(x.book)?.part !== 'sombras') }
}

export const PropertyMark = ({ n, className }: { n: SpiritNode; className: string }) => {
  const { icon, color } = lookOf(n)
  return (
    <span className={className} style={{ '--c': color } as CSSProperties}>
      {n.image ? <Photo src={n.image} alt="" /> : hasIcon(icon) ? <Icon name={icon} aria-hidden /> : <Glyph name={icon} />}
    </span>
  )
}

type SheetTab = 'sobre' | 'sombras' | 'correspondencias'

export function PropertySheet({ n, list, area, data, actions, tab: raw, onTab, onOpen, onBack }: { n: SpiritNode; list: SpiritNode[]; area?: Area; data: SpiritData; actions: SpiritActions; tab?: string; onTab: (t: string) => void; onOpen: (n: SpiritNode) => void; onBack: () => void }) {
  const navigate = useNavigate()
  const prop = n.kind === 'propriedade'
  const tabs: { id: SheetTab; label: string }[] = [{ id: 'sobre', label: 'Sobre' }, { id: 'sombras', label: 'Livro das Sombras' }, ...(prop ? [{ id: 'correspondencias' as const, label: 'Correspondências' }] : [])]
  const tab = tabs.find((t) => t.id === raw)?.id ?? 'sobre'
  const [edit, setEdit] = useState(false)
  const [routine, setRoutine] = useState<RoutineDraft | null>(null)
  const { shadows, grimoire } = linkedTo(n, data, area)
  const meta = (p: Record<string, unknown>) => actions.patch(n, { meta: { ...n.meta, ...p } })
  const to = (x: SpiritNode) => void navigate(nodeRoute(x) as never)
  const book = `${area ?? 'bruxaria'}`
  const time = data.nodes.find((x) => x.book === `${book}-grimorio` && x.kind === 'capitulo' && /tempo sagrado|fases da lua/i.test(x.title)) ?? data.nodes.find((x) => x.kind === 'capitulo' && /tempo sagrado/i.test(x.title))
  const m = momentOf(n)
  const setM = (p: Partial<Moment>) => meta({ momento: { ...m, ...p } })
  const flip = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x])
  const left = (
    <>
      <div className="prop-top">
        <PropertyMark n={n} className="prop-art" />
        <SwapImage name={n.title} own={!!n.image} onChange={(image) => actions.patch(n, { image })} />
      </div>
      <h1 className="bnd-title">
        <AutoText single label="Nome" value={n.title} max={300} onSave={(v) => v.trim() && actions.patch(n, { title: v.trim() })} />
      </h1>
      <p className="mt-1 text-sm text-muted">{area ? AREA_NAME[area] : 'Bruxaria e Pombagira'}</p>
      <AutoText className="bnd-sum" label="Descrição curta" placeholder="uma descrição curta" value={n.summary ?? ''} max={2000} onSave={(v) => actions.patch(n, { summary: v.trim() || null })} />
      <dl className="bnd-dl">
        <dt>No Livro das Sombras</dt>
        <dd>{shadows.length === 1 ? '1 prática' : `${shadows.length} práticas`}</dd>
        {prop && (
          <>
            <dt>No Grimório</dt>
            <dd>{grimoire.length === 1 ? '1 página' : `${grimoire.length} páginas`}</dd>
          </>
        )}
      </dl>
      <div className="bnd-links">
        {(area ? [area] : (['bruxaria', 'pombagira'] as const)).flatMap((a) => [
          <button key={`${a}g`} type="button" className="chip" onClick={() => {
            const leaf = leafOf(data.nodes, n, `${a}-grimorio`)
            void navigate((leaf ? nodeRoute(leaf) : { to: `/pilares/espiritualidade/${a}/grimorio` }) as never)
          }}>
            <BookOpen aria-hidden /> Grimório{area ? '' : ` de ${AREA_NAME[a]}`}
          </button>,
          ...(area
            ? [
                <button key={`${a}s`} type="button" className="chip" onClick={() => void navigate({ to: `/pilares/espiritualidade/${a}/livro-das-sombras` } as never)}>
                  <MoonStar aria-hidden /> Livro das Sombras
                </button>,
              ]
            : []),
        ])}
      </div>
    </>
  )
  return (
    <>
      <div className="bnd-top">
        <button type="button" className="chip" onClick={onBack}>
          <ArrowLeft aria-hidden /> Todas
        </button>
        <span className="ml-auto flex items-center gap-2">
          <button type="button" className="icon-btn" aria-label={`Editar ${n.title}`} onClick={() => setEdit(true)}>
            <Pencil aria-hidden />
          </button>
          <FavHeart on={n.favorite} label={n.title} onChange={(favorite) => actions.patch(n, { favorite })} />
        </span>
      </div>
      <Binder color={lookOf(n).color} label={n.title} left={left} tabs={tabs} tab={tab} onTab={onTab} foot={<BinderPager i={list.findIndex((x) => x.id === n.id)} total={list.length} onGo={(i) => onOpen(list[i]!)} />}>
        {tab === 'sobre' ? (
          <div className="card-page">
            {prop && (
              <section className="when" aria-label="O melhor momento">
                <h3>
                  <Icon name="moon" aria-hidden /> O melhor momento
                </h3>
                <div role="group" aria-label="Lua">
                  <small>Lua</small>
                  {MOON4.map((l) => (
                    <button key={l} type="button" className="chip" aria-pressed={m.lua.includes(l)} onClick={() => setM({ lua: flip(m.lua, l) })}>
                      <MoonPhaseIcon phase={lightMoon(PHASE4[l])} aria-hidden /> {l}
                    </button>
                  ))}
                </div>
                <div role="group" aria-label="Momento do dia">
                  <small>Momento do dia</small>
                  {HOURS.map(([h, ic]) => (
                    <button key={h} type="button" className="chip" aria-pressed={m.hora.includes(h)} onClick={() => setM({ hora: flip(m.hora, h) })}>
                      <Icon name={ic} aria-hidden /> {h}
                    </button>
                  ))}
                </div>
                <div role="group" aria-label="Dia da semana">
                  <small>Dia da semana</small>
                  {DAYS.map((d, i) => (
                    <button key={d} type="button" className="chip" aria-pressed={m.dias.includes(i)} onClick={() => setM({ dias: flip(m.dias, i) })}>
                      {d}
                    </button>
                  ))}
                </div>
                <p>
                  {time && (
                    <button type="button" className="link-btn" onClick={() => to(time)}>
                      Fases da Lua e dias, no Grimório <ArrowUpRight aria-hidden />
                    </button>
                  )}
                  <button type="button" className="link-btn" onClick={() => setRoutine({ title: n.title, frequency: 'semanal', spiritual: true, spiritArea: area ?? 'bruxaria', weekdays: m.dias, moonPhases: MOON_PHASE_NAMES.filter((x) => m.lua.includes(moon4(x))) })}>
                    <Repeat aria-hidden /> Criar uma rotina automática
                  </button>
                </p>
              </section>
            )}
            <SheetBlocks key={n.id} blocks={aboutOf(n)} kinds={['texto']} addLabel={{ texto: 'Pergunta' }} onChange={(sobre) => meta({ sobre })} />
          </div>
        ) : tab === 'sombras' ? (
          <Shadows n={n} area={area} list={shadows} data={data} actions={actions} onOpen={to} />
        ) : (
          <Matches n={n} fichas={grimoire} data={data} onOpen={to} onChange={(correspondencias) => meta({ correspondencias })} />
        )}
      </Binder>
      <NodeDialog n={edit ? n : null} data={data} actions={actions} onClose={() => (setEdit(false), !data.byId.has(n.id) && onBack())} />
      <RoutineDialog block={null} draft={routine} onOpenChange={(o) => !o && setRoutine(null)} />
    </>
  )
}

/** Todas as práticas ligadas, por tipo (ou, num tipo, por capítulo). */
function Shadows({ n, area, list, data, actions, onOpen }: { n: SpiritNode; area?: Area; list: SpiritNode[]; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void }) {
  const groups = new Map<string, { icon: string | null; xs: SpiritNode[] }>()
  for (const x of list) {
    const type = n.kind === 'tipo' ? pathOf(x, data.byId).at(-1) : data.byId.get(x.typeId ?? '')
    const k = type?.title ?? 'Práticas'
    groups.set(k, { icon: type ? lookOf(type).icon : null, xs: [...(groups.get(k)?.xs ?? []), x] })
  }
  const add = (a: Area) => onOpen({ id: actions.addInside(null, `${a}-sombras`, 'pratica', n.kind === 'tipo' ? `${n.title} (sem nome)` : 'Prática sem nome', n.kind === 'tipo' ? { typeId: n.id } : { propertyIds: [n.id] }), book: `${a}-sombras`, kind: 'pratica' } as SpiritNode)
  return (
    <div className="card-page">
      <p className="shb-hint">Tudo o que está ligado a {n.title} no Livro das Sombras.</p>
      {[...groups.entries()].map(([k, g]) => (
        <section key={k} aria-label={k}>
          <h3>
            {g.icon && hasIcon(g.icon) && <Icon name={g.icon} aria-hidden />} {k}
          </h3>
          <ul className="prop-rows">
            {g.xs.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => onOpen(x)}>
                  <b>{x.title}</b>
                  {!area && <small>{AREA_NAME[areaOfBook(x.book) ?? '']}</small>}
                  <ArrowUpRight aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!list.length && <p className="text-muted">Nenhuma prática ligada ainda.</p>}
      <div className="flex flex-wrap gap-2">
        {(area ? [area] : (['bruxaria', 'pombagira'] as const)).map((a) => (
          <button key={a} type="button" className="chip" onClick={() => add(a)}>
            <Plus aria-hidden /> Prática{area ? '' : ` de ${AREA_NAME[a]}`}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Cada coisa com a sua cor. O que tem página no Grimório abre a página; o que já está ligado lá entra sozinho. */
function Matches({ n, fichas, data, onOpen, onChange }: { n: SpiritNode; fichas: SpiritNode[]; data: SpiritData; onOpen: (n: SpiritNode) => void; onChange: (g: MatchGroup[]) => void }) {
  const groups = matchesOf(n)
  const [adding, setAdding] = useState(false)
  const auto = linkedMatches(groups, fichas.map((f) => ({ n: f, names: [data.byId.get(f.templateId ?? '')?.title ?? '', ...pathOf(f, data.byId).map((x) => x.title).reverse()].filter(Boolean) })))
  const titles = data.nodes.filter((x) => bookInfo(x.book) && (x.kind === 'ficha' || x.kind === 'pagina' || x.kind === 'pratica'))
  const put = (id: string, p: Partial<MatchGroup>) => onChange(groups.map((g) => (g.id === id ? { ...g, ...p } : g)))
  const loose = auto.filter((a) => !a.group)
  const chip = (x: Match, color: string, drop?: () => void) => {
    const node = x.node ? data.byId.get(x.node) : undefined
    const c = node?.color ?? x.color ?? colorOfWord(x.t) ?? color
    return (
      <span key={x.id} className="cap-chip is-color" style={{ '--c': c } as CSSProperties}>
        <i aria-hidden />
        {node ? (
          <button type="button" className="match-open" onClick={() => onOpen(node)}>
            {node.title} <ArrowUpRight aria-hidden />
          </button>
        ) : (
          x.t
        )}
        {drop && (
          <button type="button" aria-label={`Tirar ${x.t}`} onClick={drop}>
            <X aria-hidden />
          </button>
        )}
      </span>
    )
  }
  return (
    <div className="card-page">
      <p className="shb-hint">Cada coisa com a sua cor. O que tem página abre ao tocar.</p>
      {groups.map((g) => (
        <section key={g.id} className="sym" style={{ '--c': g.color } as CSSProperties} aria-label={g.title}>
          <span className="sym-i">{hasIcon(g.icon) && <Icon name={g.icon} aria-hidden />}</span>
          <div>
            <h3 className="dream-sym">
              <AutoText single className="shb-t" label={`Nome do grupo ${g.title}`} value={g.title} max={200} onSave={(v) => v.trim() && put(g.id, { title: v.trim() })} />
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar o grupo ${g.title}`} onClick={() => (onChange(groups.filter((x) => x.id !== g.id)), g.items.length && toast({ message: `“${g.title}” saiu.`, action: { label: 'Desfazer', onClick: () => onChange(groups) } }))}>
                <X aria-hidden />
              </button>
            </h3>
            <div className="caps">
              {g.items.map((x) => chip(x, g.color, () => put(g.id, { items: g.items.filter((y) => y.id !== x.id) })))}
              {auto.filter((a) => a.group === g.id).map((a) => chip({ id: a.n.id, t: a.n.title, node: a.n.id }, g.color))}
              <AddMatch label={g.title} titles={titles} onAdd={(t) => put(g.id, { items: [...g.items, ...t.split(',').map((x) => x.trim()).filter(Boolean).map((x) => newMatch(x, titles.find((y) => sameName(y.title, x))))] })} />
            </div>
          </div>
        </section>
      ))}
      {loose.length > 0 && (
        <section aria-label="Também no Grimório">
          <h3>Também no Grimório</h3>
          <div className="caps">{loose.map((a) => chip({ id: a.n.id, t: a.n.title, node: a.n.id }, lookOf(n).color))}</div>
        </section>
      )}
      {adding ? (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = String(new FormData(e.currentTarget).get('t') ?? ''); if (t.trim()) onChange([...groups, newMatchGroup(t, groups.length)]); setAdding(false) }}>
          <input autoFocus name="t" className="input input-sm" aria-label="Nome do novo grupo" maxLength={200} />
          <Button size="sm" type="submit">Pôr</Button>
        </form>
      ) : (
        <button type="button" className="chip" onClick={() => setAdding(true)}>
          <Plus aria-hidden /> Grupo
        </button>
      )}
    </div>
  )
}

function AddMatch({ label, titles, onAdd }: { label: string; titles: SpiritNode[]; onAdd: (t: string) => void }) {
  const [v, setV] = useState('')
  const id = `corr-${label.replace(/\W+/g, '-')}`
  const add = () => {
    if (v.trim()) onAdd(v)
    setV('')
  }
  return (
    <>
      <input className="pill-add" list={id} value={v} aria-label={`Acrescentar em ${label}`} placeholder="+ acrescentar" maxLength={200} onChange={(e) => setV(e.target.value)} onBlur={add} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
      <datalist id={id}>
        {titles.map((t) => (
          <option key={t.id} value={t.title} />
        ))}
      </datalist>
    </>
  )
}
