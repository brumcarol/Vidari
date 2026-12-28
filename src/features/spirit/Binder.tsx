import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, ImageUp, Plus, RotateCcw, X } from 'lucide-react'
import { MediaError, uploadFile, uploadPhoto } from '@/data/media'
import { toast } from '@/design-system/components/Toaster'
import { hasIcon, Icon } from '@/design-system/icons/Icon'
import { colorOfWord, newBlock, newItem, type SheetBlock } from '@/domain/sheet'
import { cn } from '@/lib/cn'
import { AutoText, PHOTOS } from './ui'

/** A folha em fichário: a ficha à esquerda, as abas à direita (28/12). Serve às celebrações, às cartas e às propriedades. */
export function Binder<T extends string>({ dark, color, label, left, tabs, tab, onTab, foot, children }: { /** a página da esquerda escura, das cartas */ dark?: boolean; color: string; label: string; left: ReactNode; tabs: { id: T; label: string }[]; tab: T; onTab: (t: T) => void; foot?: ReactNode; children: ReactNode }) {
  return (
    <article className={cn('bnd', dark && 'is-dark', tab !== tabs[0]?.id && 'is-rest')} aria-label={label} style={{ '--nc': color } as CSSProperties}>
      <div className="bnd-tabs" role="tablist" aria-label={`Partes de ${label}`}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={t.id === tab} onClick={() => onTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="bnd-in">
        <div className="bnd-left">{left}</div>
        <div className="bnd-right" role="tabpanel" aria-label={tabs.find((t) => t.id === tab)?.label}>
          {children}
          {foot && <div className="bnd-foot">{foot}</div>}
        </div>
      </div>
    </article>
  )
}

/** Anterior e próximo, no pé da folha. */
export function BinderPager({ i, total, onGo }: { i: number; total: number; onGo: (i: number) => void }) {
  if (i < 0) return null
  return (
    <>
      <button type="button" className="icon-btn icon-btn-sm" aria-label="Anterior" onClick={() => onGo((i - 1 + total) % total)}>
        <ChevronLeft aria-hidden />
      </button>
      {i + 1} de {total}
      <button type="button" className="icon-btn icon-btn-sm" aria-label="Próximo" onClick={() => onGo((i + 1) % total)}>
        <ChevronRight aria-hidden />
      </button>
    </>
  )
}

/** Escolher uma foto ou um GIF (o GIF continua se mexendo). */
export function useImagePick(onPick: (ref: string) => void) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const pick = async (f: File | undefined) => {
    if (!f) return
    setBusy(true)
    try {
      onPick(f.type === 'image/gif' ? (await uploadFile(f, PHOTOS)).ref : await uploadPhoto(f, PHOTOS))
    } catch (e) {
      toast({ message: e instanceof MediaError ? e.message : 'Não deu para enviar a imagem. Tente de novo.' })
    }
    setBusy(false)
    if (input.current) input.current.value = ''
  }
  return { busy, open: () => input.current?.click(), input: (label: string) => <input ref={input} type="file" accept="image/*" hidden aria-label={label} onChange={(e) => void pick(e.target.files?.[0])} /> }
}

/** O botão redondo de trocar a imagem, no canto do desenho; com foto dela, volta ao desenho. */
export function SwapImage({ name, own, onChange }: { name: string; own: boolean; onChange: (ref: string | null) => void }) {
  const p = useImagePick(onChange)
  return (
    <span className="scene-acts">
      {own && (
        <button type="button" aria-label={`Voltar ao desenho de ${name}`} title="Voltar ao desenho" onClick={() => onChange(null)}>
          <RotateCcw aria-hidden />
        </button>
      )}
      <button type="button" disabled={p.busy} aria-label={`Trocar a imagem de ${name}`} title="Trocar por uma foto ou GIF" onClick={p.open}>
        <ImageUp aria-hidden />
      </button>
      {p.input(`Imagem de ${name}`)}
    </span>
  )
}

