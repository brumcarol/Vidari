import { useCollection } from './hooks'
import { usePhotoUrl } from './media'

/**
 * Galeria de ícones (22/12): as imagens e GIFs que ela envia para usar como ícone ficam guardadas numa preferência
 * (`galeria-icones`), e qualquer ícone do app pode apontar para uma delas com `img:<id>` (curto: cabe nos campos de ícone).
 * O arquivo fica na pasta privada (`midia`), aberto com link temporário; no modo local, dentro do navegador.
 */
export const GALLERY_KEY = 'galeria-icones'
export const GALLERY_PREFIX = 'img:'
/** `hidden`: tirada da galeria (não aparece para escolher, mas o que já usa a imagem continua mostrando). */
export type GalleryItem = { id: string; ref: string; hidden?: boolean }

export const isGalleryIcon = (v: string | null | undefined): v is string => !!v && v.startsWith(GALLERY_PREFIX)
export const galleryValue = (item: GalleryItem) => GALLERY_PREFIX + item.id

const asItems = (v: unknown): GalleryItem[] => (Array.isArray(v) ? v.filter((x): x is GalleryItem => !!x && typeof x.id === 'string' && typeof x.ref === 'string') : [])

/** As imagens da galeria, da mais nova para a mais antiga. */
export function useIconGallery(): GalleryItem[] {
  const q = useCollection('preferences')
  const rec = (q.data ?? []).find((p) => p.key === GALLERY_KEY && !p.deletedAt)
  return asItems(rec?.data?.items)
}

/** Mostra um ícone da galeria (`img:<id>`); sem a imagem (apagada ou carregando), um círculo vazio do mesmo tamanho. */
export function GalleryImg({ value, className, alt = '' }: { value: string; className?: string; alt?: string }) {
  const items = useIconGallery()
  const item = items.find((i) => galleryValue(i) === value)
  return <GalleryRefImg src={item?.ref ?? null} className={className} alt={alt} />
}

/** Uma imagem guardada (ref `midia:` ou local), com o lugar vazio enquanto carrega. */
export function GalleryRefImg({ src, className, alt = '' }: { src: string | null; className?: string; alt?: string }) {
  const url = usePhotoUrl(src)
  if (!url) return <span className={['gal-icon is-empty', className].filter(Boolean).join(' ')} aria-hidden />
  return <img src={url} alt={alt} className={['gal-icon', className].filter(Boolean).join(' ')} loading="lazy" decoding="async" />
}
