import { GalleryImg, isGalleryIcon } from '@/data/iconGallery'
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ExternalLink, Heart, Plus, ShoppingBag, Wallet, X } from 'lucide-react'
import { Button, TagInput } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { hasIcon, Icon } from '@/design-system/icons/Icon'
import { useCollection, useInsert } from '@/data/hooks'
import { useAutosave } from '@/data/useAutosave'
import type { SpiritField, SpiritLink, SpiritMaterial, SpiritNode, SpiritRecord } from '@/domain/entities'
import type { Ref } from '@/domain/links'
import { bookLabel, KIND_LABEL, ORIGIN_LABEL, pathOf } from '@/domain/spirit'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { matchesQuery } from '@/lib/search'
import { Photo, PhotoField } from '../explore/PhotoField'
import type { SpiritData } from './data'
import './spirit.css'

/** “janeiro de 2027” a partir de 2027-01. */
export const monthTitle = (ym: string) => new Date(`${ym}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
export const PHOTOS = 'espiritualidade'
export const WRAP = 'mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36'

/** O símbolo de uma página: um emoji, um ícone do app ou nada. */
export function Glyph({ name, className }: { name: string | null | undefined; className?: string }) {
  if (!name) return null
  if (isGalleryIcon(name)) return <GalleryImg value={name} className={cn('sp-glyph-img', className)} />
  if (hasIcon(name)) return <Icon name={name} className={cn('sp-glyph', className)} />
  return (
    <span className={cn('sp-emoji', className)} aria-hidden>
      {name}
    </span>
  )
}

export function Heading({ title, count, children }: { title: string; count?: ReactNode; children?: ReactNode }) {
  return (
    <div className="sp-head">
      <h2>{title}</h2>
      {count !== undefined && <span className="sp-count">{count}</span>}
      {children && <span className="ml-auto flex flex-wrap items-center gap-2">{children}</span>}
    </div>
  )
}

/** Escolha de um status em cápsula colorida. */
export function StatePill({ value, options, label, onChange }: { value: string; options: Record<string, { label: string; color: string }>; label: string; onChange: (v: string) => void }) {
  return (
    <select className="sp-state" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} style={{ '--c': options[value]?.color ?? '#8a8698' } as CSSProperties}>
      {Object.entries(options).map(([k, o]) => (
        <option key={k} value={k}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

export function FavHeart({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" className={cn('sp-fav', on && 'is-on')} aria-pressed={on} aria-label={`${on ? 'Tirar dos favoritos' : 'Favoritar'}: ${label}`} onClick={() => onChange(!on)}>
      <Heart aria-hidden />
    </button>
  )
}

/** Um texto que cresce sozinho e se salva sozinho. */
export function AutoText({ value, onSave, label, placeholder, className, max = 40000, single }: { value: string; onSave: (v: string) => void; label: string; placeholder?: string; className?: string; max?: number; single?: boolean }) {
  const [v, set, flush] = useAutosave(value, onSave, 700)
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [v])
  return (
    <textarea
      ref={ref}
      rows={1}
      className={cn('sp-auto', className)}
      aria-label={label}
      placeholder={placeholder}
      maxLength={max}
      value={v}
      onChange={(e) => set(single ? e.target.value.replace(/\n/g, ' ') : e.target.value)}
      onBlur={flush}
      onKeyDown={(e) => single && e.key === 'Enter' && (e.preventDefault(), e.currentTarget.blur())}
    />
  )
}

/** Um campo da ficha para preencher; a cápsula diz de onde vem o que está escrito. */
export function FieldEditor({ f, onChange }: { f: SpiritField; onChange: (p: Partial<SpiritField>) => void }) {
  if (f.type === 'fotos') return <PhotoField label={f.label} value={f.photos ?? []} onChange={(photos) => onChange({ photos })} folder={PHOTOS} max={24} />
  return (
    <div className="sp-field">
      <span className="sp-field-k">
        {f.label}
        {f.origin && <small className={`sp-origin is-${f.origin}`}>{ORIGIN_LABEL[f.origin]}</small>}
      </span>
      {f.type === 'data' ? (
        <input type="date" className="input input-sm self-start" aria-label={f.label} value={f.value} onChange={(e) => onChange({ value: e.target.value })} />
      ) : f.type === 'lista' ? (
        <StepList label={f.label} value={f.value} onChange={(value) => onChange({ value })} />
      ) : (
        <AutoText label={f.label} value={f.value} onSave={(value) => onChange({ value })} placeholder={f.type === 'link' ? 'https://' : 'Escreva aqui'} single={f.type !== 'longo'} />
      )}
      {f.type === 'link' && /^https?:\/\//.test(f.value) && (
        <a href={f.value} target="_blank" rel="noreferrer" className="link-btn self-start">
          Abrir o link
        </a>
      )}
    </div>
  )
}

/** Lista numerada, uma linha para cada passo ou item. */
function StepList({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const items = value ? value.split('\n') : []
  const [text, setText] = useState('')
  const add = () => {
    if (!text.trim()) return
    onChange([...items, text.trim().replace(/\n/g, ' ')].join('\n'))
    setText('')
  }
  return (
    <ol className="sp-steps">
      {items.map((x, i) => (
        <li key={i}>
          <AutoText label={`${label} ${i + 1}`} value={x} single onSave={(v) => onChange(v.trim() ? items.map((y, k) => (k === i ? v : y)).join('\n') : items.filter((_, k) => k !== i).join('\n'))} />
          <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${x}`} onClick={() => onChange(items.filter((_, k) => k !== i).join('\n'))}>
            <X aria-hidden />
          </button>
        </li>
      ))}
      <li className="is-new">
        <input className="sp-auto" aria-label={`Acrescentar em ${label}`} placeholder="+ escreva e Enter" maxLength={600} value={text} onChange={(e) => setText(e.target.value)} onBlur={add} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
      </li>
    </ol>
  )
}

