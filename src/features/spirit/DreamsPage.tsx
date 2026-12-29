import { useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowUpRight, BookOpen, ChevronDown, Images, ImageUp, Layers, Plus, Table2, Trash2, WandSparkles, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import { Icon } from '@/design-system/icons/Icon'
import { DRAW, drawFrom, drawingOf, DREAM_TYPES, dreamAsks, dreamColor, dreamSays, FEELINGS, filterDreams, newDream, NO_FILTER, saveAsks, saveSays, SHARP, symbolNode, typeOfDream, wordsOf, type DreamFilter } from '@/domain/dreams'
import type { SpiritNode, SpiritRecord } from '@/domain/entities'
import { nodeRoute } from '@/domain/spirit'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/format'
import { moonDay } from '@/lib/moon'
import { NotionTable, type NCol } from '../common/NotionTable'
import { PageHeader } from '../common/PageHeader'
import { ViewTabs } from '../common/PageViews'
import { PillMenu } from '../common/PillMenu'
import { SearchBox } from '../common/SearchBox'
import { Photo } from '../explore/PhotoField'
import { ToPoemButton } from '../links/ToPoem'
import { usePreference } from '../prefs/usePreference'
import { Binder, BinderPager, SheetBlocks, useImagePick } from './Binder'
import { useSpirit, useSpiritActions, useSpiritSearch, type SpiritActions, type SpiritData } from './data'
import { DreamArt } from './DreamArt'
import { AutoText, FavHeart, Loading, monthTitle, WRAP } from './ui'

const TABS = [{ id: 'sonho', label: 'O sonho' }, { id: 'significado', label: 'Significado' }, { id: 'diz', label: 'O que ele me diz' }] as const
type Tab = (typeof TABS)[number]['id']
const VIEWS = [{ id: 'caderno', label: 'Caderno', icon: BookOpen }, { id: 'capas', label: 'Capas', icon: Images }, { id: 'tabela', label: 'Tabela', icon: Table2 }]
const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const day = (iso?: string | null) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ de /g, ' ').replace('.', '') : 'sem data')
const name = (r: SpiritRecord) => r.title || 'Sonho sem título'

/** O caderno dos sonhos. Os significados moram no Grimório; aqui fica só o que foi sonhado. */
export function DreamsPage() {
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const [search, go] = useSpiritSearch()
  const view = usePreference('sonhos-visao', { view: 'caderno' })
  const [f, setF] = useState<DreamFilter>(NO_FILTER)
  const all = useMemo(() => data.records.filter((r) => r.kind === 'sonho').sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.createdAt.localeCompare(a.createdAt)), [data.records])
  const symbols = (r: SpiritRecord) => symbolsOf(r, data)
  const list = filterDreams(all, f, symbols)
  const cur = list.find((r) => r.id === search.r) ?? list[0]
  const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const pick = (k: keyof DreamFilter, label: string, options: { value: string; label: string }[]) => options.length > 0 && <PillMenu label={label} value={f[k]} neutral="" onChange={(v) => setF({ ...f, [k]: v })} options={[{ value: '', label: 'Todos' }, ...options]} />
  const same = (xs: string[]) => xs.map((x) => ({ value: x, label: x }))
  const open = (id: string, v?: string) => go({ r: id, ...(v ? { v } : {}) })
  const add = () => {
    const d = newDream(todayISO())
    actions.addRecord(d)
    setF(NO_FILTER)
    view.save({ view: 'caderno' })
    open(d.id!)
  }
  return (
    <>
      <PageHeader page={pageByKey('sonhos')!} />
      <div className={WRAP}>
        <div className="flex flex-wrap items-center gap-2">
          {all.length > 0 && (
            <>
              <ViewTabs label="Jeito de ver os sonhos" options={VIEWS as never} enabled={VIEWS.map((v) => v.id)} value={view.value.view} onChange={(v) => view.save({ view: v })} />
              {pick('ano', 'Ano', same(uniq(all.map((r) => (r.date ?? '').slice(0, 4)).filter(Boolean)).reverse()))}
              {pick('mes', 'Mês', MONTHS.map((label, i) => ({ value: String(i + 1).padStart(2, '0'), label })).filter((m) => all.some((r) => (r.date ?? '').slice(5, 7) === m.value)))}
              {pick('sentimento', 'Sentimento', same(uniq(all.flatMap((r) => wordsOf(r, 'emocoes')))))}
              {pick('simbolo', 'Símbolo', same(uniq(all.flatMap(symbols))))}
              {pick('tipo', 'Tipo', same(uniq(all.map(typeOfDream))))}
              {Object.values(f).some(Boolean) && (
                <button type="button" className="chip" onClick={() => setF(NO_FILTER)}>
                  <X aria-hidden /> Limpar
                </button>
              )}
            </>
          )}
          <span className="st-find">
            <SearchBox className="tb-search" label="Buscar nos sonhos" value={f.q} onChange={(q) => setF({ ...f, q })} />
            <Button onClick={add}>
              <Plus aria-hidden /> Sonho
            </Button>
          </span>
        </div>
        {data.loading ? (
          <Loading data={data} />
        ) : !list.length ? (
          <p className="item-empty">{all.length ? 'Nenhum sonho com esses filtros.' : 'O primeiro sonho entra em “+ Sonho”. Ele aparece também nos dois calendários.'}</p>
        ) : view.value.view === 'capas' ? (
          <ul className="dream-covers">
            {list.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => (view.save({ view: 'caderno' }), open(r.id))}>
                  <DreamPicture r={r} />
                  <b>{name(r)}</b>
                  <small>{day(r.date)}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : view.value.view === 'tabela' ? (
          <DreamTable list={list} symbols={symbols} onOpen={(r) => (view.save({ view: 'caderno' }), open(r.id))} />
        ) : (
          cur && (
            <div className="dreams" style={{ '--nc': dreamColor(cur.id) } as CSSProperties}>
              <Index list={list} cur={cur} onOpen={(r) => open(r.id, search.v)} />
              <DreamSheet key={cur.id} r={cur} all={all} data={data} actions={actions} tab={search.v} onTab={(v) => go({ r: cur.id, v }, true)} onOpen={(r) => open(r.id)} foot={<BinderPager i={list.indexOf(cur)} total={list.length} onGo={(i) => open(list[i]!.id, search.v)} />} onGone={() => go({})} />
            </div>
          )
        )}
      </div>
    </>
  )
}

