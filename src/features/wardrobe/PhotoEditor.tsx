import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { Camera, ImagePlus, RotateCcw, RotateCw } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { usePhotoUrl } from '@/data/media'
import { cn } from '@/lib/cn'

/** Dois botões: tirar foto (abre a câmera no celular) e escolher do aparelho (várias de uma vez, se quiser). */
export function PhotoButtons({ onFiles, multiple = true, busy, size = 'sm', labels = ['Tirar foto', 'Escolher fotos'] }: { onFiles: (files: File[]) => void; multiple?: boolean; busy?: boolean; size?: 'sm' | 'md'; labels?: [string, string] }) {
  const cam = useRef<HTMLInputElement>(null)
  const gal = useRef<HTMLInputElement>(null)
  const take = (l: FileList | null, el: HTMLInputElement | null) => {
    const files = [...(l ?? [])]
    if (el) el.value = ''
    if (files.length) onFiles(files)
  }
  return (
    <div className="flex flex-wrap gap-2">
      <input ref={cam} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => take(e.target.files, cam.current)} />
      <input ref={gal} type="file" accept="image/*" multiple={multiple} className="sr-only" aria-label={labels[1]} onChange={(e) => take(e.target.files, gal.current)} />
      <Button size={size} disabled={busy} onClick={() => cam.current?.click()}>
        <Camera aria-hidden /> {labels[0]}
      </Button>
      <Button size={size} variant="secondary" disabled={busy} onClick={() => gal.current?.click()}>
        <ImagePlus aria-hidden /> {busy ? 'Enviando…' : labels[1]}
      </Button>
    </div>
  )
}

type Box = { x: number; y: number; w: number; h: number }
const ASPECTS: { key: string; label: string; r: number | null }[] = [
  { key: 'livre', label: 'Livre', r: null },
  { key: '34', label: '3:4', r: 3 / 4 },
  { key: '11', label: '1:1', r: 1 },
]
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** Gira a imagem (0, 90, 180, 270) num canvas do tamanho pedido. */
function rotated(bmp: ImageBitmap, rot: number, maxSide: number) {
  const s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * s)
  const h = Math.round(bmp.height * s)
  const side = rot % 180 !== 0
  const cv = document.createElement('canvas')
  cv.width = side ? h : w
  cv.height = side ? w : h
  const ctx = cv.getContext('2d')!
  ctx.translate(cv.width / 2, cv.height / 2)
  ctx.rotate((rot * Math.PI) / 180)
  ctx.drawImage(bmp, -w / 2, -h / 2, w, h)
  return cv
}

/** Brilho e contraste nos pixels (funciona em todos os navegadores, inclusive no iPhone). */
function adjust(cv: HTMLCanvasElement, bright: number, contrast: number) {
  if (bright === 1 && contrast === 1) return
  const ctx = cv.getContext('2d')!
  const img = ctx.getImageData(0, 0, cv.width, cv.height)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = clamp(((d[i + k]! * bright - 128) * contrast + 128) | 0, 0, 255)
  ctx.putImageData(img, 0, 0)
}

/**
 * Recortar e ajustar uma foto: quadro com cantos para arrastar, formatos 3:4, 1:1 ou livre,
 * girar e brilho/contraste. O resultado vira uma foto nova; a original só sai quando você aplica.
 */
