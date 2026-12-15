import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { ArrowLeft, ArrowRight, Copy, Crop, Plus, RefreshCw, Sparkles, Star, Trash2, X } from 'lucide-react'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import { useCollection } from '@/data/hooks'
import { deletePhoto, MediaError, uploadPhoto } from '@/data/media'
import type { WardrobeItem } from '@/domain/entities'
import { colorsInPalette, itemTitle, optName, type Opt } from '@/domain/wardrobe'
import { dateWithWeekday, formatCurrency, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { FavStar } from '../common/FavStar'
import { SubTabs, confirmDelete } from '../visual/parts'
import { Photo } from '../explore/PhotoField'
import { OptionChips, OptionSelect } from './parts'
import { PhotoButtons, PhotoEditor } from './PhotoEditor'
import { LookCanvas } from './lookView'
import { newItem, useWardrobeActions, useWardrobeNav, type Wardrobe } from './useWardrobe'
import { useWardrobeUI } from './ui'
import { LinksBlock } from '../links/LinksPanel'
import { ExpenseButton } from '../links/ExpenseButton'

export const PHOTO_FOLDER = 'guarda-roupa'
const MAX_PHOTOS = 12
type Tab = 'basicos' | 'caracteristicas' | 'compra' | 'uso' | 'ajustes'

/** A foto ainda aparece em algum look salvo? (aí o arquivo fica, para o look não perder a imagem) */
export const photoInLooks = (w: Wardrobe, ref: string) => w.looks.some((l) => l.elements.some((e) => e.photo === ref))

/** Sugestões de texto do que ela já escreveu em outras peças (marca, tamanho, loja). */
export function useHistory(w: Wardrobe, field: 'brand' | 'size' | 'store') {
  return useMemo(() => [...new Set(w.items.map((i) => i[field]?.trim()).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [w.items, field])
}

/** Ficha da peça: tudo opcional e salvo na hora. Fotos, características, compra e cuidado, uso e ajustes. */
export function ItemSheet({ w, item, onClose }: { w: Wardrobe; item: WardrobeItem; onClose: () => void }) {
  const act = useWardrobeActions()
  const ui = useWardrobeUI()
  const nav = useWardrobeNav()
  const [tab, setTab] = useState<Tab>('basicos')
  const set = (patch: Partial<WardrobeItem>) => act.updateItem(item.id, patch)
  const title = itemTitle(item, w.o)
  const u = w.usage.get(item.id)
  const looks = w.looks.filter((l) => l.itemIds.includes(item.id))
  const brands = useHistory(w, 'brand')
  const sizes = useHistory(w, 'size')
  const stores = useHistory(w, 'store')
  const fields = w.o.campo

  const duplicate = () => {
    // a cópia não leva as fotos (cada peça tem as dela) nem os usos
    const rest: Partial<WardrobeItem> = { ...item }
    for (const k of ['id', 'createdAt', 'updatedAt', 'deletedAt', 'userId'] as const) delete (rest as Record<string, unknown>)[k]
    const id = act.insertItem(newItem(w.o, { ...rest, name: item.name ? `${item.name} (cópia)` : '', photos: [], favorite: false, position: Date.now() }))
    nav.setSub({ id })
  }
  const remove = () => {
    if (!confirmDelete(`“${title}”`, looks.length ? `Os ${looks.length} looks com ela continuam salvos, com a peça marcada como indisponível.` : '')) return
    act.removeItem(item)
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} side title={title} eyebrow={optName(w.o, 'categoria', item.category) ?? 'Peça'} description="Tudo aqui é opcional e fica salvo sozinho.">
      <div className="gr-sheet">
        <div className="gr-sheet-top">
          <FavStar on={item.favorite} label={title} onChange={(v) => set({ favorite: v })} />
          <div className="gr-chips" role="group" aria-label="Estado">
            {w.o.estado.map((s) => (
              <button key={s.key} type="button" className="chip gr-chip gr-state-chip" style={{ '--c': s.color ?? '#5b3f94' } as CSSProperties} aria-pressed={item.status === s.key} onClick={() => set({ status: s.key })}>
                <i className="gr-dot" style={{ background: s.color ?? '#5b3f94' }} aria-hidden />
                {s.name}
              </button>
            ))}
          </div>
        </div>

        <PhotosEditor w={w} item={item} />

        {item.incomplete && (
          <div className="gr-todo">
            <span>Cadastro rápido: complete a ficha quando quiser.</span>
            <Button size="sm" variant="secondary" onClick={() => set({ incomplete: false })}>
              Ficha completa
            </Button>
          </div>
        )}

        <SubTabs<Tab>
          label="Partes da ficha"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'basicos', label: 'Básicos' },
            { value: 'caracteristicas', label: 'Características' },
            { value: 'compra', label: 'Compra e cuidado' },
            { value: 'uso', label: 'Uso', n: u?.count ?? 0 },
            { value: 'ajustes', label: 'Ajustes' },
          ]}
        />

        {tab === 'basicos' && (
          <div className="gr-form">
            <TextField label="Nome" value={item.name} maxLength={120} placeholder={itemTitle({ ...item, name: '' }, w.o)} onChange={(e) => set({ name: e.target.value })} />
            <OptionSelect o={w.o} kind="categoria" label="Categoria" value={item.category} none="Sem categoria" onChange={(v) => set({ category: v, subcategory: null })} />
            {item.category && <OptionChips o={w.o} kind="categoria" parent={item.category} multi={false} label="Subcategoria" value={item.subcategory ? [item.subcategory] : []} onChange={(v) => set({ subcategory: v[0] ?? null })} />}
            <TextField label="Tipo / modelo" hint="Ex.: cropped, pantalona, scarpin." value={item.kind ?? ''} maxLength={80} onChange={(e) => set({ kind: e.target.value || null })} />
            <OptionChips o={w.o} kind="cor" label="Cores" value={item.colors} onChange={(v) => set({ colors: v })} />
            <OptionChips o={w.o} kind="estampa" label="Estampa" value={item.patterns} onChange={(v) => set({ patterns: v })} />
            <div className="gr-two">
              <TextField label="Tamanho" list="gr-sizes" value={item.size ?? ''} maxLength={40} onChange={(e) => set({ size: e.target.value || null })} />
              <TextField label="Marca" list="gr-brands" value={item.brand ?? ''} maxLength={80} onChange={(e) => set({ brand: e.target.value || null })} />
            </div>
            <datalist id="gr-sizes">{sizes.map((s) => <option key={s} value={s} />)}</datalist>
            <datalist id="gr-brands">{brands.map((s) => <option key={s} value={s} />)}</datalist>
          </div>
        )}

        {tab === 'caracteristicas' && (
          <div className="gr-form">
            <OptionChips o={w.o} kind="material" label="Material" value={item.materials} onChange={(v) => set({ materials: v })} />
            <OptionChips o={w.o} kind="estacao" label="Estação" value={item.seasons} onChange={(v) => set({ seasons: v })} />
            <OptionChips o={w.o} kind="clima" label="Clima" value={item.climates} onChange={(v) => set({ climates: v })} />
            <OptionChips o={w.o} kind="estilo" label="Estilo" value={item.styles} onChange={(v) => set({ styles: v })} />
            <OptionChips o={w.o} kind="ocasiao" label="Ocasiões" value={item.occasions} onChange={(v) => set({ occasions: v })} />
            <OptionChips o={w.o} kind="etiqueta" label="Etiquetas" value={item.tags} onChange={(v) => set({ tags: v })} />
            <TextArea label="Observações" value={item.notes ?? ''} maxLength={4000} rows={3} onChange={(e) => set({ notes: e.target.value || null })} />
          </div>
        )}

        {tab === 'compra' && (
          <div className="gr-form">
            <div className="gr-two">
              <TextField label="Data da compra" type="date" value={item.acquiredOn ?? ''} onChange={(e) => set({ acquiredOn: e.target.value || null })} />
              <TextField
                label="Valor (R$)"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={item.price ?? ''}
                hint={item.price ? formatCurrency(item.price) : undefined}
                onChange={(e) => set({ price: e.target.value === '' ? null : Math.max(0, Math.round(Number(e.target.value) * 100) / 100) })}
              />
            </div>
            {item.price ? (
              <div className="flex flex-wrap items-center gap-2">
                <ExpenseButton me={{ type: 'peca', id: item.id }} kind="roupa" description={[itemTitle(item, w.o), item.store].filter(Boolean).join(' · ')} amount={item.price} date={item.acquiredOn ?? todayISO()} />
                <small className="text-muted">Abre o gasto já preenchido em Finanças; você confere antes de registrar.</small>
              </div>
            ) : null}
            <TextField label="Loja" list="gr-stores" value={item.store ?? ''} maxLength={120} onChange={(e) => set({ store: e.target.value || null })} />
            <datalist id="gr-stores">{stores.map((s) => <option key={s} value={s} />)}</datalist>
            <LocationSelect w={w} value={item.location} onChange={(v) => set({ location: v })} />
            <TextArea label="Cuidados" hint="Lavagem, passar, guardar…" value={item.care ?? ''} maxLength={2000} rows={3} onChange={(e) => set({ care: e.target.value || null })} />
          </div>
        )}

        {tab === 'uso' && <UsageTab w={w} item={item} />}

        {tab === 'ajustes' && (
          <div className="gr-form">
            <TextArea label="Caimento" hint="Como veste em você: largo, justo, comprimento…" value={item.fit ?? ''} maxLength={2000} rows={3} onChange={(e) => set({ fit: e.target.value || null })} />
            <div className="gr-field">
              <span className="field-label">Conforto</span>
              <div className="gr-chips" role="group" aria-label="Conforto">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" className="chip gr-chip" aria-pressed={item.comfort === n} onClick={() => set({ comfort: item.comfort === n ? null : n })}>
                    {n} {['', 'desconfortável', 'pouco', 'ok', 'confortável', 'muito confortável'][n]}
                  </button>
                ))}
              </div>
            </div>
            {fields.map((f) => (
              <CustomField key={f.key} w={w} field={f} value={item.custom[f.key]} onChange={(v) => set({ custom: { ...item.custom, [f.key]: v } })} />
            ))}
            <p className="text-xs text-muted">
              Para criar campos seus (texto, número, data, seleção), vá em <b>Organizar › Campos da ficha</b>.
            </p>
          </div>
        )}

        {looks.length > 0 && tab !== 'uso' && (
          <section className="gr-sheet-looks">
            <span className="field-label">Em {looks.length} {looks.length === 1 ? 'look' : 'looks'}</span>
            <div className="gr-look-row is-small">
              {looks.slice(0, 6).map((l) => (
                <button key={l.id} type="button" className="gr-look-mini" onClick={() => ui.openLook(l.id)}>
                  <LookCanvas look={l} itemById={w.itemById} o={w.o} />
                  <b>{l.name}</b>
                </button>
              ))}
            </div>
          </section>
        )}

        <PaletteNote w={w} item={item} />
        <LinksBlock me={{ type: 'peca', id: item.id }} name="esta peça" />

        <div className="gr-sheet-actions">
          <Button size="sm" variant="secondary" onClick={() => ui.openWear({ itemIds: [item.id] })}>
            <Plus aria-hidden /> Registrar uso
          </Button>
          <Button size="sm" variant="secondary" onClick={() => (onClose(), nav.go('looks', { peca: item.id }))}>
            Combinar com esta peça
          </Button>
          <Button size="sm" variant="secondary" onClick={duplicate}>
            <Copy aria-hidden /> Duplicar
          </Button>
          <Button size="sm" variant="danger" onClick={remove}>
            <Trash2 aria-hidden /> Excluir
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