/** Os símbolos do sonho: os que ela escreveu e as fichas do Grimório que ligou. */
function symbolsOf(r: SpiritRecord, data: SpiritData): string[] {
  return [...new Set([...wordsOf(r, 'simbolos'), ...r.nodeIds.map((id) => data.byId.get(id)?.title).filter((x): x is string => !!x)])]
}

const DreamPicture = ({ r }: { r: SpiritRecord }) => (r.photos[0] && r.data.imagem !== 'desenho' ? <Photo src={r.photos[0]} alt={`Imagem de ${name(r)}`} className="dream-art" /> : <DreamArt items={drawingOf(r)} color={dreamColor(r.id)} />)

/** O menuzinho à esquerda, por mês. No celular ele abre e fecha. */
function Index({ list, cur, onOpen }: { list: SpiritRecord[]; cur: SpiritRecord; onOpen: (r: SpiritRecord) => void }) {
  const [open, setOpen] = useState(false)
  let last = ''
  return (
    <nav className={cn('dream-idx', open && 'is-open')} aria-label="Sonhos">
      <button type="button" className="dream-idx-h" aria-expanded={open} onClick={() => setOpen(!open)}>
        <b>{list.length === 1 ? '1 sonho' : `${list.length} sonhos`}</b>
        <ChevronDown aria-hidden />
      </button>
      <ul>
        {list.map((r) => {
          const m = r.date ? monthTitle(r.date.slice(0, 7)) : 'Sem data'
          const head = m !== last
          last = m
          return (
            <li key={r.id}>
              {head && <h3>{m}</h3>}
              <button type="button" aria-current={r.id === cur.id || undefined} onClick={() => (onOpen(r), setOpen(false))}>
                {name(r)}
                <small>{day(r.date)}</small>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function DreamTable({ list, symbols, onOpen }: { list: SpiritRecord[]; symbols: (r: SpiritRecord) => string[]; onOpen: (r: SpiritRecord) => void }) {
  const none = <span className="text-muted">—</span>
  const columns: NCol<SpiritRecord>[] = [
    { key: 'sonho', label: 'Sonho', fixed: true, sort: name, cell: (r) => <button type="button" className="st-name" onClick={() => onOpen(r)}>{name(r)}</button> },
    { key: 'quando', label: 'Quando', sort: (r) => r.date ?? '', cell: (r) => day(r.date) },
    { key: 'lua', label: 'Lua', cell: (r) => (r.date ? moonDay(r.date).name : none) },
    { key: 'sentimento', label: 'Sentimento', cell: (r) => wordsOf(r, 'emocoes').join(', ') || none },
    { key: 'simbolos', label: 'Símbolos', cell: (r) => symbols(r).join(', ') || none },
    { key: 'tipo', label: 'Tipo', group: (r) => ({ key: typeOfDream(r), label: typeOfDream(r) }), cell: typeOfDream },
  ]
  return <NotionTable<SpiritRecord> label="Sonhos" rows={list} columns={columns} rowKey={(r) => r.id} icon={(r) => <DreamPicture r={r} />} searchText={name} countLabel={(n) => (n === 1 ? '1 sonho' : `${n} sonhos`)} />
}

function DreamSheet({ r, all, data, actions, tab: raw, onTab, onOpen, onGone, foot }: { r: SpiritRecord; all: SpiritRecord[]; data: SpiritData; actions: SpiritActions; tab?: string; onTab: (t: Tab) => void; onOpen: (r: SpiritRecord) => void; onGone: () => void; foot: React.ReactNode }) {
  const tab = TABS.find((t) => t.id === raw)?.id ?? 'sonho'
  const [montage, setMontage] = useState(false)
  const put = (p: Record<string, unknown>) => actions.patchRecord(r.id, { data: { ...r.data, ...p } })
  const upload = useImagePick((ref) => actions.patchRecord(r.id, { photos: [ref, ...r.photos.filter((p) => p !== ref)].slice(0, 24), data: { ...r.data, imagem: 'foto' } }))
  const drawing = drawingOf(r)
  const feels = wordsOf(r, 'emocoes')
  const type = typeOfDream(r)
  const theme = typeof r.data.tema === 'string' ? r.data.tema : ''
  const again = theme ? all.filter((x) => x.id !== r.id && x.data.tema === theme) : []
  const left = (
    <>
      <div className="dream-pic">
        <DreamPicture r={r} />
        <span className="dream-acts">
          <button type="button" className="chip" onClick={() => (put({ desenho: drawFrom(r), imagem: 'desenho' }), setMontage(false))}>
            <WandSparkles aria-hidden /> Desenhar
          </button>
          <button type="button" className="chip" aria-pressed={montage} onClick={() => (setMontage(!montage), !montage && put({ desenho: drawing, imagem: 'desenho' }))}>
            <Layers aria-hidden /> Montagem
          </button>
          <button type="button" className="chip" disabled={upload.busy} onClick={upload.open}>
            <ImageUp aria-hidden /> Enviar
          </button>
          {upload.input('Imagem do sonho')}
        </span>
        {montage && (
          <span className="dream-acts" role="group" aria-label="Montar o desenho">
            {DRAW.map((d) => (
              <button key={d.id} type="button" className="chip" aria-pressed={drawing.includes(d.id)} onClick={() => put({ imagem: 'desenho', desenho: drawing.includes(d.id) ? drawing.filter((x) => x !== d.id) : [...drawing, d.id] })}>
                <Icon name={d.icon} aria-hidden /> {d.id}
              </button>
            ))}
          </span>
        )}
        {r.photos.length > 0 && (r.photos.length > 1 || r.data.imagem === 'desenho') && (
          <span className="dream-photos" role="group" aria-label="As imagens deste sonho">
            {r.photos.map((p, i) => (
              <span key={p.slice(-40)}>
                <button type="button" aria-label={`Mostrar a imagem ${i + 1}`} onClick={() => actions.patchRecord(r.id, { photos: [p, ...r.photos.filter((x) => x !== p)], data: { ...r.data, imagem: 'foto' } })}>
                  <Photo src={p} alt="" />
                </button>
                <button type="button" className="dream-x" aria-label={`Tirar a imagem ${i + 1}`} onClick={() => actions.patchRecord(r.id, { photos: r.photos.filter((x) => x !== p) })}>
                  <X aria-hidden />
                </button>
              </span>
            ))}
          </span>
        )}
      </div>
      <h1 className="bnd-title">
        <AutoText single label="Título do sonho" placeholder="Nome do sonho" value={r.title} max={300} onSave={(title) => actions.patchRecord(r.id, { title: title.trim() })} />
      </h1>
      <dl className="bnd-dl">
        <dt>Quando</dt>
        <dd>
          <label className="bnd-date">
            {day(r.date)}
            <input type="date" aria-label="Quando" value={r.date ?? ''} onChange={(e) => e.target.value && actions.patchRecord(r.id, { date: e.target.value })} />
          </label>
        </dd>
        {r.time && (
          <>
            <dt>Hora</dt>
            <dd>{r.time}</dd>
          </>
        )}
        {r.date && (
          <>
            <dt>Lua</dt>
            <dd>{moonDay(r.date).name}</dd>
          </>
        )}
        <dt>Nitidez</dt>
        <dd>
          <PillMenu look="state" label="Nitidez" value={typeof r.data.nitidez === 'string' ? r.data.nitidez : ''} onChange={(nitidez) => put({ nitidez })} options={[{ value: '', label: 'escolher' }, ...SHARP.map((x) => ({ value: x, label: x }))]} />
        </dd>
        <dt>Tipo</dt>
        <dd>
          <PillMenu look="state" label="Tipo" value={type} onChange={(tipo) => put({ tipo, recorrente: tipo === 'Recorrente' })} options={[...new Set([...DREAM_TYPES, type])].map((x) => ({ value: x, label: x }))} />
        </dd>
        {type === 'Recorrente' && (
          <>
            <dt>Se repete como</dt>
            <dd>
              <AutoText single label="Nome do sonho que se repete" placeholder="dê um nome" value={theme} max={120} onSave={(tema) => put({ tema: tema.trim() })} />
              {again.map((x) => (
                <button key={x.id} type="button" className="link-btn" onClick={() => onOpen(x)}>
                  {day(x.date)}
                </button>
              ))}
            </dd>
          </>
        )}
      </dl>
      <h2 className="dream-h">Eu senti</h2>
      <Pills label="Eu senti" options={FEELINGS} value={feels} onChange={(emocoes) => put({ emocoes })} add="outro sentimento" />
      <div className="bnd-links">
        <FavHeart on={r.favorite} label={name(r)} onChange={(favorite) => actions.patchRecord(r.id, { favorite })} />
        <ToPoemButton variant="ghost" from={{ type: 'espirito_registro', id: r.id }} text={[r.title, ...dreamAsks(r).map((b) => b.text), ...dreamSays(r).map((b) => b.text)].filter((x) => x?.trim()).join('\n\n')} />
        <button type="button" className="icon-btn" aria-label="Excluir este sonho" onClick={() => (actions.removeRecord(r), onGone())}>
          <Trash2 aria-hidden />
        </button>
      </div>
    </>
  )
  return (
    <Binder color={dreamColor(r.id)} label={name(r)} left={left} tabs={[...TABS]} tab={tab} onTab={onTab} foot={foot}>
      {tab === 'sonho' ? (
        <SheetBlocks blocks={dreamAsks(r)} kinds={['texto']} addLabel={{ texto: 'Pergunta' }} onChange={(b) => put(saveAsks(b))} />
      ) : tab === 'significado' ? (
        <DreamMeaning r={r} data={data} actions={actions} />
      ) : (
        <div className="card-page">
          <div className="caps">
            {symbolsOf(r, data).map((s) => (
              <span key={s} className="cap-chip is-flat">{s}</span>
            ))}
          </div>
          <SheetBlocks blocks={dreamSays(r)} kinds={['texto']} addLabel={{ texto: 'Pergunta' }} onChange={(b) => put(saveSays(b))} />
        </div>
      )}
    </Binder>
  )
}

/** Escolher uma ou mais palavras e acrescentar as dela. */
export function Pills({ label, options, value, onChange, add }: { label: string; options: string[]; value: string[]; onChange: (v: string[]) => void; add: string }) {
  const [v, setV] = useState('')
  const put = () => {
    const x = v.trim().toLowerCase()
    if (x && !value.includes(x)) onChange([...value, x])
    setV('')
  }
  return (
    <div className="caps" role="group" aria-label={label}>
      {[...new Set([...options, ...value])].map((x) => (
        <button key={x} type="button" className="chip" aria-pressed={value.includes(x)} onClick={() => onChange(value.includes(x) ? value.filter((y) => y !== x) : [...value, x])}>
          {x}
        </button>
      ))}
      <input className="pill-add" aria-label={add} placeholder={`+ ${add}`} maxLength={60} value={v} onChange={(e) => setV(e.target.value)} onBlur={put} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), put())} />
    </div>
  )
}

/** O que apareceu no sonho, com o que ela escreveu no Grimório. Um símbolo sem página pode ganhar uma. */
function DreamMeaning({ r, data, actions }: { r: SpiritRecord; data: SpiritData; actions: SpiritActions }) {
  const navigate = useNavigate()
  const [v, setV] = useState('')
  const names = symbolsOf(r, data)
  const home = data.nodes.find((n) => n.builtinKey === 'bruxaria-grimorio:sonhos')
  const notes = (r.data.notas ?? {}) as Record<string, string>
  const open = (n: SpiritNode) => void navigate(nodeRoute(n) as never)
  const put = (p: Record<string, unknown>, nodeIds = r.nodeIds) => actions.patchRecord(r.id, { nodeIds, data: { ...r.data, ...p } })
  const add = () => {
    const more = v.split(',').map((x) => x.trim()).filter((x) => x && !names.includes(x))
    const found = more.map((x) => symbolNode(x, data.nodes)?.id).filter((x): x is string => !!x)
    if (more.length) put({ simbolos: [...wordsOf(r, 'simbolos'), ...more] }, [...new Set([...r.nodeIds, ...found])])
    setV('')
  }
  const drop = (s: string) => put({ simbolos: wordsOf(r, 'simbolos').filter((x) => x !== s) }, r.nodeIds.filter((id) => data.byId.get(id)?.title !== s))
  return (
    <div className="card-page">
      <p className="shb-hint">O que apareceu no sonho, com o que você escreveu no Grimório.</p>
      {names.map((s) => {
        const n = symbolNode(s, data.nodes, r.nodeIds) ?? r.nodeIds.map((id) => data.byId.get(id)).find((x) => x?.title === s)
        const about = n ? n.summary?.trim() || n.fields.find((f) => f.value.trim() && f.type !== 'fotos')?.value || n.plain?.trim() : ''
        const draw = DRAW.find((d) => d.re.test(s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()))
        return (
          <section key={s} className="sym" style={{ '--c': 'var(--nc)' } as CSSProperties} aria-label={s}>
            <span className="sym-i">
              <Icon name={draw?.icon ?? 'sparkles'} aria-hidden />
            </span>
            <div>
              <h3 className="dream-sym">
                {s}
                {n ? (
                  <button type="button" className="chip" onClick={() => open(n)}>
                    Grimório <ArrowUpRight aria-hidden />
                  </button>
                ) : (
                  <button type="button" className="chip" onClick={() => put({}, [...r.nodeIds, actions.addInside(home ?? null, 'bruxaria-grimorio', 'ficha', s)])}>
                    <Plus aria-hidden /> Criar no Grimório
                  </button>
                )}
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${s}`} onClick={() => drop(s)}>
                  <X aria-hidden />
                </button>
              </h3>
              <p className="dream-about">{about ? about.slice(0, 400) : 'Ainda sem significado escrito no Grimório.'}</p>
              <AutoText className="shb-text" label={`${s} neste sonho`} placeholder="e neste sonho?" value={notes[s] ?? ''} onSave={(x) => put({ notas: { ...notes, [s]: x } })} />
            </div>
          </section>
        )
      })}
      <form className="shb-add" onSubmit={(e) => (e.preventDefault(), add())}>
        <input list="sonho-simbolos" value={v} aria-label="Outro símbolo" placeholder="outro símbolo" maxLength={200} onChange={(e) => setV(e.target.value)} />
        <button type="submit" className="icon-btn icon-btn-sm" aria-label="Pôr o símbolo">
          <Plus aria-hidden />
        </button>
        <datalist id="sonho-simbolos">
          {(home ? (data.kids.get(home.id) ?? []) : []).map((n) => (
            <option key={n.id} value={n.title} />
          ))}
        </datalist>
      </form>
      {home && (
        <button type="button" className="chip" onClick={() => open(home)}>
          <BookOpen aria-hidden /> Todos os significados, no Grimório
        </button>
      )}
    </div>
  )
}
