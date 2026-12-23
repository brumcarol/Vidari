import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, ImagePlus, Maximize2, Minimize2, Plus, Replace, Trash2, ZoomIn, ZoomOut } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useUpdate } from '@/data/hooks'
import { deletePhoto, MediaError, uploadPhoto } from '@/data/media'
import { PLACE_ITEM_KIND_LABELS, PLACE_ITEM_KINDS, PLACE_ITEM_STATUS_LABELS, type Place, type PlaceItem, type PlaceItemKind } from '@/domain/entities'
import { itemKindOf } from '@/domain/places'
import { cn } from '@/lib/cn'
import { priceLabel } from '../house/WishDialog'
import { Stars } from '../watch/parts'
import { Photo } from './PhotoField'
import { ItemFav } from './PlaceSections'
import { useOpenItem } from '../item/useOpenItem'
import { PlaceItemDialog, type PlaceItemDraft } from './PlaceItemDialog'

const MAX_PAGES = 12
const KIND_ICON: Record<PlaceItemKind, string> = { comida: '🍝', bebida: '🍷', produto: '🛍', experiencia: '✨' }

/**
 * O cardápio de folhear (Etapa 2, C1): as fotos do cardápio viram páginas, com setas, miniaturas, ampliar,
 * mudar a ordem, trocar ou tirar uma foto e tela cheia. Fica tudo em `places.menu_photos`, como antes.
 */