/** Propriedades mágicas (ou qualquer catálogo) em cápsulas que ligam e desligam. */
export function CatalogPick({ label, options, value, onChange }: { label: string; options: SpiritNode[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <TagInput
      label={label}
      values={value.map((id) => options.find((o) => o.id === id)?.title).filter((x): x is string => !!x)}
      suggestions={options.map((o) => o.title)}
      placeholder="+ escolher"
      onChange={(names) => onChange(names.map((t) => options.find((o) => o.title.toLowerCase() === t.toLowerCase())?.id).filter((x): x is string => !!x))}
    />
  )
}

/** Escolher páginas e fichas pelo nome (as relações abrem sempre o registro original). */
export function NodePick({ label, data, value, onChange, filter, onOpen, hint }: { label: string; data: SpiritData; value: string[]; onChange: (v: string[]) => void; filter: (n: SpiritNode) => boolean; onOpen?: (n: SpiritNode) => void; hint?: string }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const found = open ? data.nodes.filter((n) => filter(n) && !value.includes(n.id) && (!q.trim() || matchesQuery(`${n.title} ${pathOf(n, data.byId).map((x) => x.title).join(' ')}`, q))).slice(0, 40) : []
  return (
    <div className="field" ref={box} onBlur={(e) => !box.current?.contains(e.relatedTarget) && setOpen(false)}>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <div className="sp-pick">
        {value.map((v) => {
          const n = data.byId.get(v)
          return (
            <span key={v} className="sp-chip">
              {n && onOpen ? (
                <button type="button" onClick={() => onOpen(n)}>
                  {n.title}
                </button>
              ) : (
                (n?.title ?? 'Na Lixeira')
              )}
              <button type="button" aria-label={`Tirar ${n?.title ?? 'item'}`} onClick={() => onChange(value.filter((x) => x !== v))}>
                <X aria-hidden />
              </button>
            </span>
          )
        })}
        <input id={id} value={q} placeholder={hint ?? '+ buscar pelo nome'} autoComplete="off" onFocus={() => setOpen(true)} onChange={(e) => (setQ(e.target.value), setOpen(true))} onKeyDown={(e) => e.key === 'Escape' && open && (e.stopPropagation(), setOpen(false))} />
      </div>
      {open && (
        <div className="sp-pick-list" role="group" aria-label={`Opções de ${label}`}>
          {found.map((n) => (
            <button key={n.id} type="button" onClick={() => (onChange([...value, n.id]), setQ(''))}>
              <b>{n.title}</b>
              <small>{[bookLabel(n.book), ...pathOf(n, data.byId).map((x) => x.title)].join(' › ')}</small>
            </button>
          ))}
          {!found.length && <p>{q.trim() ? 'Nada com esse nome.' : 'Ainda não há nada para escolher.'}</p>}
        </div>
      )}
    </div>
  )
}

const EMPTY: never[] = []
const money = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'))

/** Materiais, com o que já tem, o que vai para a Wishlist e o gasto em Finanças (os registros de lá, ligados a esta ficha). */
export function Materials({ value, onChange, owner, name, label = 'Materiais e ingredientes' }: { value: SpiritMaterial[]; onChange: (v: SpiritMaterial[]) => void; owner: Ref | null; name: string; label?: string }) {
  const wishes = useCollection('wishlist_items').data ?? EMPTY
  const expenses = useCollection('fin_expenses').data ?? EMPTY
  const links = useCollection('entity_links').data ?? EMPTY
  const insWish = useInsert('wishlist_items')
  const insSpent = useInsert('fin_expenses')
  const insLink = useInsert('entity_links')
  const [text, setText] = useState('')
  const [paying, setPaying] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const set = (id: string, p: Partial<SpiritMaterial>) => onChange(value.map((m) => (m.id === id ? { ...m, ...p } : m)))
  const add = () => {
    if (!text.trim()) return
    onChange([...value, { id: newId().slice(0, 8), name: text.trim().slice(0, 200), qty: '' }])
    setText('')
  }
  const wish = (m: SpiritMaterial) => {
    if (!owner) return
    const id = insWish.mutate({ title: m.name, area: null, roomId: null, priority: null, price: null, url: null, store: null, status: 'quero', arrivesOn: null, plannedFor: null, image: null, notes: [m.qty, `Para: ${name}`].filter(Boolean).join(' · '), position: Date.now() } as never)
    insLink.mutate({ fromType: owner.type, fromId: owner.id, toType: 'desejo', toId: id, relation: 'material', note: null } as never)
    set(m.id, { wishId: id })
    toast({ message: `“${m.name}” foi para a Wishlist.` })
  }
  const pay = (m: SpiritMaterial) => {
    const n = money(amount)
    if (!owner || !Number.isFinite(n) || n <= 0) return toast({ message: 'Escreva o valor pago, por exemplo 12,50.' })
    const id = insSpent.mutate({ description: m.name, amount: n, date: todayISO(), category: 'Espiritualidade', paymentMethod: null, notes: `Para: ${name}`, receipt: null } as never)
    insLink.mutate({ fromType: owner.type, fromId: owner.id, toType: 'gasto', toId: id, relation: `material: ${m.name}`.slice(0, 120), note: null } as never)
    set(m.id, { have: true })
    setPaying(null)
    setAmount('')
    toast({ message: 'Gasto registrado em Finanças.' })
  }
  const spent = owner ? links.filter((l) => !l.deletedAt && l.toType === 'gasto' && l.fromId === owner.id).reduce((n, l) => n + (expenses.find((e) => e.id === l.toId && !e.deletedAt)?.amount ?? 0), 0) : 0
  return (
    <div className="field">
      <span className="field-label">
        {label}
        {spent > 0 && <small className="text-muted"> · gasto {spent.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</small>}
      </span>
      <ul className="sp-mats" aria-label={label}>
        {value.map((m) => {
          const w = m.wishId ? wishes.find((x) => x.id === m.wishId && !x.deletedAt) : undefined
          return (
            <li key={m.id}>
              <input type="checkbox" className="ntb-check" checked={!!m.have} aria-label={`Já tenho: ${m.name}`} title="Já tenho" onChange={(e) => set(m.id, { have: e.target.checked })} />
              <input className="sp-auto" aria-label="Material" value={m.name} maxLength={200} onChange={(e) => set(m.id, { name: e.target.value })} />
              <input className="sp-auto sp-qty" aria-label={`Quantidade de ${m.name}`} placeholder="quanto" value={m.qty} maxLength={80} onChange={(e) => set(m.id, { qty: e.target.value })} />
              {w ? (
                <small className="sp-tag">{w.status === 'comprado' ? 'comprado' : 'na Wishlist'}</small>
              ) : (
                <button type="button" className="icon-btn icon-btn-sm" disabled={!owner} title={owner ? 'Pôr na Wishlist' : 'Salve primeiro para pôr na Wishlist'} aria-label={`Pôr ${m.name} na Wishlist`} onClick={() => wish(m)}>
                  <ShoppingBag aria-hidden />
                </button>
              )}
              <button type="button" className="icon-btn icon-btn-sm" disabled={!owner} title={owner ? 'Registrar o gasto' : 'Salve primeiro para registrar o gasto'} aria-label={`Registrar o gasto de ${m.name}`} aria-expanded={paying === m.id} onClick={() => setPaying(paying === m.id ? null : m.id)}>
                <Wallet aria-hidden />
              </button>
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${m.name}`} onClick={() => onChange(value.filter((x) => x.id !== m.id))}>
                <X aria-hidden />
              </button>
              {paying === m.id && (
                <span className="sp-pay">
                  <input className="input input-sm" autoFocus inputMode="decimal" aria-label="Valor pago" placeholder="R$ 0,00" value={amount} onChange={(e) => setAmount(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), pay(m))} />
                  <Button size="sm" type="button" onClick={() => pay(m)}>
                    Registrar gasto
                  </Button>
                </span>
              )}
            </li>
          )
        })}
        <li className="is-new">
          <Plus aria-hidden className="h-4 w-4" />
          <input className="sp-auto" aria-label="Novo material" placeholder="escreva e Enter" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} onBlur={add} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
        </li>
      </ul>
    </div>
  )
}

export const LINK_KINDS: Record<string, string> = { video: 'Vídeo', playlist: 'Playlist', documentario: 'Documentário', pdf: 'PDF', artigo: 'Artigo', site: 'Site', outro: 'Outro' }
const kindFromUrl = (u: string) => (/youtu\.?be|vimeo/i.test(u) ? (/[?&]list=/.test(u) && !/[?&]v=/.test(u) ? 'playlist' : 'video') : /\.pdf($|\?)/i.test(u) ? 'pdf' : 'site')
/** Vídeos, playlists, PDFs e sites (livros, filmes, séries e músicas vêm da Biblioteca, pelas Ligações). */
export function Resources({ value, onChange, label = 'Vídeos, PDFs e links' }: { value: SpiritLink[]; onChange: (v: SpiritLink[]) => void; label?: string }) {
  const [url, setUrl] = useState('')
  const [name, setName] = useState('')
  const [err, setErr] = useState(false)
  const add = () => {
    const u = url.trim()
    if (!u) return
    if (!/^https?:\/\/\S+$/i.test(u)) return setErr(true)
    onChange([...value, { id: newId().slice(0, 8), kind: kindFromUrl(u), label: name.trim() || u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 80), url: u }])
    setUrl('')
    setName('')
    setErr(false)
  }
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <ul className="sp-res" aria-label={label}>
        {value.map((r) => (
          <li key={r.id}>
            <select aria-label={`Tipo de ${r.label}`} value={r.kind} onChange={(e) => onChange(value.map((x) => (x.id === r.id ? { ...x, kind: e.target.value } : x)))}>
              {Object.entries(LINK_KINDS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
            <a href={r.url} target="_blank" rel="noreferrer">
              {r.label} <ExternalLink aria-hidden />
            </a>
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${r.label}`} onClick={() => onChange(value.filter((x) => x.id !== r.id))}>
              <X aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <div className="sp-res-new">
        <input className="input input-sm" aria-label="Nome do link" placeholder="nome" value={name} maxLength={300} onChange={(e) => setName(e.target.value)} />
        <input className="input input-sm" aria-label="Endereço do link" placeholder="https://" inputMode="url" value={url} maxLength={3000} onChange={(e) => (setUrl(e.target.value), setErr(false))} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
        <Button size="sm" variant="secondary" type="button" onClick={add}>
          Pôr
        </Button>
      </div>
      {err && (
        <p className="m-0 text-sm" role="alert">
          O endereço precisa começar com https://
        </p>
      )}
    </div>
  )
}

/** Uma linha de página ou ficha: foto ou símbolo, nome, o que é e o que a acompanha. */
export function NodeRow({ n, data, onOpen, sub, end }: { n: SpiritNode; data: SpiritData; onOpen: (n: SpiritNode) => void; sub?: ReactNode; end?: ReactNode }) {
  return (
    <li className="sp-row">
      <button type="button" className="sp-row-open" onClick={() => onOpen(n)}>
        <span className="sp-row-media">{n.image ? <Photo src={n.image} alt="" /> : <Glyph name={n.icon ?? (n.kind === 'capitulo' ? '❧' : n.kind === 'pratica' ? '✦' : n.kind === 'ficha' ? '❖' : '·')} />}</span>
        <span className="min-w-0">
          <b>{n.title}</b>
          <small>{sub ?? [KIND_LABEL[n.kind], data.byId.get(n.templateId ?? '')?.title].filter(Boolean).join(' · ')}</small>
        </span>
      </button>
      {end}
    </li>
  )
}

/** O que está escrito num registro, para mostrar em lista (o primeiro texto preenchido). */
export const recordText = (r: SpiritRecord) => ['relato', 'experiencia', 'descricao', 'interpretacao', 'como', 'resultado', 'pergunta', 'intencao', 'preparo'].map((k) => r.data[k]).find((v): v is string => typeof v === 'string' && !!v.trim()) ?? ''

export function Loading({ data }: { data: SpiritData }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000)
    return () => clearTimeout(t)
  }, [])
  return <p className="item-empty">{data.error || slow ? 'Ainda não deu para carregar a Espiritualidade. Confira a internet e recarregue a página.' : 'Abrindo…'}</p>
}
