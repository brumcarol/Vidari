import { FlowAnother, useCreateFlow } from '../common/createFlow'
import { lazy, Suspense, useMemo, useState } from 'react'
import { ArrowLeft, Plus } from 'lucide-react'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import { TagInput } from '@/design-system/components/TagInput'
import { useInsert, useRemove } from '@/data/hooks'
import type { LibraryMark, VisualLibraryEntry } from '@/domain/entities'
import { LIBRARY_MARK_LABELS } from '@/domain/entities'
import { matches } from '@/domain/visual'
import { cn } from '@/lib/cn'
import { SearchBox } from '../common/SearchBox'
import { CountChips, ToolbarRow } from '../common/Toolbar'
import { Art } from './Art'
import { EXAMPLE_LABELS, STYLES, styleByKey, type StyleExamples } from './content/styles'
import { TERM_GROUPS, termByKey } from './content/terms'
import { ColorPick, confirmDelete, Empty, MarkButtons, PaletteStrip, SubTabs, useVisualNav, VHead } from './parts'
import { styleItems, termItems, useVisualActions, type StyleItem, type Visual } from './useVisual'
import { newPalette } from './palettes'

const Atlas = lazy(() => import('./Atlas').then((m) => ({ default: m.AtlasPart })))
const Palettes = lazy(() => import('./Palettes').then((m) => ({ default: m.PalettesPart })))

type Tab = 'estilos' | 'vocabulario' | 'atlas' | 'paletas'

