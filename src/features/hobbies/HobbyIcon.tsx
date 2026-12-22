import { useRef, useState, type CSSProperties } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { TextField } from '@/design-system/components'
import { MediaError, uploadFile } from '@/data/media'
import type { Hobby } from '@/domain/entities'
import { pillarVar } from '@/domain/pillars'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { GalleryPicker, useIconGalleryActions } from '../common/IconGallery'

export const ICON_BGS = ['#f3e7ff', '#ffe4ec', '#fff1d6', '#e3f4e8', '#dff0fb', '#ece9f3', '#2f2540']
const ICON_MAX = 2 * 1024 * 1024

/** O fundo do ícone: a cor escolhida ou, sem ela, um tom clarinho da cor do pilar. */
export const iconBgOf = (h: Pick<Hobby, 'iconBg' | 'pillar'>) => h.iconBg ?? `color-mix(in srgb, ${h.pillar ? pillarVar(h.pillar) : 'var(--v-brand)'} 16%, var(--v-surface))`

/** O ícone do hobby (o GIF ou PNG dela); sem ícone, a inicial do nome. */
export function HobbyIcon({ h, size = 'md', className }: { h: Pick<Hobby, 'icon' | 'iconBg' | 'pillar' | 'name'>; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }) {
  const initial = <span className="hobby-icon-ini">{h.name.trim().slice(0, 1).toUpperCase() || '?'}</span>
  return (
    <span className={cn('hobby-icon', `is-${size}`, className)} style={{ '--ib': iconBgOf(h) } as CSSProperties} aria-hidden>
      {h.icon ? <Photo src={h.icon} alt="" className="hobby-icon-img" fallback={initial} /> : initial}
    </span>
  )
}

/** Escolher o ícone: enviar um GIF ou PNG (até 2 MB) ou colar o link, e a cor do fundo. */
export function HobbyIconField({ name, pillar, icon, bg, onIcon, onBg, onUploaded }: { name: string; pillar: Hobby['pillar']; icon: string | null; bg: string | null; onIcon: (v: string | null) => void; onBg: (v: string | null) => void; onUploaded?: (ref: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [gallery, setGallery] = useState(false)
  const gal = useIconGalleryActions()
  const isLink = !!icon && /^https?:\/\//i.test(icon)
  const pick = async (f: File | undefined) => {
    if (!f) return
    setError(null)
    if (!/^image\/(gif|png|webp|jpeg)$/.test(f.type)) return setError('Use um GIF ou PNG (também vale WebP ou JPG).')
    if (f.size > ICON_MAX) return setError('O ícone passa de 2 MB. Use um GIF menor.')
    setBusy(true)
    try {
      const { ref } = await uploadFile(f, 'hobbies')
      onUploaded?.(ref)
      // fica também na galeria de ícones, para usar em outros lugares (22/12)
      gal.add(ref)
      onIcon(ref)
    } catch (e) {
      setError(e instanceof MediaError ? e.message : 'Não deu para enviar o ícone. Tente de novo.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  return (
    <div className="hobby-icon-field">
      <HobbyIcon h={{ icon, iconBg: bg, pillar, name: name || 'Hobby' }} size="lg" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="chip" onClick={() => input.current?.click()} disabled={busy}>
            <ImagePlus className="h-4 w-4" aria-hidden /> {busy ? 'Enviando…' : icon && !isLink ? 'Trocar o GIF ou PNG' : 'Enviar GIF ou PNG'}
          </button>
          {icon && (
            <button type="button" className="chip" onClick={() => onIcon(null)}>
              <X className="h-4 w-4" aria-hidden /> Tirar o ícone
            </button>
          )}
          <input ref={input} type="file" accept="image/gif,image/png,image/webp,image/jpeg" className="sr-only" tabIndex={-1} aria-label="Arquivo do ícone" onChange={(e) => void pick(e.target.files?.[0])} />
        </div>
        <button type="button" className="chip self-start" aria-expanded={gallery} onClick={() => setGallery((v) => !v)}>
          {gallery ? 'Fechar a galeria' : 'Escolher da minha galeria'}
        </button>
        {gallery && <GalleryPicker selected={icon} onPick={(_, item) => (onIcon(item.ref), setGallery(false))} />}
        <TextField label="ou o link da imagem" type="url" placeholder="https://" value={isLink ? icon : ''} onChange={(e) => onIcon(e.target.value.trim() || null)} maxLength={2000} />
        <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Cor do fundo do ícone">
          <span className="text-xs text-muted">Fundo:</span>
          <button type="button" role="radio" aria-checked={!bg} className={cn('hobby-bg-dot is-auto', !bg && 'is-on')} onClick={() => onBg(null)} title="A cor do pilar">
            <span className="sr-only">A cor do pilar</span>
          </button>
          {ICON_BGS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={bg === c} className={cn('hobby-bg-dot', bg === c && 'is-on')} style={{ background: c }} onClick={() => onBg(c)} aria-label={`Fundo ${c}`} />
          ))}
        </div>
        {error && (
          <p role="alert" className="m-0 text-xs text-[color:var(--v-status-atrasado)]">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
