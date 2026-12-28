import { useNavigate } from '@tanstack/react-router'
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpRight, Camera, Check, Copy, Droplets, Feather, Flame, Heart, Leaf, ListChecks, ListOrdered, Moon, Pencil, Plus, Save, Sparkles, Star, Trash2, Wind, X } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import type { SpiritNode, SpiritRecord } from '@/domain/entities'
import { howOf, meaningOf, newItem, planOf, ritualOf, textOf, toggleInRitual, type RitualStep, type SheetBlock } from '@/domain/sheet'
import { celebMeta, celebrationDate, nodeRoute, pathOf } from '@/domain/spirit'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/format'
import { DragHandle, useDragReorder } from '../common/Reorder'
import { Photo } from '../explore/PhotoField'
import { Binder, SheetBlocks, SwapImage, useImagePick } from './Binder'
import type { SpiritActions, SpiritData } from './data'
import type { PracticeWhen } from './NodeView'
import { Scene, sceneColor } from './scenes'
import { AutoText } from './ui'

export const TABS = [{ id: 'significado', label: 'Significado' }, { id: 'plano', label: 'O plano' }, { id: 'ritual', label: 'Montar o ritual' }, { id: 'foi', label: 'Como foi' }, { id: 'anos', label: 'Outros anos' }] as const
export type SheetTab = (typeof TABS)[number]['id']
export const kindOf = (n: SpiritNode) => (celebMeta(n).group === 'esba' ? 'Esbá' : 'Sabá')
const diffDays = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000)
const ofName = (n: SpiritNode) => `Ritual ${n.title.startsWith('Lua ') ? 'da' : 'de'} ${n.title}`
/** “1 fev” ou “1 fev de 2027”. */
export const dayOf = (iso: string, year?: boolean) => `${Number(iso.slice(8))} ${new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}${year ? ` de ${iso.slice(0, 4)}` : ''}`
export const leftFor = (date: string | null) => {
  if (!date) return null
  const d = diffDays(todayISO(), date)
  return d > 0 ? `${d === 1 ? 'falta' : 'faltam'} ${d} ${d === 1 ? 'dia' : 'dias'}` : d === 0 ? 'é hoje' : 'já passou'
}
/** Os dois livros de Bruxaria, já no lugar desta celebração. */
export function BookLinks({ n, data, onLeave }: { n: SpiritNode; data: SpiritData; onLeave?: () => void }) {
  const navigate = useNavigate()
  const group = celebMeta(n).group ?? 'saba'
  const grim = data.nodes.find((x) => x.book === 'bruxaria-grimorio' && x.meta.shows === group)
  const mine = data.nodes.find((x) => x.kind === 'pratica' && (x.meta as PracticeWhen).celebrationIds?.includes(n.id)) ?? data.byKey.get(`bruxaria-sombras:Rituais grandes/${group === 'esba' ? 'Esbás' : 'Sabás'}`)
  const go = (book: 'bruxaria-grimorio' | 'bruxaria-sombras', x?: SpiritNode) => (onLeave?.(), void navigate((x ? nodeRoute(x) : { to: `/pilares/espiritualidade/bruxaria/${book === 'bruxaria-grimorio' ? 'grimorio' : 'livro-das-sombras'}` }) as never))
  return (
    <div className="bnd-links">
      <button type="button" className="chip" onClick={() => go('bruxaria-grimorio', grim)}>
        <Star aria-hidden /> Grimório
      </button>
      <button type="button" className="chip" onClick={() => go('bruxaria-sombras', mine)}>
        <Moon aria-hidden /> Livro das Sombras
      </button>
    </div>
  )
}