export function LibraryPart({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const tab: Tab = (['estilos', 'vocabulario', 'atlas', 'paletas'] as const).find((t) => t === nav.aba) ?? 'estilos'
  return (
    <div className="flex flex-col gap-4">
      <VHead title="Biblioteca estética" text="Para aprender a nomear o que você vê. Estilos não são caixas: dá para gostar de vários e misturar." />
      <SubTabs
        label="Partes da Biblioteca"
        value={tab}
        onChange={(t) => nav.setSub({ aba: t, id: undefined })}
        options={[
          { value: 'estilos', label: 'Estilos', n: styleItems(v.library).length },
          { value: 'vocabulario', label: 'Vocabulário', n: termItems(v.library).length },
          { value: 'atlas', label: 'Atlas de cores' },
          { value: 'paletas', label: 'Minhas paletas', n: v.palettes.filter((p) => !p.archived).length },
        ]}
      />
      <Suspense fallback={<p className="vi-loading">Carregando…</p>}>
        {tab === 'estilos' && (nav.id ? <StyleDetail key={nav.id} id={nav.id} v={v} /> : <StylesList v={v} />)}
        {tab === 'vocabulario' && <Vocabulary v={v} />}
        {tab === 'atlas' && <Atlas v={v} />}
        {tab === 'paletas' && <Palettes v={v} />}
      </Suspense>
    </div>
  )
}

type MarkFilter = 'todos' | LibraryMark | 'meus' | 'arquivados'
const markFilter = (f: MarkFilter, e: VisualLibraryEntry | null, builtin: boolean) =>
  f === 'arquivados' ? !!e?.archived : !e?.archived && (f === 'todos' || (f === 'meus' ? !builtin : e?.mark === f))

function filterOptions<T extends { entry: VisualLibraryEntry | null; builtin: boolean }>(items: T[]) {
  const n = (f: MarkFilter) => items.filter((i) => markFilter(f, i.entry, i.builtin)).length
  return [
    { value: 'todos' as MarkFilter, label: 'Todos', n: n('todos') },
    { value: 'gostei' as MarkFilter, label: 'Gostei', n: n('gostei') },
    { value: 'explorar' as MarkFilter, label: 'Quero explorar', n: n('explorar') },
    { value: 'nao_gostei' as MarkFilter, label: 'Não gostei', n: n('nao_gostei') },
    { value: 'meus' as MarkFilter, label: 'Criados por mim', n: n('meus') },
    { value: 'arquivados' as MarkFilter, label: 'Arquivados', n: n('arquivados') },
  ]
}

const styleColors = (s: StyleItem) => (s.builtin ? styleByKey(s.key)!.colors.map(([c]) => c) : ((s.entry?.data.colors as string[] | undefined) ?? []))

function StylesList({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const [q, setQ] = useState('')
  const [f, setF] = useState<MarkFilter>('todos')
  const [creating, setCreating] = useState(false)
  const items = styleItems(v.library)
  const list = items.filter((s) => markFilter(f, s.entry, s.builtin) && matches(q, s.name, s.builtin ? styleByKey(s.key)?.intro : s.entry?.description))
  return (
    <>
      <ToolbarRow>
        <CountChips label="Filtrar estilos" value={f} onChange={setF} options={filterOptions(items)} />
        <div className="ml-auto flex items-center gap-2">
          <SearchBox value={q} onChange={setQ} label="Buscar estilos" />
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" aria-hidden /> Novo estilo
          </Button>
        </div>
      </ToolbarRow>
      {list.length ? (
        <ul className="vi-style-grid">
          {list.map((s) => {
            const def = s.builtin ? styleByKey(s.key)! : null
            return (
              <li key={s.key}>
                <button type="button" className="vi-style-card" onClick={() => nav.setSub({ id: s.key })}>
                  {def ? <Art art={{ k: 'room', s: def.room }} label="" className="vi-art vi-style-art" /> : <PaletteStrip colors={styleColors(s)} className="vi-style-art" />}
                  <PaletteStrip colors={styleColors(s)} className="vi-style-strip" />
                  <span className="vi-style-name">
                    {s.name}
                    {s.entry?.mark && <small className={cn('vi-mark-tag', `is-${s.entry.mark}`)}>{LIBRARY_MARK_LABELS[s.entry.mark]}</small>}
                  </span>
                  <small className="vi-style-intro">{def?.intro ?? s.entry?.description ?? 'Estilo criado por você.'}</small>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <Empty>Nenhum estilo com esse filtro.</Empty>
      )}
      {creating && <StyleDialog open onOpenChange={setCreating} entry={null} onSaved={(id) => nav.setSub({ id: `c:${id}` })} />}
    </>
  )
}

function StyleDetail({ id, v }: { id: string; v: Visual }) {
  const nav = useVisualNav()
  const act = useVisualActions()
  const remove = useRemove('visual_library')
  const insPal = useInsert('visual_palettes')
  const [editing, setEditing] = useState(false)
  const item = styleItems(v.library).find((s) => s.key === id)
  if (!item) return <Empty action={<Button size="sm" variant="ghost" onClick={() => nav.setSub({ id: undefined })}>Voltar aos estilos</Button>}>Este estilo não existe mais.</Empty>
  const def = item.builtin ? styleByKey(item.key)! : null
  const data = item.entry?.data ?? {}
  const colors = styleColors(item)
  const traits = def?.traits ?? ((data.traits as string[] | undefined) ?? [])
  const ex: Partial<StyleExamples> = def?.ex ?? ((data.ex as Partial<StyleExamples> | undefined) ?? {})
  const similar = def?.similar ?? ((data.similar as string[] | undefined) ?? [])
  const combos = def?.combos ?? ((data.combos as string | undefined) ? [['', data.combos as string] as [string, string]] : [])
  const mark = (patch: Partial<VisualLibraryEntry>) => act.markBuiltin('estilo', item.key, item.name, item.entry, patch)
  const refs = v.refs.filter((r) => r.styleKeys.includes(item.key) && !r.archived)
  const looks = v.looks.filter((l) => l.tags.includes(item.name))
  return (
    <article className="vi-style-detail">
      <Button size="sm" variant="ghost" className="self-start" onClick={() => nav.setSub({ id: undefined })}>
        <ArrowLeft className="h-4 w-4" aria-hidden /> Todos os estilos
      </Button>
      <div className="vi-style-top">
        <div className="vi-style-arts">
          {def ? (
            <>
              <Art art={{ k: 'room', s: def.room }} label={`Ambiente ${def.name.toLowerCase()}`} className="vi-art is-big" />
              <Art art={{ k: 'sil', s: def.sil, c: [colors[1] ?? '#6a4c93', colors[0] ?? '#f6f1ea'] }} label={`Silhueta ${def.name.toLowerCase()}`} />
              <Art art={{ k: 'tex', t: def.tex }} label="Textura" />
            </>
          ) : (
            <PaletteStrip colors={colors} className="vi-art is-big" labels />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <h2 className="vi-h1">{item.name}</h2>
          <p className="vi-lead">{def?.intro ?? item.entry?.description ?? ''}</p>
          <MarkButtons value={item.entry?.mark} name={item.name} onChange={(m) => mark({ mark: m })} />
          <PaletteStrip colors={colors} labels />
          <div className="flex flex-wrap gap-2">
            {colors.length > 0 && (
              <Button size="sm" variant="secondary" onClick={() => nav.go('biblioteca', { aba: 'paletas', id: insPal.mutate({ ...newPalette(v.palettes.length, colors), name: `Paleta ${item.name}` }) })}>
                Criar paleta com estas cores
              </Button>
            )}
            {!item.builtin && item.entry && (
              <>
                <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                  Editar estilo
                </Button>
                <Button size="sm" variant="ghost" onClick={() => act.updateLib(item.entry!.id, { archived: !item.entry!.archived })}>
                  {item.entry.archived ? 'Desarquivar' : 'Arquivar'}
                </Button>
                <Button size="sm" variant="danger" onClick={() => confirmDelete(`o estilo “${item.name}”`) && (remove.mutate(item.entry!, 'Estilo excluído'), nav.setSub({ id: undefined }))}>
                  Excluir
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="vi-grid-2">
        <section className="vi-card">
          <h3 className="vi-h3">Características</h3>
          {traits.length ? (
            <ul className="vi-list">
              {traits.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          ) : (
            <Empty>Sem características ainda.</Empty>
          )}
          {(similar.length > 0 || combos.length > 0) && (
            <>
              <h3 className="vi-h3">Parecidos e combinações</h3>
              {similar.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {similar.map((k) => {
                    const sd = styleByKey(k)
                    return (
                      <button key={k} type="button" className="chip" onClick={() => sd && nav.setSub({ id: k })} disabled={!sd}>
                        {sd?.name ?? k}
                      </button>
                    )
                  })}
                </div>
              )}
              {combos.map(([, t]) => (
                <p key={t} className="m-0 text-sm">
                  {t}
                </p>
              ))}
            </>
          )}
        </section>
        <section className="vi-card">
          <h3 className="vi-h3">Exemplos</h3>
          <dl className="vi-examples">
            {(Object.keys(EXAMPLE_LABELS) as (keyof StyleExamples)[])
              .filter((k) => ex[k])
              .map((k) => (
                <div key={k}>
                  <dt>{EXAMPLE_LABELS[k]}</dt>
                  <dd>{ex[k]}</dd>
                </div>
              ))}
          </dl>
        </section>
      </div>
      <section className="vi-card">
        <h3 className="vi-h3">Minhas notas</h3>
        <TextArea key={item.entry?.id ?? 'novo'} label="O que eu penso deste estilo" defaultValue={item.entry?.notes ?? ''} maxLength={4000} onBlur={(e) => e.target.value !== (item.entry?.notes ?? '') && mark({ notes: e.target.value || null })} />
        {(refs.length > 0 || looks.length > 0) && (
          <p className="m-0 text-sm text-muted">
            {refs.length > 0 && (
              <button type="button" className="pm-linkbtn" onClick={() => nav.go('arquivo', { aba: `st:${item.key}` })}>
                {refs.length} {refs.length === 1 ? 'referência ligada' : 'referências ligadas'} a este estilo
              </button>
            )}
          </p>
        )}
      </section>
      {!item.builtin && editing && <StyleDialog open onOpenChange={setEditing} entry={item.entry} />}
    </article>
  )
}

/** Criar ou editar um estilo meu. */
function StyleDialog({ open, onOpenChange, entry, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; entry: VisualLibraryEntry | null; onSaved?: (id: string) => void }) {
  const act = useVisualActions()
  const d = entry?.data ?? {}
  const [name, setName] = useState(entry?.name ?? '')
  const [desc, setDesc] = useState(entry?.description ?? '')
  const [traits, setTraits] = useState<string[]>((d.traits as string[]) ?? [])
  const [colors, setColors] = useState<string[]>((d.colors as string[]) ?? ['#b5838d', '#efe3d0'])
  const [ex, setEx] = useState<Partial<StyleExamples>>((d.ex as Partial<StyleExamples>) ?? {})
  const [similar, setSimilar] = useState<string[]>((d.similar as string[]) ?? [])
  const [combos, setCombos] = useState((d.combos as string) ?? '')
  const save = () => {
    if (!name.trim()) return
    const data = { traits, colors, ex, similar, combos }
    if (entry) act.updateLib(entry.id, { name: name.trim(), description: desc || null, data })
    else {
      const id = act.insertLib({ kind: 'estilo', builtinKey: null, name: name.trim(), description: desc || null, data, mark: 'gostei', notes: null, tags: [], favorite: false, archived: false, position: Date.now() })
      onSaved?.(id)
    }
    onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={entry ? 'Editar estilo' : 'Novo estilo'} description="Um estilo seu: dê nome, descreva, escolha as cores e os exemplos.">
      <form className="flex flex-col gap-3" onSubmit={(e) => (e.preventDefault(), save())}>
        <TextField label="Nome" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        <TextArea label="Descrição" value={desc} maxLength={4000} onChange={(e) => setDesc(e.target.value)} />
        <TagInput label="Características" values={traits} onChange={setTraits} max={20} maxLength={200} />
        <div className="field">
          <span className="field-label">Cores</span>
          <div className="flex flex-wrap items-center gap-2">
            {colors.map((c, i) => (
              <span key={i} className="flex items-center gap-1">
                <ColorPick value={c} label={`Cor ${i + 1}`} onChange={(h) => setColors(colors.map((x, j) => (j === i ? h : x)))} />
                <button type="button" className="icon-btn" aria-label={`Tirar a cor ${i + 1}`} onClick={() => setColors(colors.filter((_, j) => j !== i))}>
                  ×
                </button>
              </span>
            ))}
            {colors.length < 10 && (
              <Button size="sm" variant="ghost" onClick={() => setColors([...colors, '#808080'])}>
                + cor
              </Button>
            )}
          </div>
        </div>
        {(Object.keys(EXAMPLE_LABELS) as (keyof StyleExamples)[]).map((k) => (
          <TextField key={k} label={EXAMPLE_LABELS[k]} value={ex[k] ?? ''} maxLength={400} onChange={(e) => setEx({ ...ex, [k]: e.target.value })} />
        ))}
        <TagInput label="Estilos parecidos" values={similar.map((k) => styleByKey(k)?.name ?? k)} suggestions={STYLES.map((s) => s.name)} onChange={(names) => setSimilar(names.map((n) => STYLES.find((s) => s.name === n)?.key ?? n))} />
        <TextArea label="Combinações" value={combos} maxLength={2000} onChange={(e) => setCombos(e.target.value)} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!name.trim()}>
            {entry ? 'Salvar' : 'Criar estilo'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

/* ================= Vocabulário ================= */
function Vocabulary({ v }: { v: Visual }) {
  const act = useVisualActions()
  const remove = useRemove('visual_library')
  const [q, setQ] = useState('')
  const [f, setF] = useState<MarkFilter>('todos')
  const [editing, setEditing] = useState<VisualLibraryEntry | 'novo' | null>(null)
  const nav = useVisualNav()
  const items = termItems(v.library)
  const list = items.filter((t) => markFilter(f, t.entry, t.builtin) && matches(q, t.name, t.builtin ? termByKey(t.key)?.def : t.entry?.description, t.entry?.notes))
  const groups = useMemo(() => {
    const names = [...TERM_GROUPS, ...new Set(list.filter((t) => !t.builtin).map((t) => t.group))]
    return [...new Set(names)].map((g) => ({ g, items: list.filter((t) => t.group === g) })).filter((x) => x.items.length)
  }, [list])
  return (
    <>
      <ToolbarRow>
        <CountChips label="Filtrar termos" value={f} onChange={setF} options={filterOptions(items)} />
        <div className="ml-auto flex items-center gap-2">
          <SearchBox value={q} onChange={setQ} label="Buscar termos" />
          <Button size="sm" onClick={() => setEditing('novo')}>
            <Plus className="h-4 w-4" aria-hidden /> Novo termo
          </Button>
        </div>
      </ToolbarRow>
      {groups.length ? (
        groups.map(({ g, items }) => (
          <section key={g} className="flex flex-col gap-2">
            <h3 className="vi-h3">{g}</h3>
            <ul className="vi-term-grid">
              {items.map((t) => {
                const def = t.builtin ? termByKey(t.key)! : null
                return (
                  <li key={t.key} id={`termo-${t.key}`} className={cn('vi-term', nav.id === t.key && 'is-focus')}>
                    <b className="vi-term-name">{t.name}</b>
                    <p className="m-0 text-sm">{def?.def ?? t.entry?.description}</p>
                    {(def?.example || (t.entry?.data.example as string)) && <p className="vi-term-ex">Ex.: {def?.example ?? (t.entry?.data.example as string)}</p>}
                    {def && def.related.length > 0 && <small className="text-muted">Veja também: {def.related.map((r) => termByKey(r)?.name ?? r).join(', ')}</small>}
                    <MarkButtons value={t.entry?.mark} name={t.name} onChange={(m) => (t.builtin ? act.markBuiltin('termo', t.key, t.name, t.entry, { mark: m }) : act.updateLib(t.entry!.id, { mark: m }))} />
                    {!t.builtin && t.entry && (
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setEditing(t.entry)}>
                          Editar
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => act.updateLib(t.entry!.id, { archived: !t.entry!.archived })}>
                          {t.entry.archived ? 'Desarquivar' : 'Arquivar'}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => confirmDelete(`o termo “${t.name}”`) && remove.mutate(t.entry!, 'Termo excluído')}>
                          Excluir
                        </Button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        ))
      ) : (
        <Empty>Nenhum termo com esse filtro.</Empty>
      )}
      {editing && <TermDialog entry={editing === 'novo' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function TermDialog(props: { entry: VisualLibraryEntry | null; onClose: () => void }) {
  const { entry, onClose } = props
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={entry ? 'Editar termo' : 'Novo termo'}>
      <TermDialogBody {...props} />
    </Dialog>
  )
}

function TermDialogBody({ entry, onClose }: Parameters<typeof TermDialog>[0]) {
  const act = useVisualActions()
  const [name, setName] = useState(entry?.name ?? '')
  const [def, setDef] = useState(entry?.description ?? '')
  const [example, setExample] = useState((entry?.data.example as string) ?? '')
  const [group, setGroup] = useState((entry?.data.group as string) ?? 'Meus termos')
  const flow = useCreateFlow()
  const save = () => {
    if (!name.trim()) return
    const data = { example, group: group.trim() || 'Meus termos' }
    if (entry) act.updateLib(entry.id, { name: name.trim(), description: def || null, data })
    else return flow.after(act.insertLib({ kind: 'termo', builtinKey: null, name: name.trim(), description: def || null, data, mark: null, notes: null, tags: [], favorite: false, archived: false, position: Date.now() }), onClose, 'Termo criado')
    onClose()
  }
  return (
    <>
      <form className="flex flex-col gap-3" onSubmit={(e) => (e.preventDefault(), save())}>
        <TextField label="Nome" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        <TextArea label="O que significa" value={def} maxLength={4000} onChange={(e) => setDef(e.target.value)} />
        <TextField label="Exemplo" value={example} maxLength={400} onChange={(e) => setExample(e.target.value)} />
        <TextField label="Grupo" value={group} maxLength={60} list="vi-term-groups" onChange={(e) => setGroup(e.target.value)} />
        <datalist id="vi-term-groups">
          {[...TERM_GROUPS, 'Meus termos'].map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
        <div className="flex justify-end gap-2">
          {!entry && <FlowAnother flow={flow} />}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!name.trim()}>
            {entry ? 'Salvar' : 'Criar termo'}
          </Button>
        </div>
      </form>
    </>
  )
}
