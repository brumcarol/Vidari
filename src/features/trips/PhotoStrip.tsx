import { useRef, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { MediaError, uploadPhoto } from '@/data/media'
import { Photo } from '../explore/PhotoField'

/** Fotos em quadrinhos: toque abre grande, e lá dá para tirar. */
export function PhotoStrip({ label, title, value, onChange, max = 60 }: { label: string; title?: string; value: string[]; onChange: (v: string[]) => void; max?: number }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [big, setBig] = useState<number | null>(null)
  const pick = async (files: File[]) => {
    setBusy(true)
    setError(null)
    const out = [...value]
    for (const f of files.slice(0, max - value.length)) {
      try {
        out.push(await uploadPhoto(f, 'viagens'))
      } catch (e) {
        setError(e instanceof MediaError ? e.message : 'Não deu para enviar a foto.')
      }
    }
    if (out.length > value.length) onChange(out)
    setBusy(false)
  }
  return (
    <div role="group" aria-label={label} className="grid min-w-0 content-start gap-2">
      {title && <b className="ce-sm">{title}</b>}
      {value.length > 0 && (
        <div className="ce-photos">
          {value.map((p, i) => (
            <button key={p.slice(-40) + i} type="button" aria-label={`Abrir a foto ${i + 1}`} onClick={() => setBig(i)}>
              <Photo src={p} alt="" />
            </button>
          ))}
        </div>
      )}
      {error && (
        <p className="ce-sm" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="ce-b justify-self-start" disabled={busy || value.length >= max} onClick={() => input.current?.click()}>
        <ImagePlus aria-hidden /> {busy ? 'Enviando…' : 'Fotos'}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label={`Enviar: ${label.toLowerCase()}`}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ''
          void pick(files)
        }}
      />
      <Dialog open={big !== null} onOpenChange={(o) => !o && setBig(null)} title={title ?? label} wide>
        {big !== null && value[big] && (
          <div className="grid gap-3">
            <Photo src={value[big]} alt={`Foto ${big + 1} de ${value.length}`} className="max-h-[70vh] w-full rounded-2xl object-contain" />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="danger" onClick={() => (onChange(value.filter((_, j) => j !== big)), setBig(null))}>
                Tirar esta foto
              </Button>
              {value.length > 1 && (
                <span className="flex gap-2">
                  <Button variant="secondary" onClick={() => setBig((big + value.length - 1) % value.length)}>
                    Anterior
                  </Button>
                  <Button variant="secondary" onClick={() => setBig((big + 1) % value.length)}>
                    Próxima
                  </Button>
                </span>
              )}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}
