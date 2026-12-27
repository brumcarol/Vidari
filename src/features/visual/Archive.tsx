import { useMemo, useState, type CSSProperties } from 'react'
import { ExternalLink, FolderPlus, Plus, Trash2 } from 'lucide-react'
import { Button, ColorField, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { TagInput } from '@/design-system/components/TagInput'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import { enqueue } from '@/data/write-queue'
import { CatsButton, CatsEditor } from '../common/CatsEditor'
import type { VisualCategory, VisualRef } from '@/domain/entities'
import { colorName, matches } from '@/domain/visual'
import { usePhotoUrl } from '@/data/media'
import { dateShort, todayISO } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { cn } from '@/lib/cn'
import { Photo, PhotoField } from '../explore/PhotoField'
import { FavStar } from '../common/FavStar'
import { SearchBox } from '../common/SearchBox'
import { CountChips, PillSelect, ToolbarRow, ToolbarTop, useOwnViews } from '../common/Toolbar'
import { STYLES, styleByKey } from './content/styles'
import { confirmDelete, Empty, ImportButton, PaletteStrip, Swatches, useVisualNav, VHead } from './parts'
import { newPalette } from './palettes'
import type { Visual } from './useVisual'
import { LinksBlock } from '../links/LinksPanel'
import { useOpenItem } from '../item/useOpenItem'

const VIEWS = ['moodboard', 'gallery', 'list', 'sections', 'timeline'] as const
type F = 'todas' | 'favoritas' | 'arquivadas'

/** Arquivo visual: as referências (imagens guardadas uma vez só) e o universo estético por categorias. */
export function ArchivePart({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const views = useOwnViews('identidade-visual-arquivo', 'Arquivo visual', VIEWS, { labels: { moodboard: 'Mural', gallery: 'Galeria', list: 'Lista', sections: 'Universo estético', timeline: 'Linha do tempo' }, hints: { sections: 'uma seção por categoria' } })
  const ins = useInsert('visual_refs')
  const [q, setQ] = useState('')
  const [f, setF] = useState<F>('todas')
  const [tag, setTag] = useState('')
  const updateCat = useUpdate('visual_categories')
  const removeCat = useRemove('visual_categories')
  const [catsOpen, setCatsOpen] = useState(false)
  const [catEdit, setCatEdit] = useState<VisualCategory | 'nova' | null>(null)
  const cat = nav.aba ?? ''
  const catMap = useMemo(() => new Map(v.categories.map((c) => [c.id, c])), [v.categories])
  const tags = [...new Set(v.refs.flatMap((r) => r.tags))].sort((a, b) => a.localeCompare(b))
  const list = v.refs.filter(
    (r) =>
      (f === 'arquivadas' ? r.archived : !r.archived && (f === 'todas' || r.favorite)) &&
      (!cat || (cat.startsWith('st:') ? r.styleKeys.includes(cat.slice(3)) : cat === 'sem' ? !r.categoryIds.some((id) => catMap.has(id)) : r.categoryIds.includes(cat))) &&
      (!tag || r.tags.includes(tag)) &&
      matches(q, r.title, r.description, r.tags.join(' '), r.sourceUrl, r.categoryIds.map((id) => catMap.get(id)?.name).join(' ')),
  )
  const open = nav.id ? v.refs.find((r) => r.id === nav.id) : null
  const openItem = useOpenItem()
  const newRef = () => nav.setSub({ id: ins.mutate({ image: null, title: 'Nova referência', description: null, sourceUrl: null, categoryIds: cat && !cat.startsWith('st:') && cat !== 'sem' ? [cat] : [], styleKeys: cat.startsWith('st:') ? [cat.slice(3)] : [], tags: [], colors: [], date: todayISO(), favorite: false, archived: false, position: Date.now() }) })
  return (
    <div className="flex flex-col gap-4">
      <VHead title="Arquivo visual" text="Tudo o que inspira você. Cada imagem fica guardada uma vez só e pode estar em várias categorias e painéis; tirar de um lugar nunca apaga a original." />
      <ToolbarTop tabs={views.tabs}>
        {views.menu}
        <ImportButton variant="primary" base={cat && !cat.startsWith('st:') && cat !== 'sem' ? { categoryIds: [cat] } : {}} />
        <Button size="sm" variant="secondary" onClick={newRef}>
          <Plus className="h-4 w-4" aria-hidden /> Referência
        </Button>
      </ToolbarTop>
      <ToolbarRow>
        <CountChips
          label="Filtrar referências"
          value={f}
          onChange={setF}
          options={[
            { value: 'todas', label: 'Todas', n: v.refs.filter((r) => !r.archived).length },
            { value: 'favoritas', label: 'Favoritas', n: v.refs.filter((r) => !r.archived && r.favorite).length },
            { value: 'arquivadas', label: 'Arquivadas', n: v.refs.filter((r) => r.archived).length },
          ]}
        />
        <SearchBox value={q} onChange={setQ} label="Buscar no Arquivo visual" className="ml-auto" />
      </ToolbarRow>
      <ToolbarRow>
        <PillSelect
          label="Categoria"
          value={cat}
          neutral=""
          onChange={(c) => nav.setSub({ aba: c || undefined })}
          options={[{ value: '', label: 'todas' }, ...v.categories.filter((c) => !c.archived).map((c) => ({ value: c.id, label: c.name })), { value: 'sem', label: 'sem categoria' }, ...STYLES.filter((s) => v.refs.some((r) => r.styleKeys.includes(s.key))).map((s) => ({ value: `st:${s.key}`, label: `estilo ${s.name}` }))]}
        />
        {tags.length > 0 && <PillSelect label="Etiqueta" value={tag} neutral="" onChange={setTag} options={[{ value: '', label: 'todas' }, ...tags.map((t) => ({ value: t, label: t }))]} />}
        <Button size="sm" variant="ghost" onClick={() => setCatEdit('nova')}>
          <FolderPlus className="h-4 w-4" aria-hidden /> Categoria
        </Button>
        {cat && catMap.get(cat) && (
          <Button size="sm" variant="ghost" onClick={() => setCatEdit(catMap.get(cat)!)}>
            Editar categoria
          </Button>
        )}
        {v.categories.length > 0 && <CatsButton onClick={() => setCatsOpen(true)} />}
        {catsOpen && (
          <CatsEditor
            page="Arquivo visual"
            canAdd={false}
            hint="Tirar uma categoria nunca apaga as imagens."
            rows={v.categories.filter((c) => !c.archived).map((c) => ({ id: c.id, name: c.name }))}
            count={(id) => ((n) => `${n} ${n === 1 ? 'imagem' : 'imagens'}`)(v.refs.filter((r) => r.categoryIds.includes(id)).length)}
            onSave={(l) => {
              for (const c of v.categories.filter((x) => !x.archived)) {
                const now = l.find((r) => r.id === c.id)
                if (!now) removeCat.mutate(c, 'Categoria excluída')
                else if (now.name !== c.name) updateCat.mutate({ id: c.id, patch: { name: now.name } })
              }
            }}
            onClose={() => setCatsOpen(false)}
          />
        )}
      </ToolbarRow>
      {!list.length ? (
        <Empty action={!v.refs.length ? <ImportButton variant="primary" label="Importar as primeiras imagens" /> : undefined}>{v.refs.length ? 'Nada com esses filtros.' : 'O Arquivo visual está vazio. Importe imagens do aparelho (pode escolher várias de uma vez) ou crie uma referência só com link e descrição.'}</Empty>
      ) : views.view === 'sections' ? (
        <Universe v={v} list={list} onOpen={(id) => openItem('referencia', id)} onEdit={setCatEdit} />
      ) : views.view === 'list' ? (
        <ul className="vi-ref-list">
          {list.map((r) => (
            <li key={r.id}>
              <button type="button" className="vi-ref-row" onClick={() => openItem('referencia', r.id)}>
                <Photo src={r.image} alt="" className="vi-ref-thumb" fallback={<span className="vi-ref-thumb is-empty" />} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate">
                    {r.favorite ? '♥ ' : ''}
                    {r.title}
                  </b>
                  <small className="block truncate text-muted">{[r.date ? dateShort(r.date) : null, ...r.categoryIds.map((id) => catMap.get(id)?.name).filter(Boolean), ...r.tags].filter(Boolean).join(' · ')}</small>
                </span>
                {r.colors.length > 0 && <Swatches colors={r.colors} size="sm" />}
              </button>
            </li>
          ))}
        </ul>
      ) : views.view === 'timeline' ? (
        <Timeline list={list} onOpen={(id) => openItem('referencia', id)} />
      ) : (
        <ul className={cn(views.view === 'moodboard' ? 'vi-mural' : 'vi-gallery')}>
          {list.map((r) => (
            <li key={r.id}>
              <RefTile r={r} onOpen={() => openItem('referencia', r.id)} />
            </li>
          ))}
        </ul>
      )}
      {open && <RefDialog key={open.id} r={open} v={v} onClose={() => nav.setSub({ id: undefined })} />}
      {catEdit && <CategoryDialog cat={catEdit === 'nova' ? null : catEdit} v={v} onClose={() => setCatEdit(null)} onCreated={(id) => nav.setSub({ aba: id })} />}
    </div>
  )
}

function RefTile({ r, onOpen }: { r: VisualRef; onOpen: () => void }) {
  return (
    <div className="vi-ref-tile">
      <button type="button" className="vi-ref-tile-btn" onClick={onOpen} aria-label={r.title}>
        <Photo src={r.image} alt="" className="vi-ref-img" fallback={<span className="vi-ref-img is-empty">{r.title}</span>} />
        <span className="vi-ref-cap">{r.title}</span>
      </button>
      <FavStar on={r.favorite} label={r.title} className="vi-ref-fav" onChange={(on) => enqueue('visual_refs', 'update', r.id, { favorite: on, updatedAt: nowISO() })} />
    </div>
  )
}

function Universe({ v, list, onOpen, onEdit }: { v: Visual; list: VisualRef[]; onOpen: (id: string) => void; onEdit: (c: VisualCategory) => void }) {
  const cats = v.categories.filter((c) => !c.archived)
  const ids = new Set(cats.map((c) => c.id))
  const loose = list.filter((r) => !r.categoryIds.some((id) => ids.has(id)))
  return (
    <div className="flex flex-col gap-5">
      {cats.map((c) => {
        const items = list.filter((r) => r.categoryIds.includes(c.id))
        return (
          <section key={c.id} className="vi-universe" style={{ '--c': c.color ?? '#b5838d' } as CSSProperties}>
            <div className="vi-universe-head">
              <h3 className="vi-h3">
                {c.favorite ? '♥ ' : ''}
                {c.name} <small className="text-muted">({items.length})</small>
              </h3>
              {c.description && <p className="m-0 text-sm text-muted">{c.description}</p>}
              <Button size="sm" variant="ghost" className="ml-auto" onClick={() => onEdit(c)}>
                Editar
              </Button>
            </div>
            {items.length ? (
              <ul className="vi-gallery is-row">
                {items.map((r) => (
                  <li key={r.id}>
                    <RefTile r={r} onOpen={() => onOpen(r.id)} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-sm text-muted">Nenhuma referência nesta categoria ainda.</p>
            )}
          </section>
        )
      })}
      {loose.length > 0 && (
        <section className="vi-universe">
          <h3 className="vi-h3">Sem categoria</h3>
          <ul className="vi-gallery is-row">
            {loose.map((r) => (
              <li key={r.id}>
                <RefTile r={r} onOpen={() => onOpen(r.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {!cats.length && <Empty>Crie categorias (ex.: Florestas, Cinema francês, Cerâmica) para organizar o seu universo estético.</Empty>}
    </div>
  )
}

function Timeline({ list, onOpen }: { list: VisualRef[]; onOpen: (id: string) => void }) {
  const groups = new Map<string, VisualRef[]>()
  for (const r of list) {
    const k = (r.date ?? r.createdAt).slice(0, 7)
    groups.set(k, [...(groups.get(k) ?? []), r])
  }
  const fmt = (ym: string) => new Date(`${ym}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return (
    <div className="vi-timeline">
      {[...groups.entries()]
        .sort((a, b) => b[0].localeCompare(a[0]))
        .map(([k, items]) => (
          <section key={k}>
            <h3 className="vi-h4">{fmt(k)}</h3>
            <ul className="vi-gallery is-row">
              {items.map((r) => (
                <li key={r.id}>
                  <RefTile r={r} onOpen={() => onOpen(r.id)} />
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  )
}

/** As cores principais de uma imagem (feito no aparelho). */
async function extractColors(url: string, n = 5): Promise<string[]> {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = url
  await img.decode()
  const cv = document.createElement('canvas')
  cv.width = 60
  cv.height = 60
  const ctx = cv.getContext('2d')!
  ctx.drawImage(img, 0, 0, 60, 60)
  const d = ctx.getImageData(0, 0, 60, 60).data
  const buckets = new Map<string, { r: number; g: number; b: number; n: number }>()
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i]!
    const g = d[i + 1]!
    const b = d[i + 2]!
    const key = `${r >> 5}-${g >> 5}-${b >> 5}`
    const cur = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0 }
    cur.r += r
    cur.g += g
    cur.b += b
    cur.n++
    buckets.set(key, cur)
  }
  const hex = (x: number) => Math.round(x).toString(16).padStart(2, '0')
  return [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, n)
    .map((c) => `#${hex(c.r / c.n)}${hex(c.g / c.n)}${hex(c.b / c.n)}`)
}

function RefDialog({ r, v, onClose }: { r: VisualRef; v: Visual; onClose: () => void }) {
  const openItem = useOpenItem()
  const nav = useVisualNav()
  const update = useUpdate('visual_refs')
  const remove = useRemove('visual_refs')
  const updPanel = useUpdate('visual_panels')
  const insPal = useInsert('visual_palettes')
  const url = usePhotoUrl(r.image)
  const [err, setErr] = useState<string | null>(null)
  const set = (patch: Partial<VisualRef>) => update.mutate({ id: r.id, patch })
  const panels = v.panels.filter((p) => p.elements.some((e) => e.refId === r.id))
  const looks = v.looks.filter((l) => Object.values(l.parts).some((p) => p.refId === r.id))
  const cats = v.categories.filter((c) => !c.archived)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={r.title} side>
      <div className="flex flex-col gap-3">
        {r.image ? <Photo src={r.image} alt={r.title} className="vi-ref-big" /> : <PhotoField label="Imagem" value={[]} max={1} folder="identidade-visual" onChange={(v) => v[0] && set({ image: v[0] })} />}
        <div className="flex flex-wrap items-center gap-2">
          <FavStar on={r.favorite} label={r.title} onChange={(on) => set({ favorite: on })} />
          {url && (
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                setErr(null)
                try {
                  set({ colors: await extractColors(url) })
                } catch {
                  setErr('Não deu para ler as cores desta imagem.')
                }
              }}
            >
              Tirar as cores da imagem
            </Button>
          )}
          {r.colors.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => nav.go('biblioteca', { aba: 'paletas', id: insPal.mutate({ ...newPalette(v.palettes.length, r.colors), name: `Cores de ${r.title}`.slice(0, 120) }) })}>
              Criar paleta
            </Button>
          )}
        </div>
        {r.colors.length > 0 && <PaletteStrip colors={r.colors} />}
        {r.colors.length > 0 && <small className="text-muted">{r.colors.map(colorName).join(' · ')}</small>}
        {err && <p className="m-0 text-xs text-[color:var(--v-status-atrasado)]">{err}</p>}
        <TextField label="Título" defaultValue={r.title} maxLength={200} onBlur={(e) => e.target.value.trim() && e.target.value !== r.title && set({ title: e.target.value.trim() })} />
        <TextArea label="Descrição" defaultValue={r.description ?? ''} maxLength={4000} onBlur={(e) => e.target.value !== (r.description ?? '') && set({ description: e.target.value || null })} />
        <div className="flex items-end gap-2">
          <TextField className="flex-1" label="Link de origem" type="url" defaultValue={r.sourceUrl ?? ''} maxLength={2000} onBlur={(e) => e.target.value !== (r.sourceUrl ?? '') && set({ sourceUrl: e.target.value || null })} />
          {r.sourceUrl && /^https?:\/\//.test(r.sourceUrl) && (
            <a className="icon-btn" href={r.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label="Abrir o link">
              <ExternalLink aria-hidden />
            </a>
          )}
        </div>
        <TextField label="Data" type="date" defaultValue={r.date ?? ''} onBlur={(e) => e.target.value !== (r.date ?? '') && set({ date: e.target.value || null })} />
        <div className="field">
          <span className="field-label">Categorias</span>
          {cats.length ? (
            <div className="flex flex-wrap gap-1.5">
              {cats.map((c) => (
                <button key={c.id} type="button" className="chip" aria-pressed={r.categoryIds.includes(c.id)} onClick={() => set({ categoryIds: r.categoryIds.includes(c.id) ? r.categoryIds.filter((x) => x !== c.id) : [...r.categoryIds, c.id] })}>
                  {c.color && <i className="room-dot" style={{ background: c.color }} aria-hidden />}
                  {c.name}
                </button>
              ))}
            </div>
          ) : (
            <small className="text-muted">Crie categorias no botão “Categoria” do Arquivo.</small>
          )}
        </div>
        <TagInput label="Estilos ligados" values={r.styleKeys.map((k) => styleByKey(k)?.name ?? k)} suggestions={STYLES.map((s) => s.name)} onChange={(names) => set({ styleKeys: names.map((n) => STYLES.find((s) => s.name === n)?.key ?? n) })} />
        <TagInput label="Etiquetas" values={r.tags} onChange={(tags) => set({ tags })} max={40} maxLength={60} />
        <div className="field">
          <span className="field-label">Painéis com esta imagem</span>
          {panels.length ? (
            <ul className="vi-list">
              {panels.map((p) => (
                <li key={p.id} className="flex items-center gap-2">
                  <button type="button" className="pm-linkbtn flex-1 text-left" onClick={() => openItem('painel', p.id)}>
                    {p.name}
                  </button>
                  <Button size="sm" variant="ghost" onClick={() => updPanel.mutate({ id: p.id, patch: { elements: p.elements.filter((e) => e.refId !== r.id) } })}>
                    Tirar deste painel
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <small className="text-muted">Em nenhum painel ainda.</small>
          )}
          {looks.length > 0 && <small className="text-muted">Também ligada a {looks.length === 1 ? 'uma combinação' : `${looks.length} combinações`} do Laboratório.</small>}
        </div>
        <LinksBlock me={{ type: 'referencia', id: r.id }} name="esta referência" />
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => set({ archived: !r.archived })}>
            {r.archived ? 'Desarquivar' : 'Arquivar'}
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              if (!confirmDelete(`a referência “${r.title}”`, panels.length ? `Ela está em ${panels.length} ${panels.length === 1 ? 'painel' : 'painéis'}, que vão mostrar um espaço vazio.` : '')) return
              remove.mutate(r, 'Referência excluída')
              onClose()
            }}
          >
            <Trash2 className="h-4 w-4" aria-hidden /> Excluir
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

function CategoryDialog({ cat, v, onClose, onCreated }: { cat: VisualCategory | null; v: Visual; onClose: () => void; onCreated: (id: string) => void }) {
  const ins = useInsert('visual_categories')
  const update = useUpdate('visual_categories')
  const remove = useRemove('visual_categories')
  const [name, setName] = useState(cat?.name ?? '')
  const [desc, setDesc] = useState(cat?.description ?? '')
  const [color, setColor] = useState<string | null>(cat?.color ?? '#b5838d')
  const [kind, setKind] = useState<VisualCategory['kind']>(cat?.kind ?? 'universo')
  const save = () => {
    if (!name.trim()) return
    const data = { name: name.trim(), description: desc || null, color, kind }
    if (cat) update.mutate({ id: cat.id, patch: data })
    else onCreated(ins.mutate({ ...data, favorite: false, archived: false, position: v.categories.length }))
    onClose()
  }
  return (
    <Dialog side open onOpenChange={(o) => !o && onClose()} title={cat ? 'Editar categoria' : 'Nova categoria'} description="Sem limite de categorias. Apagar uma categoria nunca apaga as imagens.">
      <div className="flex flex-col gap-3">
        <TextField label="Nome" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        <TextArea label="Descrição" value={desc} maxLength={2000} onChange={(e) => setDesc(e.target.value)} />
        <ColorField label="Cor" value={color} onChange={setColor} allowNone />
        <SelectField
          label="Tipo"
          value={kind}
          onChange={(e) => setKind(e.target.value as VisualCategory['kind'])}
          options={[
            { value: 'universo', label: 'Universo estético (aparece em Meu universo)' },
            { value: 'arquivo', label: 'Só para organizar o Arquivo' },
          ]}
        />
        <div className="flex flex-wrap justify-between gap-2">
          {cat ? (
            <span className="flex gap-1">
              <Button variant="ghost" size="sm" onClick={() => (update.mutate({ id: cat.id, patch: { archived: !cat.archived } }), onClose())}>
                {cat.archived ? 'Desarquivar' : 'Arquivar'}
              </Button>
              <Button variant="danger" size="sm" onClick={() => confirmDelete(`a categoria “${cat.name}”`, 'As imagens continuam no Arquivo.') && (remove.mutate(cat, 'Categoria excluída'), onClose())}>
                Excluir
              </Button>
            </span>
          ) : (
            <span />
          )}
          <span className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button onClick={save} disabled={!name.trim()}>
              Salvar
            </Button>
          </span>
        </div>
      </div>
    </Dialog>
  )
}