/** Locais e sublocais numa lista só. */
export function LocationSelect({ w, value, onChange }: { w: Wardrobe; value: string | null | undefined; onChange: (v: string | null) => void }) {
  const tops = w.o.local.filter((l) => !l.parent)
  return (
    <label className="field">
      <span className="field-label">Onde fica guardada</span>
      <select className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">Sem local</option>
        {tops.map((t) => [
          <option key={t.key} value={t.key}>
            {t.name}
          </option>,
          ...w.o.local
            .filter((s) => s.parent === t.key)
            .map((s) => (
              <option key={s.key} value={s.key}>
                {'  ↳ '}
                {s.name}
              </option>
            )),
        ])}
      </select>
    </label>
  )
}

/** Um campo criado por ela (texto, número, data, seleção ou múltipla). */
function CustomField({ field, value, onChange }: { w: Wardrobe; field: Opt; value: unknown; onChange: (v: unknown) => void }) {
  const type = String(field.data.type ?? 'texto')
  const options = Array.isArray(field.data.options) ? (field.data.options as string[]) : []
  if (type === 'numero') return <TextField label={field.name} type="number" inputMode="decimal" value={typeof value === 'number' ? value : ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />
  if (type === 'data') return <TextField label={field.name} type="date" value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value || null)} />
  if (type === 'selecao' || type === 'multipla') {
    const cur = Array.isArray(value) ? (value as string[]) : typeof value === 'string' ? [value] : []
    const toggle = (x: string) => (type === 'multipla' ? onChange(cur.includes(x) ? cur.filter((y) => y !== x) : [...cur, x]) : onChange(cur[0] === x ? null : x))
    return (
      <div className="gr-field">
        <span className="field-label">{field.name}</span>
        <div className="gr-chips" role="group" aria-label={field.name}>
          {options.map((x) => (
            <button key={x} type="button" className="chip gr-chip" aria-pressed={cur.includes(x)} onClick={() => toggle(x)}>
              {x}
            </button>
          ))}
          {!options.length && <small className="text-muted">Sem opções: adicione em Organizar.</small>}
        </div>
      </div>
    )
  }
  return <TextField label={field.name} value={typeof value === 'string' ? value : ''} maxLength={500} onChange={(e) => onChange(e.target.value || null)} />
}

