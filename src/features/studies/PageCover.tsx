import { useRef, useState, type CSSProperties } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ImagePlus } from 'lucide-react'
import { Button } from '@/design-system/components'
import { MediaError, uploadPhoto, usePhotoUrl } from '@/data/media'
import type { NotePageLook } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { CropButton } from '../common/CropButton'

/** As capas prontas das páginas do Fichário (prévia aprovada em 27/12). */
const COVERS = ['linear-gradient(115deg,#51356f,#a35d86 55%,#e6b7a5)', 'linear-gradient(120deg,#1f4a55,#5c9a92)', 'linear-gradient(120deg,#2d3f73,#8fa6d6)', 'linear-gradient(120deg,#6d3a4c,#d9a0a9)', 'linear-gradient(120deg,#3a4a2f,#a9bf8c)', 'linear-gradient(#e7dff1,#e7dff1)', 'linear-gradient(#dfe8e4,#dfe8e4)', 'linear-gradient(#efe0dc,#efe0dc)']
/** Sem escolha, cada página já vem com uma das cinco primeiras (sempre a mesma). */
const autoCover = (seed: string) => COVERS[[...seed].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 0) % 5]!

function useCover(page: NotePageLook | undefined, seed: string): { style: CSSProperties | undefined; none: boolean } {
  const cover = page?.cover
  const own = cover?.match(/^g(\d)$/)
  const url = usePhotoUrl(cover && !own ? cover : null)
  if (cover === null) return { style: undefined, none: true }
  const y = `50% ${page?.y ?? 50}%`
  if (cover && !own) return { style: url ? { backgroundImage: `url("${url.replace(/["\\\n]/g, '')}")`, backgroundSize: 'cover', backgroundPosition: y } : undefined, none: false }
  return { style: { backgroundImage: own ? (COVERS[Number(own[1])] ?? autoCover(seed)) : autoCover(seed), backgroundSize: '100% 180%', backgroundPosition: y }, none: false }
}

/** A faixa da capa nos cartões. */
export function CoverStrip({ page, seed }: { page: NotePageLook | undefined; seed: string }) {
  return <i className="pg-strip" aria-hidden style={useCover(page, seed).style} />
}

/** A capa da página aberta: trocar (galeria, foto, link), mudar a altura e tirar. */
export function PageCover({ page, seed, onChange }: { page: NotePageLook; seed: string; onChange: (p: Partial<NotePageLook>) => void }) {
  const { style, none } = useCover(page, seed)
  const [moving, setMoving] = useState(false)
  const drag = useRef<{ y: number; from: number } | null>(null)
  const y = page.y ?? 50
  const move = (v: number) => onChange({ y: Math.max(0, Math.min(100, Math.round(v))) })
  return (
    <div className={cn('pg-cover', none && 'is-none', moving && 'is-moving')} style={style}>
      {moving && (
        <div
          className="pg-cover-drag"
          role="slider"
          tabIndex={0}
          aria-label="Posição da capa (arraste ou use as setas)"
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={y}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { y: e.clientY, from: y }
          }}
          onPointerMove={(e) => drag.current && move(drag.current.from - ((e.clientY - drag.current.y) / e.currentTarget.clientHeight) * 100)}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
            e.preventDefault()
            move(y + (e.key === 'ArrowUp' ? -5 : 5))
          }}
        >
          <span>Arraste para cima ou para baixo</span>
        </div>
      )}
      <span className="pg-cover-btns">
        {moving ? (
          <button type="button" onClick={() => setMoving(false)}>
            Pronto
          </button>
        ) : (
          <>
            <CoverPicker none={none} onPick={(cover) => onChange({ cover, y: 50 })} />
            {!none && page.cover && !/^g\d$/.test(page.cover) && <CropButton src={page.cover} folder="estudos" onDone={(cover) => onChange({ cover })} />}
            {!none && (
              <button type="button" onClick={() => setMoving(true)}>
                Reposicionar
              </button>
            )}
          </>
        )}
      </span>
    </div>
  )
}

function CoverPicker({ none, onPick }: { none: boolean; onPick: (cover: string | null) => void }) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'galeria' | 'foto' | 'link'>('galeria')
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const pick = (c: string | null) => {
    onPick(c)
    setOpen(false)
    setErr(null)
    setLink('')
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button">{none ? 'Pôr capa' : 'Trocar capa'}</button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="level-pop pg-pick" align="end" sideOffset={8} collisionPadding={12} aria-label="Escolher a capa">
          <div className="pg-pick-tabs" role="group" aria-label="De onde vem a capa">
            {([['galeria', 'Galeria'], ['foto', 'Enviar foto'], ['link', 'Link']] as const).map(([v, l]) => (
              <button key={v} type="button" aria-pressed={tab === v} onClick={() => setTab(v)}>
                {l}
              </button>
            ))}
            {!none && (
              <button type="button" className="is-remove" onClick={() => pick(null)}>
                Remover
              </button>
            )}
          </div>
          {tab === 'galeria' && (
            <div className="pg-pick-grid">
              {COVERS.map((c, i) => (
                <button key={c} type="button" aria-label={`Capa ${i + 1}`} style={{ backgroundImage: c }} onClick={() => pick(`g${i}`)} />
              ))}
            </div>
          )}
          {tab === 'foto' && (
            <label className="btn btn-secondary btn-sm pg-pick-file">
              <ImagePlus aria-hidden /> {busy ? 'Enviando…' : 'Escolher a foto'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={busy}
                aria-label="Foto da capa"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (!f) return
                  setBusy(true)
                  setErr(null)
                  try {
                    pick(await uploadPhoto(f, 'estudos'))
                  } catch (x) {
                    setErr(x instanceof MediaError ? x.message : 'Não deu para enviar a foto.')
                  } finally {
                    setBusy(false)
                  }
                }}
              />
            </label>
          )}
          {tab === 'link' && (
            <form
              className="pg-pick-link"
              onSubmit={(e) => {
                e.preventDefault()
                if (/^https:\/\/\S+$/.test(link.trim())) pick(link.trim().slice(0, 2000))
                else setErr('Cole o endereço da imagem, começando com https://')
              }}
            >
              <input className="field" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" aria-label="Link da imagem" />
              <Button type="submit" size="sm">
                Usar
              </Button>
            </form>
          )}
          {err && <p className="pg-pick-err" role="alert">{err}</p>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