export function CelebrationSheet({ n, year, data, actions, tab, onTab, onBack, onYear, onFull, foot }: { n: SpiritNode; year: number; data: SpiritData; actions: SpiritActions; tab: SheetTab; onTab: (t: SheetTab) => void; onBack: () => void; onYear: (y: number) => void; onFull: () => void; foot: React.ReactNode }) {
  const rec = data.records.find((r) => r.kind === 'ano' && r.nodeId === n.id && r.year === year)
  const date = celebrationDate(n, year)
  const m = celebMeta(n)
  const steps = ritualOf(rec)
  const count = (k: RitualStep['k']) => new Set(steps.filter((s) => s.k === k && s.from).map((s) => s.from)).size
  /** Guarda no registro deste ano; ele nasce na primeira coisa que ela escreve. */
  const save = (d: Record<string, unknown>, p: Partial<SpiritRecord> = {}) =>
    rec ? actions.patchRecord(rec.id, { ...p, data: { ...rec.data, ...d } }) : void actions.addRecord({ kind: 'ano', nodeId: n.id, area: 'bruxaria', year, date, title: n.title, ...p, data: d })
  const setDate = (v: string) => {
    const dates = { ...(m.dates ?? {}) }
    if (v) dates[String(year)] = v
    else delete dates[String(year)]
    actions.patch(n, { meta: { ...n.meta, dates } })
    if (rec) actions.patchRecord(rec.id, { date: v || celebrationDate({ ...n, meta: { ...n.meta, dates } }, year) })
  }
  const setSteps = (next: RitualStep[]) => save({ ritual: next }, { nodeIds: [...new Set(next.map((s) => s.from).filter((x): x is string => !!x && data.byId.has(x)))] })

  const left = (
    <>
      <div className="bnd-img">
        <Scene n={n} />
        <SwapImage name={n.title} own={!!n.image} onChange={(image) => actions.patch(n, { image })} />
      </div>
      <h1 className="bnd-title">
        <AutoText single label="Nome" value={n.title} max={300} onSave={(v) => v.trim() && actions.patch(n, { title: v.trim() })} />
      </h1>
      <dl className="bnd-dl">
        <dt>É</dt>
        <dd>{m.group === 'esba' ? 'Esbá, a Lua cheia do mês' : 'Sabá'}</dd>
        <dt>Data</dt>
        <dd>
          <label className="bnd-date">
            {date ? dayOf(date, true) : 'escolher'} <Pencil aria-hidden />
            <input type="date" aria-label={`Data em ${year}`} value={date ?? ''} onChange={(e) => e.target.value && setDate(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* o navegador abre do jeito dele */ } }} />
          </label>
          {m.dates?.[String(year)] && (n.builtinKey ?? '') !== '' && (
            <button type="button" className="link-btn" onClick={() => setDate('')}>
              voltar à calculada
            </button>
          )}
        </dd>
        {date && (
          <>
            <dt>{diffDays(todayISO(), date) > 0 ? 'Faltam' : 'Quando'}</dt>
            <dd>{diffDays(todayISO(), date) > 0 ? `${diffDays(todayISO(), date)} dias` : leftFor(date)}</dd>
          </>
        )}
        <dt>Rituais</dt>
        <dd>{count('etapa') || (steps.some((s) => s.k === 'etapa') ? 'montado por mim' : 'a escolher')}</dd>
        <dt>Práticas</dt>
        <dd>{count('pratica') || 'a escolher'}</dd>
      </dl>
      <AutoText className="bnd-sum" label="Significado curto" placeholder="Um resumo do significado" value={n.summary ?? ''} max={8000} onSave={(v) => actions.patch(n, { summary: v.trim() || null })} />
      <BookLinks n={n} data={data} />
    </>
  )

  return (
    <>
      <div className="bnd-top">
        <button type="button" className="chip" onClick={onBack}>
          <ArrowLeft aria-hidden /> Roda do Ano
        </button>
        <button type="button" className="icon-btn icon-btn-sm ml-auto" aria-label={`Excluir ${n.title}`} title="Excluir" onClick={() => (actions.removeTree(n), onBack())}>
          <Trash2 aria-hidden />
        </button>
      </div>
      <Binder color={sceneColor(n)} label={n.title} left={left} tabs={[...TABS]} tab={tab} onTab={onTab} foot={foot}>
        {tab === 'significado' ? (
          <>
            <SheetBlocks key={n.id} blocks={meaningOf(n)} kinds={['caps', 'texto']} onChange={(significado) => actions.patch(n, { meta: { ...n.meta, significado } })} />
            <button type="button" className="chip mt-4" onClick={onFull}>
              Ver a página inteira <ArrowUpRight aria-hidden />
            </button>
          </>
        ) : tab === 'plano' ? (
          <Plan key={`${n.id}-${year}`} n={n} year={year} rec={rec} data={data} save={save} />
        ) : tab === 'ritual' ? (
          <Ritual n={n} year={year} rec={rec} steps={steps} data={data} actions={actions} setSteps={setSteps} save={save} />
        ) : tab === 'foi' ? (
          <How key={`${n.id}-${year}`} rec={rec} steps={steps} setSteps={setSteps} save={save} actions={actions} />
        ) : (
          <Years n={n} year={year} data={data} onYear={onYear} />
        )}
      </Binder>
    </>
  )
}