/** Fotos da peça: tirar/escolher, ordem, principal, recortar e ajustar, trocar e tirar (a peça fica). */
function PhotosEditor({ w, item }: { w: Wardrobe; item: WardrobeItem }) {
  const act = useWardrobeActions()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [edit, setEdit] = useState<number | null>(null)
  const swapIndex = useRef<number | null>(null)
  const swapInput = useRef<HTMLInputElement>(null)
  const visualRefs = useCollection('visual_refs').data ?? []
  const photos = item.photos
  const save = (next: string[]) => act.updateItem(item.id, { photos: next })
  const drop = (ref: string) => {
    // a foto só sai do armazenamento se nenhum look e nenhuma referência do Arquivo visual a usam
    if (!photoInLooks(w, ref) && !visualRefs.some((r) => r.image === ref && !r.deletedAt)) void deletePhoto(ref)
  }
  const upload = async (files: File[]) => {
    setBusy(true)
    setErr(null)
    const out = [...photos]
    for (const f of files.slice(0, MAX_PHOTOS - photos.length)) {
      try {
        out.push(await uploadPhoto(f, PHOTO_FOLDER))
      } catch (e) {
        setErr(e instanceof MediaError ? e.message : 'Não deu para enviar uma das fotos.')
      }
    }
    if (files.length > MAX_PHOTOS - photos.length) setErr(`Cada peça guarda até ${MAX_PHOTOS} fotos.`)
    save(out)
    setBusy(false)
  }
  const replace = async (i: number, file: File) => {
    setBusy(true)
    setErr(null)
    try {
      const ref = await uploadPhoto(file, PHOTO_FOLDER)
      const old = photos[i]!
      save(photos.map((p, j) => (j === i ? ref : p)))
      drop(old)
    } catch (e) {
      setErr(e instanceof MediaError ? e.message : 'Não deu para trocar a foto.')
    }
    setBusy(false)
  }
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= photos.length) return
    const next = [...photos]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    save(next)
  }
  return (
    <section className="gr-photos" aria-label="Fotos">
      {photos.length > 0 && (
        <ol className="gr-photo-list">
          {photos.map((ref, i) => (
            <li key={ref.slice(-48) + i} className={cn('gr-photo-item', i === 0 && 'is-main')}>
              <Photo src={ref} alt={i === 0 ? 'Foto principal' : `Foto ${i + 1}`} className="gr-photo-thumb" />
              {i === 0 && <span className="gr-photo-main">principal</span>}
              <div className="gr-photo-acts">
                {i > 0 && (
                  <button type="button" aria-label={`Tornar a foto ${i + 1} a principal`} title="Tornar principal" onClick={() => save([ref, ...photos.filter((_, j) => j !== i)])}>
                    <Star aria-hidden />
                  </button>
                )}
                <button type="button" aria-label={`Mover a foto ${i + 1} para trás`} title="Para trás" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowLeft aria-hidden />
                </button>
                <button type="button" aria-label={`Mover a foto ${i + 1} para frente`} title="Para frente" disabled={i === photos.length - 1} onClick={() => move(i, 1)}>
                  <ArrowRight aria-hidden />
                </button>
                <button type="button" aria-label={`Recortar e ajustar a foto ${i + 1}`} title="Recortar e ajustar" onClick={() => setEdit(i)}>
                  <Crop aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={`Trocar a foto ${i + 1}`}
                  title="Trocar"
                  onClick={() => {
                    swapIndex.current = i
                    swapInput.current?.click()
                  }}
                >
                  <RefreshCw aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={`Tirar a foto ${i + 1}`}
                  title="Tirar a foto"
                  onClick={() => {
                    if (!window.confirm('Tirar esta foto? A peça continua no acervo.')) return
                    save(photos.filter((_, j) => j !== i))
                    drop(ref)
                  }}
                >
                  <X aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <input
        ref={swapInput}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f && swapIndex.current !== null) void replace(swapIndex.current, f)
        }}
      />
      {photos.length < MAX_PHOTOS && <PhotoButtons busy={busy} onFiles={(f) => void upload(f)} labels={photos.length ? ['Tirar outra foto', 'Adicionar fotos'] : ['Tirar foto', 'Escolher fotos']} />}
      {err && (
        <p className="text-sm text-danger" role="alert">
          {err}
        </p>
      )}
      <PhotoEditor
        open={edit !== null}
        onOpenChange={(o) => !o && setEdit(null)}
        src={edit !== null ? (photos[edit] ?? null) : null}
        onApply={async (file) => {
          const i = edit!
          const ref = await uploadPhoto(file, PHOTO_FOLDER)
          const old = photos[i]!
          save(photos.map((p, j) => (j === i ? ref : p)))
          drop(old)
        }}
      />
    </section>
  )
}

/** Uso: quantas vezes, a última, o histórico (corrigir a data ou apagar) e os looks com ela. */
function UsageTab({ w, item }: { w: Wardrobe; item: WardrobeItem }) {
  const act = useWardrobeActions()
  const ui = useWardrobeUI()
  const u = w.usage.get(item.id)
  const today = todayISO()
  const list = w.wears.filter((x) => x.itemId === item.id).sort((a, b) => b.date.localeCompare(a.date))
  const looks = w.looks.filter((l) => l.itemIds.includes(item.id))
  return (
    <div className="gr-form">
      <div className="gr-usage-nums">
        <div>
          <b>{u?.count ?? 0}</b>
          <span>{u?.count === 1 ? 'vez usada' : 'vezes usada'}</span>
        </div>
        <div>
          <b>{u?.last ? dateWithWeekday(u.last, today) : '—'}</b>
          <span>última vez</span>
        </div>
        <div>
          <b>{looks.length}</b>
          <span>{looks.length === 1 ? 'look' : 'looks'}</span>
        </div>
      </div>
      <Button size="sm" variant="secondary" onClick={() => ui.openWear({ itemIds: [item.id] })}>
        <Plus aria-hidden /> Registrar uso
      </Button>
      <span className="field-label">Histórico</span>
      {list.length ? (
        <ul className="gr-history">
          {list.map((x) => {
            const look = x.lookId ? w.lookById.get(x.lookId) : undefined
            return (
              <li key={x.id}>
                <input type="date" className="input" aria-label="Data do uso" value={x.date} max={today} onChange={(e) => e.target.value && act.updateWear(x.id, { date: e.target.value })} />
                <small className="min-w-0 flex-1 truncate">{x.source === 'calendario' ? `pelo calendário${look ? ` · ${look.name}` : ''}` : look ? `à mão · ${look.name}` : 'à mão'}</small>
                <button type="button" className="gr-icon-btn" aria-label={`Apagar o uso de ${x.date}`} onClick={() => act.removeWear(x)}>
                  <Trash2 aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">Nenhum uso registrado. Marque “Usei” num look do calendário ou registre à mão.</p>
      )}
      <p className="text-xs text-muted">O mesmo dia conta uma vez só, mesmo com dois registros. Corrigir ou apagar um registro refaz as contas.</p>
    </div>
  )
}

/** Identidade Visual → peça: as cores da peça que estão na paleta salva pela Coloração (etiqueta “coloração”). */
function PaletteNote({ w, item }: { w: Wardrobe; item: WardrobeItem }) {
  const palettes = (useCollection('visual_palettes').data ?? []).filter((p) => !p.deletedAt && !p.archived && p.tags.includes('coloração'))
  const hexes = palettes.flatMap((p) => p.colors.map((c) => c.hex))
  if (!hexes.length || !item.colors.length) return null
  const inside = colorsInPalette(item, w.o, hexes)
  return (
    <p className="gr-palette-note">
      {inside.length ? (
        <>
          <Sparkles aria-hidden /> Na sua paleta da coloração: {inside.map((k) => optName(w.o, 'cor', k) ?? k).join(', ')}.
        </>
      ) : (
        <>As cores desta peça ficam fora da sua paleta da coloração. Se quiser, use longe do rosto.</>
      )}
    </p>
  )
}

