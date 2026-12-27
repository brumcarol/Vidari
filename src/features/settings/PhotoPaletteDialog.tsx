import type { TokenValues } from '@/design-system/tokens/definitions'
import { useEffect, useMemo, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { Button, Dialog, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useInsert } from '@/data/hooks'
import { useAppearanceDraft } from '@/design-system/theme/store'
import { isDarkColor, menuColor } from '@/design-system/theme/engine'
import { extractColors, paletteFromColors, type Swatch } from '@/lib/palette-from-image'

/**
 * Criar paleta a partir de uma foto (ex.: uma paleta do Pinterest).
 * A imagem é lida só no aparelho; nada é enviado.
 */
export function PhotoPaletteDialog({ open, onOpenChange, onUse }: { open: boolean; onOpenChange: (o: boolean) => void; /** só devolve as cores (na página de criar a paleta) */ onUse?: (t: TokenValues) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Paleta a partir de uma foto" description="Use a imagem de uma paleta (do Pinterest, por exemplo). As cores são lidas aqui no seu aparelho; a foto não é enviada nem guardada.">
      {open && <Body onDone={() => onOpenChange(false)} onUse={onUse} />}
    </Dialog>
  )
}

function Body({ onDone, onUse }: { onDone: () => void; onUse?: (t: TokenValues) => void }) {
  const setMany = useAppearanceDraft((s) => s.setMany)
  const insert = useInsert('palettes')
  const [image, setImage] = useState<string | null>(null)
  const [swatches, setSwatches] = useState<Swatch[]>([])
  const [brand, setBrand] = useState<number | undefined>(undefined)
  const [name, setName] = useState('Paleta da foto')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = async (blob: Blob | null | undefined) => {
    if (!blob || !blob.type.startsWith('image/')) return setError('Escolha um arquivo de imagem (JPG, PNG ou WebP).')
    if (blob.size > 15 * 1024 * 1024) return setError('Imagem muito grande (máximo 15 MB).')
    setError(null)
    setBusy(true)
    try {
      const sw = await extractColors(blob)
      if (sw.length === 0) throw new Error('Nenhuma cor encontrada na imagem.')
      setSwatches(sw)
      setBrand(undefined)
      setImage((old) => {
        if (old) URL.revokeObjectURL(old)
        return URL.createObjectURL(blob)
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível ler a imagem.')
    } finally {
      setBusy(false)
    }
  }

  // colar a imagem (Ctrl+V / Cmd+V) depois de copiar no Pinterest
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'))
      if (item) {
        e.preventDefault()
        void load(item.getAsFile())
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])
  useEffect(() => () => void (image && URL.revokeObjectURL(image)), [image])

  const tokens = useMemo(() => (swatches.length ? paletteFromColors(swatches, brand) : null), [swatches, brand])

  return (
    <div className="flex flex-col gap-4">
      <label
        className="photo-drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          void load(e.dataTransfer.files[0])
        }}
      >
        {image ? <img src={image} alt="Imagem escolhida para a paleta" className="max-h-40 max-w-full rounded-md object-contain" /> : <ImagePlus className="h-8 w-8 text-ornament" aria-hidden="true" />}
        <span className="text-sm font-semibold">{busy ? 'Lendo as cores…' : image ? 'Trocar imagem' : 'Escolher imagem'}</span>
        <span className="text-xs text-muted">ou arraste aqui, ou copie a imagem no Pinterest e cole (Ctrl+V)</span>
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => void load(e.target.files?.[0])} />
      </label>
      <p className="m-0 text-xs text-muted">No celular: no Pinterest, toque nos três pontinhos › Baixar imagem; depois escolha a foto aqui.</p>

      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}

      {swatches.length > 0 && tokens && (
        <>
          <div>
            <p className="m-0 mb-1.5 text-sm font-semibold">Cores da foto · toque para escolher a cor principal</p>
            <div className="flex flex-wrap gap-2">
              {swatches.map((s, i) => (
                <button key={s.hex + i} type="button" onClick={() => setBrand(i)} aria-pressed={brand === i} aria-label={`Usar ${s.hex} como cor principal`} className="photo-swatch" style={{ background: s.hex }} />
              ))}
            </div>
          </div>
          <div>
            <p className="m-0 mb-1.5 text-sm font-semibold">Paleta gerada</p>
            <div className="overflow-hidden rounded-md border border-line" style={{ background: tokens['color.bg'] }}>
              <div className="flex">
                <div className="w-16 shrink-0 p-2 text-[0.625rem]" style={{ background: menuColor(tokens['card.bg']!, tokens['color.ink']!, isDarkColor(tokens['color.bg']!)), color: tokens['menu.ink'] }}>
                  Menu
                </div>
                <div className="flex-1 p-2.5">
                  <div className="rounded-md p-2.5" style={{ background: tokens['card.bg'], border: `1px solid ${tokens['card.border']}` }}>
                    <div className="font-display text-lg font-semibold" style={{ color: tokens['color.ink'] }}>
                      Título
                    </div>
                    <div className="text-xs" style={{ color: tokens['color.muted'] }}>
                      Texto secundário
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="rounded-md px-2.5 py-1 text-xs font-semibold" style={{ background: tokens['color.brand'], color: tokens['color.brandInk'] }}>
                        Botão
                      </span>
                      <span className="text-xs font-semibold" style={{ color: tokens['color.strong'] }}>
                        Destaque
                      </span>
                      <span style={{ color: tokens['color.ornament'] }}>✦</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <p className="m-0 mt-1.5 text-xs text-muted">Os tons foram ajustados para o tema claro e para os textos ficarem legíveis. As cores dos pilares e dos status não mudam.</p>
          </div>
          {onUse ? (
            <Button className="self-end" onClick={() => (onUse(tokens), onDone())}>
              Usar estas cores
            </Button>
          ) : (
            <>
          <TextField label="Nome da paleta" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setMany(tokens)
                onDone()
              }}
            >
              Só ver na prévia
            </Button>
            <Button
              disabled={!name.trim()}
              onClick={() => {
                insert.mutate({ name: name.trim(), tokens })
                setMany(tokens)
                toast({ message: `Paleta “${name.trim()}” salva em Minhas paletas.` })
                onDone()
              }}
            >
              Salvar em Minhas paletas
            </Button>
          </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