export function PlaceMenuViewer({ place, food }: { place: Place; food: boolean }) {
  const update = useUpdate('places')
  const pages = place.menuPhotos ?? []
  const [i, setI] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [full, setFull] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const addInput = useRef<HTMLInputElement>(null)
  const swapInput = useRef<HTMLInputElement>(null)
  const cur = Math.min(i, Math.max(0, pages.length - 1))
  const label = food ? 'Cardápio' : 'Fotos de preços e programação'
  const save = (menuPhotos: string[]) => update.mutate({ id: place.id, patch: { menuPhotos } })
  const go = (n: number) => {
    setI(Math.max(0, Math.min(pages.length - 1, n)))
    setZoom(1)
  }
  useEffect(() => {
    if (!full) return
    document.body.classList.add('es-full-open')
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFull(false)
      if (e.key === 'ArrowRight') go(cur + 1)
      if (e.key === 'ArrowLeft') go(cur - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.classList.remove('es-full-open')
      window.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full, cur, pages.length])
  const upload = async (files: FileList | null, replace: boolean) => {
    if (!files?.length) return
    setBusy(true)
    setError(null)
    try {
      if (replace) {
        const ref = await uploadPhoto(files[0]!, 'cardapio')
        const old = pages[cur]
        save(pages.map((p, k) => (k === cur ? ref : p)))
        if (old) void deletePhoto(old)
      } else {
        const out = [...pages]
        for (const f of [...files].slice(0, MAX_PAGES - pages.length)) out.push(await uploadPhoto(f, 'cardapio'))
        save(out)
        setI(out.length - 1)
      }
    } catch (e) {
      setError(e instanceof MediaError ? e.message : 'Não deu para enviar a foto.')
    }
    setBusy(false)
    if (addInput.current) addInput.current.value = ''
    if (swapInput.current) swapInput.current.value = ''
  }
  const move = (d: -1 | 1) => {
    const j = cur + d
    if (j < 0 || j >= pages.length) return
    const out = [...pages]
    ;[out[cur], out[j]] = [out[j]!, out[cur]!]
    save(out)
    setI(j)
  }
  const removeCur = () => {
    const old = pages[cur]
    if (!old || !window.confirm('Tirar esta foto do cardápio?')) return
    save(pages.filter((_, k) => k !== cur))
    void deletePhoto(old)
    setI(Math.max(0, cur - 1))
  }
  const inputs = (
    <>
      <input ref={addInput} type="file" accept="image/*" multiple hidden aria-label="Escolher fotos do cardápio" onChange={(e) => void upload(e.target.files, false)} />
      <input ref={swapInput} type="file" accept="image/*" hidden aria-label="Escolher a foto nova" onChange={(e) => void upload(e.target.files, true)} />
    </>
  )
  if (!pages.length)
    return (
      <div className="pmv-empty">
        {inputs}
        <p className="item-empty m-0">{food ? 'Tire fotos das páginas do cardápio: elas viram um cardápio de folhear, com zoom.' : 'Tire fotos de preços, programação ou folhetos: elas viram páginas de folhear.'}</p>
        <Button size="sm" onClick={() => addInput.current?.click()} disabled={busy}>
          <ImagePlus /> {busy ? 'Enviando…' : 'Pôr fotos'}
        </Button>
        {error && <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">{error}</p>}
      </div>
    )
  return (
    <section className={cn('pmv', full && 'is-full')} aria-label={label}>
      {inputs}
      <div className="pmv-bar">
        <span className="pmv-count" aria-live="polite">
          Página {cur + 1} de {pages.length}
        </span>
        <span className="flex-1" />
        <button type="button" className="icon-btn" aria-label="Diminuir" disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z - 0.5))}>
          <ZoomOut />
        </button>
        <button type="button" className="icon-btn" aria-label="Ampliar" disabled={zoom >= 3} onClick={() => setZoom((z) => Math.min(3, z + 0.5))}>
          <ZoomIn />
        </button>
        <button type="button" className="icon-btn" aria-label="Mover para antes" disabled={cur === 0} onClick={() => move(-1)}>
          <ArrowLeft />
        </button>
        <button type="button" className="icon-btn" aria-label="Mover para depois" disabled={cur === pages.length - 1} onClick={() => move(1)}>
          <ArrowRight />
        </button>
        <button type="button" className="icon-btn" aria-label="Trocar esta foto" disabled={busy} onClick={() => swapInput.current?.click()}>
          <Replace />
        </button>
        <button type="button" className="icon-btn" aria-label="Tirar esta foto" onClick={removeCur}>
          <Trash2 />
        </button>
        {pages.length < MAX_PAGES && (
          <button type="button" className="icon-btn" aria-label="Pôr mais fotos" disabled={busy} onClick={() => addInput.current?.click()}>
            <Plus />
          </button>
        )}
        <button type="button" className="icon-btn" aria-label={full ? 'Sair da tela cheia' : 'Tela cheia'} onClick={() => setFull((f) => !f)}>
          {full ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      <div className="pmv-stage">
        <button type="button" className="pmv-arrow is-prev" aria-label="Página anterior" disabled={cur === 0} onClick={() => go(cur - 1)}>
          <ChevronLeft />
        </button>
        <div className={cn('pmv-page', zoom > 1 && 'is-zoomed')} style={{ '--z': zoom } as CSSProperties} onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 2))}>
          <Photo key={pages[cur]} src={pages[cur]} alt={`${label}, página ${cur + 1}`} className="pmv-img" />
        </div>
        <button type="button" className="pmv-arrow is-next" aria-label="Próxima página" disabled={cur === pages.length - 1} onClick={() => go(cur + 1)}>
          <ChevronRight />
        </button>
      </div>
      {pages.length > 1 && (
        <div className="pmv-thumbs" role="group" aria-label="Páginas">
          {pages.map((ph, k) => (
            <button key={ph.slice(-40) + k} type="button" className="pmv-thumb" aria-label={`Página ${k + 1}`} aria-current={k === cur ? 'page' : undefined} onClick={() => go(k)}>
              <Photo src={ph} alt="" />
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">{error}</p>}
    </section>
  )
}

/**
 * Itens desejados (Etapa 2, C2): por tipo (comida, bebida, produto, experiência), com foto, preço, link e status.
 * “Virar avaliação” abre o mesmo item já como experimentado: é o mesmo registro, sem cópia.
 */
export function PlaceWishSection({ place, items, food }: { place: Place; items: PlaceItem[]; food: boolean }) {
  const [kind, setKind] = useState<PlaceItemKind | 'todos'>('todos')
  const [open, setOpen] = useState<{ item: PlaceItem; tried?: boolean } | null>(null)
  const openItem = useOpenItem()
  const [draft, setDraft] = useState<PlaceItemDraft | null>(null)
  const kindOf = (i: PlaceItem) => itemKindOf(i, food)
  const kinds = PLACE_ITEM_KINDS.filter((k) => items.some((i) => kindOf(i) === k))
  const shown = items.filter((i) => kind === 'todos' || kindOf(i) === kind).sort((a, b) => a.position - b.position)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="count-chips" role="group" aria-label="Tipo do item">
          <button type="button" className="chip count-chip" aria-pressed={kind === 'todos'} onClick={() => setKind('todos')}>
            Tudo <span className="count-chip-n">{items.length}</span>
          </button>
          {kinds.map((k) => (
            <button key={k} type="button" className="chip count-chip" aria-pressed={kind === k} onClick={() => setKind(k)}>
              <span aria-hidden>{KIND_ICON[k]}</span> {PLACE_ITEM_KIND_LABELS[k].many}
              <span className="count-chip-n">{items.filter((i) => kindOf(i) === k).length}</span>
            </button>
          ))}
        </div>
        <Button size="sm" className="ml-auto" onClick={() => setDraft({ placeId: place.id, kind: kind === 'todos' ? undefined : kind })}>
          <Plus /> Item desejado
        </Button>
      </div>
      {shown.length ? (
        <ul className="pw-list" aria-label="Itens desejados">
          {shown.map((it) => {
            const k = kindOf(it)
            return (
              <li key={it.id} className="pw-item">
                <button type="button" className="pw-pic" onClick={() => openItem('item', it.id)} aria-label={`Abrir ${it.name}`}>
                  <Photo src={it.photo} alt="" fallback={<span aria-hidden>{KIND_ICON[k]}</span>} />
                </button>
                <div className="pw-body">
                  <button type="button" className="pw-name" onClick={() => openItem('item', it.id)}>
                    {it.name}
                  </button>
                  <span className="pw-meta">
                    {[PLACE_ITEM_KIND_LABELS[k].one, it.category, it.price != null ? priceLabel(it.price) : null].filter(Boolean).join(' · ')}
                  </span>
                  <span className={cn('pitem-status', `is-${it.status}`)}>
                    {PLACE_ITEM_STATUS_LABELS[it.status]}
                    {it.status === 'experimentei' && it.rating ? (
                      <>
                        {' '}
                        <Stars value={it.rating} />
                      </>
                    ) : null}
                  </span>
                  <span className="pw-acts">
                    {it.status === 'experimentei' ? (
                      <button type="button" className="pw-link" onClick={() => openItem('item', it.id)}>
                        Ver avaliação →
                      </button>
                    ) : (
                      <button type="button" className="pw-link" onClick={() => setOpen({ item: it, tried: true })}>
                        Virar avaliação →
                      </button>
                    )}
                    {it.url && /^https?:\/\//i.test(it.url) && (
                      <a className="pw-link" href={it.url} target="_blank" rel="noopener noreferrer">
                        Link ↗
                      </a>
                    )}
                  </span>
                </div>
                <ItemFav item={it} className="pw-fav" />
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="item-empty">{items.length ? 'Nada deste tipo.' : food ? 'Ponha aqui os pratos, bebidas e experiências que quer provar, com foto, preço e link. Depois de experimentar, “Virar avaliação”.' : 'Ponha aqui o que quer comprar, ver ou fazer lá, com foto, preço e link.'}</p>
      )}
      <PlaceItemDialog item={open?.item ?? null} tried={open?.tried} draft={draft} food={food} onOpenChange={(o) => !o && (setOpen(null), setDraft(null))} />
    </div>
  )
}
