import { useContext, useState, type CSSProperties } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Pencil, X } from 'lucide-react'
import { colorOfWord, type SheetItem } from '@/domain/sheet'
import { cn } from '@/lib/cn'
import { ColorDots } from '../common/Capsule'
import { CapLinksContext } from '../studies/capLinks'
import { CapPage } from '../studies/CapPage'

/** Uma cápsula da folha (29/12): com página, tocar abre a página; o lápis (ou a própria cápsula, sem página) muda a cor e a ligação. */
export function CapChip({ x, group, onChange, onDrop }: { x: SheetItem; group: string; onChange: (p: Partial<SheetItem>) => void; onDrop: () => void }) {
  const links = useContext(CapLinksContext)
  const [open, setOpen] = useState(false)
  const page = links?.resolve(x.t, group, x.to)
  const word = colorOfWord(x.t)
  const c = x.c ?? word
  const menu = `Cor e página de ${x.t}`
  return (
    <span className={cn('cap-chip', word && 'is-color', x.c && 'is-own', page && 'is-link')} style={c ? ({ '--c': c } as CSSProperties) : undefined}>
      {word && <i aria-hidden />}
      <Popover.Root open={open} onOpenChange={setOpen}>
        {page ? (
          <>
            <button type="button" className="cap-go" title={`Abrir ${page.title}`} aria-label={`Abrir ${page.title}`} onClick={() => links!.open(page.id)}>
              {x.t}
            </button>
            <Popover.Trigger asChild>
              <button type="button" aria-label={menu} title={menu}>
                <Pencil aria-hidden />
              </button>
            </Popover.Trigger>
          </>
        ) : (
          <Popover.Trigger asChild>
            <button type="button" className="cap-go" aria-label={`${x.t}: cor e página`} title={menu}>
              {x.t}
            </button>
          </Popover.Trigger>
        )}
        <Popover.Portal>
          <Popover.Content className="sp-menu cap-menu" align="start" sideOffset={6} collisionPadding={10} aria-label={menu}>
            <p className="note-menu-k">Cor</p>
            <ColorDots label={`Cor de ${x.t}`} value={x.c} auto autoLabel="Cor de sempre" onPick={(hex) => onChange({ c: hex ?? undefined })} />
            <CapPage label={x.t} group={group} to={x.to} onChange={(to) => onChange({ to })} />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <button type="button" aria-label={`Tirar ${x.t}`} onClick={onDrop}>
        <X aria-hidden />
      </button>
    </span>
  )
}