function AddLine({ label, onAdd, suggest }: { label: string; onAdd: (t: string) => void; suggest?: string[] }) {
  const [v, set] = useState('')
  const id = `sg-${label.replace(/\W+/g, '-')}`
  const add = () => {
    if (v.trim()) onAdd(v)
    set('')
  }
  return (
    <span className="shb-add">
      <input value={v} aria-label={`Acrescentar em ${label}`} placeholder="acrescentar" maxLength={400} list={suggest?.length ? id : undefined} onChange={(e) => set(e.target.value)} onBlur={add} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Pôr em ${label}`} onClick={add}>
        <Plus aria-hidden />
      </button>
      {suggest && suggest.length > 0 && (
        <datalist id={id}>
          {suggest.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </span>
  )
}

const KIND_NAME: Record<SheetBlock['kind'], string> = { caps: 'Cápsulas', texto: 'Escrever', lista: 'Lista' }

/** Os blocos de uma folha: cápsulas, listas de marcar e textos sem pauta. Tudo dela: muda o nome, tira e acrescenta. */
export function SheetBlocks({ blocks, onChange, kinds, addLabel, suggest, children }: { blocks: SheetBlock[]; onChange: (b: SheetBlock[]) => void; /** o que ela pode acrescentar */ kinds: SheetBlock['kind'][]; addLabel?: Partial<Record<SheetBlock['kind'], string>>; suggest?: Record<string, string[]>; children?: ReactNode }) {
  const [adding, setAdding] = useState<SheetBlock['kind'] | null>(null)
  const [name, setName] = useState('')
  const set = (id: string, p: Partial<SheetBlock>) => onChange(blocks.map((b) => (b.id === id ? { ...b, ...p } : b)))
  const filled = (b: SheetBlock) => !!b.text?.trim() || !!b.items?.length
  const drop = (b: SheetBlock) => {
    onChange(blocks.filter((x) => x.id !== b.id))
    if (filled(b)) toast({ message: `“${b.title}” saiu da folha.`, action: { label: 'Desfazer', onClick: () => onChange(blocks) } })
  }
  const add = () => {
    if (adding && name.trim()) onChange([...blocks, newBlock(adding, name)])
    setAdding(null)
    setName('')
  }
  return (
    <div className="shb">
      {blocks.map((b) => {
        const items = b.items ?? []
        return (
          <section key={b.id} className={cn('shb-b', `is-${b.kind}`, b.wide && 'is-wide')} aria-label={b.title}>
            <h3>
              {b.icon && hasIcon(b.icon) && <Icon name={b.icon} aria-hidden />}
              <AutoText single className="shb-t" label={`Nome do bloco ${b.title}`} value={b.title} max={200} onSave={(v) => v.trim() && set(b.id, { title: v.trim() })} />
              <button type="button" className="icon-btn icon-btn-sm shb-x" aria-label={`Tirar o bloco ${b.title}`} onClick={() => drop(b)}>
                <X aria-hidden />
              </button>
            </h3>
            {b.kind === 'texto' ? (
              <AutoText className="shb-text" label={b.title} value={b.text ?? ''} placeholder="escreva aqui" onSave={(text) => set(b.id, { text })} />
            ) : b.kind === 'caps' ? (
              <div className="caps">
                {items.map((x) => {
                  const c = colorOfWord(x.t)
                  return (
                    <span key={x.id} className={cn('cap-chip', c && 'is-color')} style={c ? ({ '--c': c } as CSSProperties) : undefined}>
                      {c && <i aria-hidden />}
                      {x.t}
                      <button type="button" aria-label={`Tirar ${x.t}`} onClick={() => set(b.id, { items: items.filter((y) => y.id !== x.id) })}>
                        <X aria-hidden />
                      </button>
                    </span>
                  )
                })}
                <AddLine label={b.title} suggest={suggest?.[b.id]} onAdd={(t) => set(b.id, { items: [...items, ...t.split(',').filter((x) => x.trim()).map(newItem)] })} />
              </div>
            ) : (
              <ul className="shb-list">
                {items.map((x) => (
                  <li key={x.id}>
                    <input type="checkbox" className="ntb-check" checked={!!x.ok} aria-label={x.t} onChange={(e) => set(b.id, { items: items.map((y) => (y.id === x.id ? { ...y, ok: e.target.checked } : y)) })} />
                    <AutoText single className={x.ok ? 'is-done' : undefined} label={`${b.title}: ${x.t}`} value={x.t} max={400} onSave={(t) => t.trim() && set(b.id, { items: items.map((y) => (y.id === x.id ? { ...y, t: t.trim() } : y)) })} />
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${x.t}`} onClick={() => set(b.id, { items: items.filter((y) => y.id !== x.id) })}>
                      <X aria-hidden />
                    </button>
                  </li>
                ))}
                <li>
                  <AddLine label={b.title} suggest={suggest?.[b.id]} onAdd={(t) => set(b.id, { items: [...items, newItem(t)] })} />
                </li>
              </ul>
            )}
          </section>
        )
      })}
      {children}
      <div className="shb-new">
        {adding ? (
          <input autoFocus className="input input-sm" aria-label="Nome do novo bloco" placeholder={addLabel?.[adding] ?? KIND_NAME[adding]} value={name} maxLength={200} onChange={(e) => setName(e.target.value)} onBlur={add} onKeyDown={(e) => (e.key === 'Enter' ? (e.preventDefault(), e.currentTarget.blur()) : e.key === 'Escape' && (e.stopPropagation(), setName(''), setAdding(null)))} />
        ) : (
          kinds.map((k) => (
            <button key={k} type="button" className="chip" onClick={() => setAdding(k)}>
              <Plus aria-hidden /> {addLabel?.[k] ?? KIND_NAME[k]}
            </button>
          ))
        )}
      </div>
    </div>
  )
}
