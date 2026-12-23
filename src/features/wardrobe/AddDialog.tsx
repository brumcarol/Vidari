import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { Button, Dialog, Segmented, TextField } from '@/design-system/components'
import { MediaError, uploadPhoto } from '@/data/media'
import type { WardrobeItem } from '@/domain/entities'
import { nearestColorOptions, optName } from '@/domain/wardrobe'
import { extractColors } from '@/lib/palette-from-image'
import { ColorDot, OptionChips } from './parts'
import { PhotoButtons } from './PhotoEditor'
import { LocationSelect, PHOTO_FOLDER, useHistory } from './ItemSheet'
import { newItem, useWardrobeActions, type Wardrobe } from './useWardrobe'

export type Pending = { id: string; file: File; url: string }
let n = 0
export const toPending = (files: File[]): Pending[] => files.map((file) => ({ id: `p${Date.now()}${n++}`, file, url: URL.createObjectURL(file) }))

/** O meio da foto (onde a peça costuma estar), para o fundo não pesar na leitura das cores. */
export async function centerOf(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const cw = Math.round(bmp.width * 0.6)
  const ch = Math.round(bmp.height * 0.6)
  const s = Math.min(1, 240 / Math.max(cw, ch))
  const cv = document.createElement('canvas')
  cv.width = Math.max(1, Math.round(cw * s))
  cv.height = Math.max(1, Math.round(ch * s))
  cv.getContext('2d')!.drawImage(bmp, (bmp.width - cw) / 2, (bmp.height - ch) / 2, cw, ch, 0, 0, cv.width, cv.height)
  bmp.close?.()
  return new Promise((ok, bad) => cv.toBlob((b) => (b ? ok(b) : bad(new Error('foto'))), 'image/png'))
}

/** Fotos escolhidas e ainda não enviadas (miniaturas com “tirar”). */
export function PendingStrip({ list, onRemove }: { list: Pending[]; onRemove: (id: string) => void }) {
  if (!list.length) return null
  return (
    <ol className="gr-pending">
      {list.map((p, i) => (
        <li key={p.id}>
          <img src={p.url} alt={i === 0 ? 'Foto principal' : `Foto ${i + 1}`} />
          {i === 0 && <span className="gr-photo-main">principal</span>}
          <button type="button" aria-label={`Tirar a foto ${i + 1}`} onClick={() => onRemove(p.id)}>
            <X aria-hidden />
          </button>
        </li>
      ))}
    </ol>
  )
}

/** Envia as fotos uma a uma; devolve as que deram certo e a mensagem do erro, se houve. */
export async function uploadAll(list: Pending[]): Promise<{ refs: string[]; error: string | null }> {
  const refs: string[] = []
  let error: string | null = null
  for (const p of list) {
    try {
      refs.push(await uploadPhoto(p.file, PHOTO_FOLDER))
    } catch (e) {
      error = e instanceof MediaError ? e.message : 'Não deu para enviar uma das fotos.'
    }
  }
  return { refs, error }
}

type Draft = Partial<Pick<WardrobeItem, 'name' | 'category' | 'subcategory' | 'colors' | 'patterns' | 'size' | 'brand' | 'styles' | 'occasions' | 'seasons' | 'location' | 'status'>>

/**
 * Cadastrar uma peça. Rápido: foto + categoria (a ficha fica marcada para completar).
 * Guiado: passo a passo, com as cores lidas da própria foto para ela conferir.
 */
