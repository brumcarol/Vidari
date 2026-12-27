import { useRef, useState } from 'react'
import { Crop, ImagePlus, Star, X } from 'lucide-react'
import { MediaError, uploadPhoto, usePhotoUrl } from '@/data/media'
import { cn } from '@/lib/cn'
import { PhotoEditor } from '../wardrobe/PhotoEditor'

/** Mostra uma foto guardada (pasta privada, modo local ou link). */
export function Photo({ src, alt, className, fallback }: { src: string | null | undefined; alt: string; className?: string; fallback?: React.ReactNode }) {
  const url = usePhotoUrl(src)
  const [broken, setBroken] = useState<string | null>(null)
  // link quebrado (ou expirado): mostra o lugar da foto em vez do ícone de imagem quebrada
  if (!url || broken === url) return <>{fallback ?? null}</>
  return <img src={url} alt={alt} className={className} loading="lazy" decoding="async" onError={() => setBroken(url)} />
}

/**
 * Fotos de um item: a primeira é a principal. Enviar, tirar e escolher a principal.
 * `uploaded` recebe as fotos novas (para apagar do armazenamento se ela cancelar).
 */
export function PhotoField({ label, value, onChange, folder, max = 8, onUploaded }: { label: string; value: string[]; onChange: (v: string[]) => void; folder: string; max?: number; onUploaded?: (ref: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [crop, setCrop] = useState<number | null>(null)
  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    setError(null)
    const out = [...value]
    for (const f of [...files].slice(0, max - value.length)) {
      try {
        const ref = await uploadPhoto(f, folder)
        out.push(ref)
        onUploaded?.(ref)
      } catch (e) {
        setError(e instanceof MediaError ? e.message : 'Não deu para enviar a foto.')
      }
    }
    onChange(out)
    setBusy(false)
    if (input.current) input.current.value = ''
  }
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="photo-grid">
        {value.map((ref, i) => (
          <figure key={ref.slice(-40) + i} className={cn('photo-thumb', i === 0 && 'is-main')}>
            <Photo src={ref} alt={i === 0 ? 'Foto principal' : `Foto ${i + 1}`} />
            {i === 0 ? (
              <figcaption>principal</figcaption>
            ) : (
              <button type="button" className="photo-act photo-act-left" aria-label={`Tornar a foto ${i + 1} a principal`} onClick={() => onChange([ref, ...value.filter((_, j) => j !== i)])}>
                <Star className="h-3.5 w-3.5" />
              </button>
            )}
            <button type="button" className="photo-act photo-act-crop" aria-label={`Enquadrar a foto ${i + 1}`} title="Enquadrar a foto" onClick={() => setCrop(i)}>
              <Crop className="h-3.5 w-3.5" />
            </button>
            <button type="button" className="photo-act" aria-label={`Tirar a foto ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>
              <X className="h-3.5 w-3.5" />
            </button>
          </figure>
        ))}
        {value.length < max && (
          <button type="button" className="photo-add" onClick={() => input.current?.click()} disabled={busy}>
            <ImagePlus className="h-5 w-5" aria-hidden />
            {busy ? 'Enviando…' : '+ foto'}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" multiple hidden aria-label={`Enviar ${label.toLowerCase()}`} onChange={(e) => void pick(e.target.files)} />
      {crop !== null && value[crop] && (
        <PhotoEditor
          open
          onOpenChange={(o) => !o && setCrop(null)}
          src={value[crop]!}
          onApply={async (file) => {
            const ref = await uploadPhoto(file, folder)
            onUploaded?.(ref)
            onChange(value.map((p, j) => (j === crop ? ref : p)))
          }}
        />
      )}
      {error && (
        <p role="alert" className="m-0 text-xs text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
    </div>
  )
}