type Save = (d: Record<string, unknown>, p?: Partial<SpiritRecord>) => void

function Plan({ n, year, rec, data, save }: { n: SpiritNode; year: number; rec?: SpiritRecord; data: SpiritData; save: Save }) {
  const set = (plano: SheetBlock[]) => save({ plano, intencao: textOf(plano, 'intencao') })
  const before = rec?.data.plano ? undefined : data.records.filter((r) => r.kind === 'ano' && r.nodeId === n.id && r.year !== year && r.data.plano).sort((a, b) => b.year! - a.year!)[0]
  const practices = data.nodes.filter((x) => x.kind === 'pratica' && x.book.startsWith('bruxaria')).map((x) => x.title)
  return (
    <>
      <SheetBlocks blocks={planOf(rec)} kinds={['lista', 'texto']} addLabel={{ lista: 'Lista', texto: 'Pergunta' }} suggest={{ rituais: practices }} onChange={set} />
      {before && (
        <button type="button" className="chip mt-3" onClick={() => set(planOf(before).map((b) => ({ ...b, items: b.items?.map((x) => ({ ...x, ok: false })) })))}>
          <Copy aria-hidden /> Copiar o plano de {before.year}
        </button>
      )}
    </>
  )
}

function Ritual({ n, year, rec, steps, data, actions, setSteps, save }: { n: SpiritNode; year: number; rec?: SpiritRecord; steps: RitualStep[]; data: SpiritData; actions: SpiritActions; setSteps: (s: RitualStep[]) => void; save: Save }) {
  const [own, setOwn] = useState('')
  const navigate = useNavigate()
  const typeRitual = data.byKey.get('tipo:Ritual')?.id
  const all = data.nodes.filter((x) => x.kind === 'pratica' && x.book.startsWith('bruxaria') && x.status !== 'arquivado')
  const isRitual = (x: SpiritNode) => (!!typeRitual && x.typeId === typeRitual) || pathOf(x, data.byId).some((p) => p.title.startsWith('Rituais'))
  const here = (x: SpiritNode) => !!(x.meta as PracticeWhen).celebrationIds?.includes(n.id)
  const saved = typeof rec?.data.ritualId === 'string' ? data.byId.get(rec.data.ritualId) : undefined
  // os que ela já ligou a esta celebração vêm primeiro; o que nasceu desta folha não se escolhe de novo
  const rituals = all.filter((x) => isRitual(x) && x.id !== saved?.id).sort((a, b) => Number(here(b)) - Number(here(a)))
  const practices = all.filter((x) => !isRitual(x)).sort((a, b) => Number(here(b)) - Number(here(a)))
  const move = (id: string, to: number) => {
    const rest = steps.filter((s) => s.id !== id)
    rest.splice(Math.max(0, Math.min(rest.length, to)), 0, steps.find((s) => s.id === id)!)
    setSteps(rest)
  }
  const drag = useDragReorder(null, steps.map((s, position) => ({ ...s, position })), { onMove: move })
  const addOwn = () => {
    if (own.trim()) setSteps([...steps, { ...newItem(own), k: 'etapa' }])
    setOwn('')
  }
  const store = () => {
    const lines = steps.map((s) => s.t).join('\n')
    const tpl = data.byKey.get('modelo:bruxaria-sombras:ritual') ?? data.of('modelo', 'bruxaria-sombras').find((x) => x.title === 'Ritual')
    const fill = (fields: SpiritNode['fields']) => (fields.some((f) => f.label === 'Execução') ? fields.map((f) => (f.label === 'Execução' ? { ...f, value: lines } : f)) : [...fields, { id: 'execucao', label: 'Execução', type: 'lista' as const, origin: null, value: lines }])
    if (saved) {
      actions.patch(saved, { fields: fill(saved.fields) })
      return toast({ message: `“${saved.title}” atualizado no Livro das Sombras.` })
    }
    const parent = data.nodes.find((x) => x.book === 'bruxaria-sombras' && x.kind === 'capitulo' && x.title === (celebMeta(n).group === 'esba' ? 'Esbás' : 'Sabás')) ?? data.nodes.find((x) => x.book === 'bruxaria-sombras' && x.title === 'Rituais grandes') ?? null
    const title = `${ofName(n)} ${year}`
    const id = actions.addInside(parent, 'bruxaria-sombras', 'pratica', title, { templateId: tpl?.id ?? parent?.templateId ?? null, typeId: typeRitual ?? null, status: 'preparado', fields: fill((tpl?.fields ?? []).map((f) => ({ ...f, value: '', photos: undefined }))), meta: { celebrationIds: [n.id] } })
    save({ ritualId: id })
    toast({ message: `“${title}” está no Livro das Sombras.` })
  }
  const pick = (list: SpiritNode[], ritual: boolean) => (
    <div className="pks">
      {list.map((x) => (
        <button key={x.id} type="button" className="pk" aria-pressed={steps.some((s) => s.from === x.id)} onClick={() => setSteps(toggleInRitual(steps, x, ritual))}>
          <i aria-hidden>
            <Check />
          </i>
          <span>
            {x.title}
            <small>{here(x) ? `de ${n.title}` : (data.byId.get(x.typeId ?? '')?.title ?? (ritual ? 'Ritual' : 'Prática'))}</small>
          </span>
        </button>
      ))}
    </div>
  )
  const book = (
    <button type="button" className="link-btn" onClick={() => void navigate({ to: '/pilares/espiritualidade/bruxaria/livro-das-sombras' } as never)}>
      Abrir o Livro das Sombras
    </button>
  )
  return (
    <div className="shb">
      <section className="shb-b is-wide" aria-label="Rituais">
        <h3>
          <Flame aria-hidden /> Rituais
        </h3>
        {rituals.length ? pick(rituals, true) : <p className="shb-hint">Os rituais que você escrever no Livro das Sombras aparecem aqui para escolher. {book}</p>}
      </section>
      <section className="shb-b is-wide" aria-label="Práticas">
        <h3>
          <Sparkles aria-hidden /> Práticas
        </h3>
        {practices.length ? pick(practices, false) : <p className="shb-hint">Banhos, óleos, velas e outras práticas do Livro das Sombras também. {book}</p>}
      </section>
      <section className="shb-b is-wide" aria-label="A ordem do meu ritual">
        <h3>
          <ListOrdered aria-hidden /> A ordem do meu ritual
        </h3>
        <ol className="ords" {...drag.listProps}>
          {steps.map((s, i) => {
            const row = drag.rowProps(s.id)
            return (
              <li key={s.id} {...row} className={cn('ord', s.k === 'pratica' && 'is-pratica', row.className)}>
                <DragHandle {...drag.handleProps(s.id, s.t)} />
                <b>{i + 1}</b>
                <span>
                  <AutoText single label={`Etapa ${i + 1}`} value={s.t} max={400} onSave={(t) => t.trim() && setSteps(steps.map((x) => (x.id === s.id ? { ...x, t: t.trim() } : x)))} />
                  <small>{s.k === 'pratica' ? 'prática' : ['etapa', s.from && data.byId.get(s.from)?.title].filter(Boolean).join(' · ')}</small>
                </span>
                <button type="button" className="icon-btn icon-btn-sm" disabled={i === 0} aria-label={`Subir ${s.t}`} onClick={() => move(s.id, i - 1)}>
                  <ArrowUp aria-hidden />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" disabled={i === steps.length - 1} aria-label={`Descer ${s.t}`} onClick={() => move(s.id, i + 1)}>
                  <ArrowDown aria-hidden />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${s.t}`} onClick={() => setSteps(steps.filter((x) => x.id !== s.id))}>
                  <X aria-hidden />
                </button>
              </li>
            )
          })}
        </ol>
        <span className="shb-add">
          <input value={own} aria-label="Nova etapa" placeholder="acrescentar uma etapa" maxLength={400} onChange={(e) => setOwn(e.target.value)} onBlur={addOwn} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addOwn())} />
          <button type="button" className="icon-btn icon-btn-sm" aria-label="Pôr a etapa" onClick={addOwn}>
            <Plus aria-hidden />
          </button>
        </span>
        {steps.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button onClick={store}>
              <Save aria-hidden /> {saved ? 'Atualizar no Livro das Sombras' : `Salvar como ${ofName(n).replace('R', 'r')}`}
            </Button>
            {saved && (
              <button type="button" className="link-btn" onClick={() => void navigate(nodeRoute(saved) as never)}>
                Abrir “{saved.title}”
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  )
}

const FEEL = [['Em paz', Leaf], ['Grata', Heart], ['Forte', Flame], ['Emocionada', Droplets], ['Leve', Wind]] as const

function How({ rec, steps, setSteps, save, actions }: { rec?: SpiritRecord; steps: RitualStep[]; setSteps: (s: RitualStep[]) => void; save: Save; actions: SpiritActions }) {
  const feel = Array.isArray(rec?.data.sente) ? (rec.data.sente as string[]) : []
  const photos = rec?.photos ?? []
  const p = useImagePick((ref) => save({}, { photos: [...photos, ref] }))
  const set = (comofoi: SheetBlock[]) => save({ comofoi, relato: textOf(comofoi, 'relato') })
  return (
    <>
      <div className="pols">
        {photos.map((src, i) => (
          <figure key={src.slice(-40) + i}>
            <Photo src={src} alt={`Foto ${i + 1}`} />
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar a foto ${i + 1}`} onClick={() => rec && actions.patchRecord(rec.id, { photos: photos.filter((_, k) => k !== i) })}>
              <X aria-hidden />
            </button>
          </figure>
        ))}
        {Array.from({ length: Math.max(1, 3 - photos.length) }, (_, i) => (
          <button key={`v${i}`} type="button" disabled={p.busy} aria-label={`Pôr a foto ${photos.length + i + 1}`} onClick={p.open}>
            <span>
              <Camera aria-hidden />
            </span>
          </button>
        ))}
        {p.input('Foto da celebração')}
      </div>
      <button type="button" className="chip mt-3" aria-pressed={!!rec?.done} onClick={() => save({}, { done: !rec?.done })}>
        <Check aria-hidden /> {rec?.done ? 'Celebrei' : 'Marcar como celebrada'}
      </button>
      <div className="mt-5">
        <SheetBlocks blocks={howOf(rec)} kinds={['texto']} addLabel={{ texto: 'Pergunta' }} onChange={set}>
          <section className="shb-b is-wide is-first" aria-label="Como eu me senti">
            <h3>
              <Heart aria-hidden /> Como eu me senti
            </h3>
            <div className="feels">
              {FEEL.map(([t, I]) => (
                <button key={t} type="button" aria-pressed={feel.includes(t)} onClick={() => save({ sente: feel.includes(t) ? feel.filter((x) => x !== t) : [...feel, t] })}>
                  <I aria-hidden /> {t}
                </button>
              ))}
            </div>
          </section>
          <section className="shb-b is-wide is-first" aria-label="O que eu fiz do ritual">
            <h3>
              <ListChecks aria-hidden /> O que eu fiz do ritual
            </h3>
            {steps.length ? (
              <ul className="shb-list">
                {steps.map((s) => (
                  <li key={s.id}>
                    <label>
                      <input type="checkbox" className="ntb-check" checked={!!s.ok} onChange={(e) => setSteps(steps.map((x) => (x.id === s.id ? { ...x, ok: e.target.checked } : x)))} /> <span className={s.ok ? 'is-done' : undefined}>{s.t}</span>
                    </label>
                    <small>{s.k === 'pratica' ? 'prática' : 'etapa'}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="shb-hint">Quando você montar o ritual, as etapas e as práticas aparecem aqui sozinhas.</p>
            )}
          </section>
        </SheetBlocks>
      </div>
    </>
  )
}

function Years({ n, year, data, onYear }: { n: SpiritNode; year: number; data: SpiritData; onYear: (y: number) => void }) {
  const recs = data.records.filter((r) => r.kind === 'ano' && r.nodeId === n.id && r.year && r.year !== year).sort((a, b) => b.year! - a.year!)
  return (
    <div className="yrs">
      {recs.map((r) => (
        <button key={r.id} type="button" className="cel is-wide" style={{ '--nc': sceneColor(n) } as CSSProperties} onClick={() => onYear(r.year!)}>
          {r.photos[0] ? <Photo src={r.photos[0]} alt="" className="scene" /> : <Scene n={n} />}
          <b>{r.year}</b>
          <small>{[r.done ? 'Celebrada' : 'Planejada', ritualOf(r).length ? 'com ritual montado' : null, r.photos.length ? `${r.photos.length} ${r.photos.length === 1 ? 'foto' : 'fotos'}` : null].filter(Boolean).join(' · ')}</small>
        </button>
      ))}
      {!recs.length && <p className="shb-hint">Cada ano tem a sua folha: o plano, o ritual, o relato e as fotos ficam guardados aqui.</p>}
      <div className="flex flex-wrap gap-2">
        {[year - 1, year + 1].map((y) => (
          <button key={y} type="button" className="chip" onClick={() => onYear(y)}>
            <Feather aria-hidden /> Folha de {y}
          </button>
        ))}
      </div>
    </div>
  )
}