export function PhotoEditor({ open, onOpenChange, src, onApply }: { open: boolean; onOpenChange: (o: boolean) => void; src: string | null; onApply: (file: File) => Promise<void> }) {
  const url = usePhotoUrl(src)
  const [bmp, setBmp] = useState<ImageBitmap | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [rot, setRot] = useState(0)
  const [bright, setBright] = useState(1)
  const [contrast, setContrast] = useState(1)
  const [aspect, setAspect] = useState('livre')
  const [box, setBox] = useState<Box>({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 })
  const [busy, setBusy] = useState(false)
  const preview = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const drag = useRef<{ mode: 'move' | 'nw' | 'ne' | 'sw' | 'se'; px: number; py: number; start: Box } | null>(null)

  useEffect(() => {
    if (!open || !url) return
    let alive = true
    setErr(null)
    fetch(url)
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b))
      .then((b) => alive && setBmp(b))
      .catch(() => alive && setErr('Não deu para abrir esta foto para editar.'))
    return () => {
      alive = false
    }
  }, [open, url])

  useEffect(() => {
    if (!bmp || !preview.current) return
    const cv = rotated(bmp, rot, 700)
    const p = preview.current
    p.width = cv.width
    p.height = cv.height
    p.getContext('2d')!.drawImage(cv, 0, 0)
  }, [bmp, rot])

  const ratio = () => {
    const p = preview.current
    const r = ASPECTS.find((a) => a.key === aspect)?.r
    return p && r ? (r * p.height) / p.width : null
  }
  const setAspectBox = (key: string) => {
    setAspect(key)
    const p = preview.current
    const r = ASPECTS.find((a) => a.key === key)?.r
    if (!p || !r) return
    // o maior quadro desse formato, centrado
    const wf = Math.min(0.9, (0.9 * r * p.height) / p.width)
    const hf = (wf * p.width) / (r * p.height)
    setBox({ x: (1 - wf) / 2, y: (1 - hf) / 2, w: wf, h: hf })
  }
  const down = (mode: 'move' | 'nw' | 'ne' | 'sw' | 'se') => (e: RPointerEvent) => {
    e.stopPropagation()
    e.preventDefault()
    ;(e.target as Element).setPointerCapture(e.pointerId)
    drag.current = { mode, px: e.clientX, py: e.clientY, start: box }
  }
  const move = (e: RPointerEvent) => {
    const d = drag.current
    const el = wrap.current
    if (!d || !el) return
    const r = el.getBoundingClientRect()
    const dx = (e.clientX - d.px) / r.width
    const dy = (e.clientY - d.py) / r.height
    const s = d.start
    if (d.mode === 'move') return setBox({ ...s, x: clamp(s.x + dx, 0, 1 - s.w), y: clamp(s.y + dy, 0, 1 - s.h) })
    let { x, y, w, h } = s
    if (d.mode.includes('w')) {
      x = clamp(s.x + dx, 0, s.x + s.w - 0.05)
      w = s.x + s.w - x
    }
    if (d.mode.includes('e')) w = clamp(s.w + dx, 0.05, 1 - s.x)
    if (d.mode.includes('n')) {
      y = clamp(s.y + dy, 0, s.y + s.h - 0.05)
      h = s.y + s.h - y
    }
    if (d.mode.includes('s')) h = clamp(s.h + dy, 0.05, 1 - s.y)
    const k = ratio()
    if (k) {
      h = w / k
      if (y + h > 1) {
        h = 1 - y
        w = h * k
      }
    }
    setBox({ x, y, w, h })
  }
  const apply = async () => {
    if (!bmp) return
    setBusy(true)
    try {
      const full = rotated(bmp, rot, 2400)
      const cv = document.createElement('canvas')
      cv.width = Math.max(1, Math.round(box.w * full.width))
      cv.height = Math.max(1, Math.round(box.h * full.height))
      cv.getContext('2d')!.drawImage(full, box.x * full.width, box.y * full.height, cv.width, cv.height, 0, 0, cv.width, cv.height)
      adjust(cv, bright, contrast)
      const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/jpeg', 0.92))
      if (!blob) throw new Error('foto')
      await onApply(new File([blob], 'foto.jpg', { type: 'image/jpeg' }))
      onOpenChange(false)
    } catch {
      setErr('Não deu para salvar a foto ajustada. Tente de novo.')
    }
    setBusy(false)
  }
  const reset = () => {
    setRot(0)
    setBright(1)
    setContrast(1)
    setAspect('livre')
    setBox({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 })
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset()
        onOpenChange(o)
      }}
      title="Recortar e ajustar"
      description="Arraste o quadro ou os cantos. A foto original só é trocada quando você aplica."
    >
      {err && (
        <p className="text-sm text-danger" role="alert">
          {err}
        </p>
      )}
      {!bmp && !err && <p className="vi-loading">Abrindo a foto…</p>}
      <div className={cn('gr-crop', !bmp && 'hidden')} ref={wrap} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
        <canvas ref={preview} style={{ filter: `brightness(${bright}) contrast(${contrast})` }} />
        <div className="gr-crop-box" style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }} onPointerDown={down('move')}>
          {(['nw', 'ne', 'sw', 'se'] as const).map((c) => (
            <span key={c} className={`gr-crop-h is-${c}`} onPointerDown={down(c)} aria-hidden />
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Formato do recorte">
          {ASPECTS.map((a) => (
            <button key={a.key} type="button" className="chip" aria-pressed={aspect === a.key} onClick={() => setAspectBox(a.key)}>
              {a.label}
            </button>
          ))}
          <span className="flex-1" />
          <Button size="sm" variant="secondary" aria-label="Girar para a esquerda" onClick={() => setRot((rot + 270) % 360)}>
            <RotateCcw aria-hidden />
          </Button>
          <Button size="sm" variant="secondary" aria-label="Girar para a direita" onClick={() => setRot((rot + 90) % 360)}>
            <RotateCw aria-hidden />
          </Button>
        </div>
        <label className="gr-range">
          <span>Brilho</span>
          <input type="range" min={0.6} max={1.4} step={0.05} value={bright} onChange={(e) => setBright(Number(e.target.value))} />
        </label>
        <label className="gr-range">
          <span>Contraste</span>
          <input type="range" min={0.6} max={1.4} step={0.05} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} />
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={() => void apply()} disabled={!bmp || busy}>
            {busy ? 'Salvando…' : 'Aplicar'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
