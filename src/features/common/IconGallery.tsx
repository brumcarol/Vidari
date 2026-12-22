import { useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { GALLERY_KEY, galleryValue, GalleryRefImg, useIconGallery, type GalleryItem } from '@/data/iconGallery'
import { MediaError, uploadFile } from '@/data/media'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'
import { usePreference } from '../prefs/usePreference'

const ICON_MAX = 2 * 1024 * 1024
const ICON_TYPES = /^image\/(gif|png|webp|jpeg)$/

/** Guardar e tirar imagens da galeria de ícones (a preferência `galeria-icones`). */
export function useIconGalleryActions() {
  const all = useIconGallery()
  const items = all.filter((i) => !i.hidden)
  const pref = usePreference<{ items: GalleryItem[] }>(GALLERY_KEY, { items: [] })
  return {
    items,
    /** Põe uma imagem já enviada na galeria (sem repetir) e devolve o item. */
    add: (ref: string): GalleryItem => {
      const have = all.find((i) => i.ref === ref)
      if (have) {
        if (have.hidden) pref.save({ items: [{ id: have.id, ref }, ...all.filter((i) => i.id !== have.id)] })
        return have
      }
      const item = { id: newId().replace(/-/g, '').slice(0, 12), ref }
      pref.save({ items: [item, ...all] })
      return item
    },
    // some da galeria, mas o arquivo fica: o que já usa esta imagem como ícone continua igual
    remove: (id: string) => pref.save({ items: all.map((i) => (i.id === id ? { ...i, hidden: true } : i)) }),
  }
}

/** Envia uma imagem ou GIF para a galeria: valida o tipo e o tamanho e devolve o item novo. */
export async function uploadGalleryIcon(file: File, add: (ref: string) => GalleryItem): Promise<GalleryItem> {
  if (!ICON_TYPES.test(file.type)) throw new MediaError('Use um GIF, PNG, WebP ou JPG.')
  if (file.size > ICON_MAX) throw new MediaError('A imagem passa de 2 MB. Use uma menor.')
  const { ref } = await uploadFile(file, 'icones')
  return add(ref)
}

/**
 * “Minhas imagens”: o + envia uma imagem ou GIF (fica na galeria e já vira o ícone) e as imagens guardadas viram
 * ícone com um toque. O ✕ tira a imagem da galeria. `selected` é o ícone atual (`img:<id>` ou a ref da imagem).
 */
export function GalleryPicker({ selected, onPick, label = 'Minhas imagens' }: { selected?: string | null; onPick: (value: string, item: GalleryItem) => void; label?: string }) {
  const { items, add, remove } = useIconGalleryActions()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pick = async (f: File | undefined) => {
    if (!f) return
    setError(null)
    setBusy(true)
    try {
      const item = await uploadGalleryIcon(f, add)
      onPick(galleryValue(item), item)
    } catch (e) {
      setError(e instanceof MediaError ? e.message : 'Não deu para enviar a imagem. Tente de novo.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  return (
    <div className="gal-pick">
      <div className="gal-grid" role="group" aria-label={label}>
        <button type="button" className="gal-up" onClick={() => input.current?.click()} disabled={busy} aria-label="Enviar imagem ou GIF" title="Enviar imagem ou GIF">
          {busy ? <span className="text-xs">…</span> : <ImagePlus className="h-5 w-5" aria-hidden />}
        </button>
        {items.map((i, n) => {
          const on = selected === galleryValue(i) || selected === i.ref
          return (
            <span key={i.id} className={cn('gal-item', on && 'is-on')}>
              <button type="button" className="gal-opt" aria-pressed={on} aria-label={`Usar a imagem ${n + 1} da galeria`} onClick={() => onPick(galleryValue(i), i)}>
                <GalleryRefImg src={i.ref} />
              </button>
              <button type="button" className="gal-del" aria-label={`Tirar a imagem ${n + 1} da galeria`} title="Tirar da galeria" onClick={() => remove(i.id)}>
                <X className="h-3 w-3" aria-hidden />
              </button>
            </span>
          )
        })}
      </div>
      <input ref={input} type="file" accept="image/gif,image/png,image/webp,image/jpeg" hidden aria-label="Escolher a imagem do ícone" onChange={(e) => void pick(e.target.files?.[0])} />
      <p className="gal-hint">{error ?? (items.length ? 'Toque numa imagem para usar. GIF, PNG, WebP ou JPG até 2 MB.' : 'Nenhuma imagem ainda. O + envia um GIF, PNG, WebP ou JPG (até 2 MB), que fica guardado aqui para usar de novo.')}</p>
    </div>
  )
}