export function AddDialog({ w, mode, onMode, onClose }: { w: Wardrobe; mode: 'rapido' | 'guiado'; onMode: (m: 'rapido' | 'guiado') => void; onClose: () => void }) {
  const act = useWardrobeActions()
  const [files, setFiles] = useState<Pending[]>([])
  const [d, setD] = useState<Draft>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [saved, setSaved] = useState(0)
  const [read, setRead] = useState<{ key: string; hex: string }[] | null>(null)
  const [reading, setReading] = useState(false)
  const brands = useHistory(w, 'brand')
  const sizes = useHistory(w, 'size')
  const urls = useRef<string[]>([])
  urls.current = files.map((f) => f.url)
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const first = files[0]?.file
  useEffect(() => {
    if (mode !== 'guiado' || !first) return setRead(null)
    let alive = true
    setReading(true)
    centerOf(first)
      .then((b) => extractColors(b, 5))
      .then((sw) => alive && setRead(nearestColorOptions(sw, w.o)))
      .catch(() => alive && setRead([]))
      .finally(() => alive && setReading(false))
    return () => {
      alive = false
    }
  }, [first, mode, w.o])

  const set = (patch: Draft) => setD({ ...d, ...patch })
  const reset = () => {
    files.forEach((f) => URL.revokeObjectURL(f.url))
    setFiles([])
    setD(mode === 'rapido' ? { category: d.category } : {})
    setRead(null)
  }
  const save = async (again: boolean) => {
    setBusy(true)
    setErr(null)
    const { refs, error } = await uploadAll(files)
    if (error && !refs.length && files.length) {
      setErr(error)
      setBusy(false)
      return
    }
    act.insertItem(newItem(w.o, { ...d, name: (d.name ?? '').trim(), photos: refs, incomplete: mode === 'rapido' }))
    setSaved((s) => s + 1)
    setBusy(false)
    if (error) setErr(`${error} A peça foi salva com as outras fotos.`)
    if (again) reset()
    else onClose()
  }
  const canSave = files.length > 0 || !!d.category || !!d.name?.trim()

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Cadastrar peça" description={mode === 'rapido' ? 'Foto e categoria. O resto você completa depois, se quiser.' : 'Passo a passo, tudo opcional.'}>
      <form className="gr-add" onSubmit={(e) => (e.preventDefault(), canSave && !busy && void save(false))}>
        <Segmented label="Jeito de cadastrar" value={mode} onChange={onMode} options={[{ value: 'rapido', label: 'Rápido' }, { value: 'guiado', label: 'Guiado' }]} />
        {saved > 0 && (
          <p className="gr-ok" role="status">
            {saved === 1 ? '1 peça salva.' : `${saved} peças salvas.`} Pode cadastrar a próxima.
          </p>
        )}
        <section className="gr-step">
          <span className="gr-step-n">1</span>
          <div className="gr-step-body">
            <span className="field-label">Fotos da peça (a primeira é a principal)</span>
            <PendingStrip list={files} onRemove={(id) => setFiles(files.filter((f) => f.id !== id))} />
            {files.length < 12 && <PhotoButtons busy={busy} onFiles={(f) => setFiles([...files, ...toPending(f)].slice(0, 12))} labels={files.length ? ['Tirar outra', 'Mais fotos'] : ['Tirar foto', 'Escolher fotos']} />}
          </div>
        </section>
        <section className="gr-step">
          <span className="gr-step-n">2</span>
          <div className="gr-step-body">
            <OptionChips o={w.o} kind="categoria" multi={false} label="Categoria" value={d.category ? [d.category] : []} onChange={(v) => set({ category: v[0] ?? null, subcategory: null })} />
            {d.category && <OptionChips o={w.o} kind="categoria" parent={d.category} multi={false} label="Subcategoria (opcional)" value={d.subcategory ? [d.subcategory] : []} onChange={(v) => set({ subcategory: v[0] ?? null })} />}
          </div>
        </section>
        {mode === 'rapido' ? (
          <TextField label="Nome (opcional)" value={d.name ?? ''} maxLength={120} onChange={(e) => set({ name: e.target.value })} />
        ) : (
          <>
            <section className="gr-step">
              <span className="gr-step-n">3</span>
              <div className="gr-step-body">
                {first && (
                  <div className="gr-read" aria-live="polite">
                    {reading && <small className="text-muted">Lendo as cores do meio da foto…</small>}
                    {read && read.length > 0 && (
                      <>
                        <small>Cores que aparecem na foto (toque para marcar; luz e fundo podem mudar o tom):</small>
                        <div className="gr-chips">
                          {read.map((r) => (
                            <button key={r.key} type="button" className="chip gr-chip" aria-pressed={(d.colors ?? []).includes(r.key)} onClick={() => set({ colors: (d.colors ?? []).includes(r.key) ? (d.colors ?? []).filter((x) => x !== r.key) : [...(d.colors ?? []), r.key] })}>
                              <ColorDot o={w.o} k={r.key} />
                              {optName(w.o, 'cor', r.key)}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    {read && read.length === 0 && !reading && <small className="text-muted">Não deu para ler as cores desta foto: escolha abaixo.</small>}
                  </div>
                )}
                <OptionChips o={w.o} kind="cor" label="Cores" value={d.colors ?? []} onChange={(v) => set({ colors: v })} />
                <OptionChips o={w.o} kind="estampa" label="Estampa" value={d.patterns ?? []} onChange={(v) => set({ patterns: v })} />
              </div>
            </section>
            <section className="gr-step">
              <span className="gr-step-n">4</span>
              <div className="gr-step-body">
                <TextField label="Nome" value={d.name ?? ''} maxLength={120} onChange={(e) => set({ name: e.target.value })} />
                <div className="gr-two">
                  <TextField label="Tamanho" list="gr-add-sizes" value={d.size ?? ''} maxLength={40} onChange={(e) => set({ size: e.target.value || null })} />
                  <TextField label="Marca" list="gr-add-brands" value={d.brand ?? ''} maxLength={80} onChange={(e) => set({ brand: e.target.value || null })} />
                </div>
                <datalist id="gr-add-sizes">{sizes.map((s) => <option key={s} value={s} />)}</datalist>
                <datalist id="gr-add-brands">{brands.map((s) => <option key={s} value={s} />)}</datalist>
              </div>
            </section>
            <section className="gr-step">
              <span className="gr-step-n">5</span>
              <div className="gr-step-body">
                <OptionChips o={w.o} kind="estilo" label="Estilo" value={d.styles ?? []} onChange={(v) => set({ styles: v })} />
                <OptionChips o={w.o} kind="ocasiao" label="Ocasiões" value={d.occasions ?? []} onChange={(v) => set({ occasions: v })} />
                <OptionChips o={w.o} kind="estacao" label="Estação" value={d.seasons ?? []} onChange={(v) => set({ seasons: v })} />
                <LocationSelect w={w} value={d.location} onChange={(v) => set({ location: v })} />
              </div>
            </section>
          </>
        )}
        {err && (
          <p className="text-sm text-danger" role="alert">
            {err}
          </p>
        )}
        <div className="gr-dialog-foot">
          <Button variant="ghost" onClick={onClose}>
            {saved ? 'Fechar' : 'Cancelar'}
          </Button>
          <Button variant="secondary" disabled={!canSave || busy} onClick={() => void save(true)}>
            Salvar e cadastrar outra
          </Button>
          <Button type="submit" disabled={!canSave || busy}>
            {busy ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
