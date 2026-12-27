import { useRef, useState } from 'react'
import { GalleryPicker } from '../common/IconGallery'
import { ArrowLeft, ArrowRight, ImagePlus, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { PAGES, pageByKey, type PageDef } from '@/config/navigation'
import { Button, ColorField, Dialog, PillGroup } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { DuoIcon, ICON_GROUPS, ICON_LIBRARY } from '@/design-system/icons/Icon'

import { CUSTOM_PREFIX, NO_ORNAMENT, OrnamentView } from '@/design-system/icons/OrnamentView'
import { chosenPageColor, DECOR, iconOf, pageIconColor, useGlobalTokens, useSaveDecor } from '@/design-system/theme/decor'
import { MoonCycle } from '@/app/shell/Sidebar'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { moonPhase } from '@/lib/moon'
import { useCollection, useInsert, useRemove } from '@/data/hooks'
import { cn } from '@/lib/cn'
import { deletePhoto, MediaError, uploadPhoto } from '@/data/media'
import { Photo } from '../explore/PhotoField'
import { CropButton } from '../common/CropButton'

const pageLabel = (p: PageDef) => (p.parent ? `${pageByKey(p.parent)?.label} › ${p.label}` : p.label)

/** Cores sugeridas para as páginas (e qualquer outra no seletor). */
const PAGE_COLORS = ['#b04a82', '#7a1f3d', '#8a4f9e', '#3f6fa8', '#2a7f8f', '#3c8a5c', '#7a5338', '#c0703f', '#c2416f', '#4b4259']

/** Personalizar › Ícones e cores: trocar o ícone e a cor de qualquer página. Vale na hora, no menu e nos cabeçalhos. */
export function IconsPanel() {
  const tokens = useGlobalTokens()
  const [editing, setEditing] = useState<PageDef | null>(null)
  return (
    <div>
      <p className="mt-0 text-sm text-muted">Toque numa página para trocar o ícone e a cor dela. A cor aparece no ícone e no destaque do menu quando a página está aberta. Sem cor escolhida, vale a do pilar (nas páginas de pilar) ou a cor principal da paleta.</p>
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-2 p-0">
        {PAGES.map((p) => {
          const changed = !!tokens[DECOR.icon(p.key)] || !!chosenPageColor(p, tokens)
          return (
            <li key={p.key}>
              <button type="button" className="decor-row" onClick={() => setEditing(p)} aria-label={`Trocar o ícone e a cor de ${pageLabel(p)}`}>
                <DuoIcon name={iconOf(p, tokens)} color={pageIconColor(p, tokens)} />
                <span className="min-w-0 flex-1 truncate">{pageLabel(p)}</span>
                {changed && <span className="text-[0.6875rem] text-muted">trocado</span>}
              </button>
            </li>
          )
        })}
      </ul>
      <PageDecorDialog page={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

/** Janela de trocar o ícone e a cor de uma página (Aparência e os cartões das subpáginas). */
export function PageDecorDialog({ page, onClose, move }: { page: PageDef | null; onClose: () => void; move?: { first: boolean; last: boolean; go: (d: -1 | 1) => void } }) {
  const tokens = useGlobalTokens()
  const saveDecor = useSaveDecor()
  return (
    <Dialog open={!!page} onOpenChange={(o) => !o && onClose()} title={page ? `Ícone e cor de ${page.label}` : ''} description="A cor muda na hora; o ícone, ao tocar nele. Vale no menu, no cabeçalho e no cartão da página.">
      {page && (
        <>
          {move && (
            <section className="mb-4">
              <h4 className="mb-2 mt-0 text-sm font-semibold">Posição</h4>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" disabled={move.first} onClick={() => move.go(-1)}>
                  <ArrowLeft /> Mais para o começo
                </Button>
                <Button size="sm" variant="secondary" disabled={move.last} onClick={() => move.go(1)}>
                  Mais para o fim <ArrowRight />
                </Button>
              </div>
              <p className="mb-0 mt-1.5 text-xs text-muted">A mesma ordem vale no menu.</p>
            </section>
          )}
          <PageColorPicker page={page} />
          {move && <CardPhoto page={page} />}
          <h4 className="mb-2 mt-4 text-sm font-semibold">Ícone</h4>
          <IconPicker
            value={iconOf(page, tokens)}
            color={pageIconColor(page, tokens)}
            onPick={(name) => {
              saveDecor({ [DECOR.icon(page.key)]: name === page.icon ? '' : name })
              onClose()
            }}
          />
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => (saveDecor({ [DECOR.icon(page.key)]: '', [DECOR.color(page.key)]: '' }), onClose())}>
              <RotateCcw /> Voltar ao padrão
            </Button>
          </div>
        </>
      )}
    </Dialog>
  )
}

/** Foto do cartão da página nos atalhos (aparece no estilo Polaroid). */
function CardPhoto({ page }: { page: PageDef }) {
  const tokens = useGlobalTokens()
  const saveDecor = useSaveDecor()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const key = DECOR.photo(page.key)
  const ref = tokens[key] || null
  const pick = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const old = ref
      saveDecor({ [key]: await uploadPhoto(file, 'paginas') })
      void deletePhoto(old)
    } catch (e) {
      toast({ message: e instanceof MediaError ? e.message : 'Não deu para enviar a foto.', tone: 'error' })
    }
    setBusy(false)
    if (input.current) input.current.value = ''
  }
  return (
    <section className="mt-4">
      <h4 className="mb-2 mt-0 text-sm font-semibold">Foto do cartão</h4>
      <div className="flex flex-wrap items-center gap-2">
        {ref && <Photo src={ref} alt={`Foto do cartão de ${page.label}`} className="h-12 w-16 rounded-lg object-cover" />}
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
          <ImagePlus /> {busy ? 'Enviando…' : ref ? 'Trocar a foto' : 'Escolher uma foto'}
        </Button>
        <CropButton src={ref} folder="paginas" className="btn btn-ghost btn-sm" onDone={(r) => saveDecor({ [key]: r })} />
        {ref && (
          <Button size="sm" variant="ghost" onClick={() => (saveDecor({ [key]: '' }), void deletePhoto(ref))}>
            <Trash2 /> Tirar
          </Button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" hidden aria-label={`Enviar a foto do cartão de ${page.label}`} onChange={(e) => void pick(e.target.files?.[0])} />
      <p className="mb-0 mt-1.5 text-xs text-muted">Aparece no estilo Polaroid dos cartões (Aparência › Blocos e cartões). Sem foto, ficam listras na cor.</p>
    </section>
  )
}

/** Cor de uma página: sugestões e qualquer outra. */
function PageColorPicker({ page }: { page: PageDef }) {
  const tokens = useGlobalTokens()
  const saveDecor = useSaveDecor()
  const key = DECOR.color(page.key)
  const value = chosenPageColor(page, tokens)
  return (
    <section>
      <h4 className="mb-2 mt-0 text-sm font-semibold">Cor da página</h4>
      <ColorField label={`Cor de ${page.label}`} value={value} onChange={(c) => saveDecor({ [key]: c ?? '' })} colors={PAGE_COLORS.map((c) => ({ hex: c, name: c }))} allowNone noneLabel="Padrão" />
    </section>
  )
}

const ORNAMENT_COLORS: [string, string][] = [
  ['Preto', '#2b2433'],
  ['Prata', '#8f96a3'],
  ['Vinho', '#7a1f3d'],
  ['Malva', '#b04a82'],
  ['Lilás', '#8a6bb8'],
  ['Verde-musgo', '#5f7350'],
]

/** Cor dos ornamentos: atalhos e qualquer cor. Vale para o app todo, na hora. */
function OrnamentColor() {
  const tokens = useGlobalTokens()
  const saveDecor = useSaveDecor()
  const value = (tokens['color.ornament'] ?? '').toLowerCase()
  return (
    <section>
      <h4 className="mb-2 mt-0 text-sm font-semibold">Cor dos ornamentos</h4>
      <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Cor dos ornamentos">
        {ORNAMENT_COLORS.map(([label, c]) => (
          <button key={c} type="button" role="radio" aria-checked={value === c} className="swatch-labeled" onClick={() => saveDecor({ 'color.ornament': c })}>
            <i style={{ background: c }} />
            {label}
          </button>
        ))}
        <label className="swatch-labeled">
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#4b3270'} onChange={(e) => saveDecor({ 'color.ornament': e.target.value })} aria-label="Outra cor para os ornamentos" />
          Outra
        </label>
      </div>
      <p className="mb-0 mt-1.5 text-xs text-muted">Muda as fases da Lua do menu, os enfeites das páginas e os detalhes. Também fica em Paleta › Cor livre › Detalhes.</p>
    </section>
  )
}

const MAX_BYTES = 400 * 1024

/** Personalizar › Ornamentos: a cor, o enfeite do menu e os ornamentos enviados por ela. */
export function OrnamentsPanel() {
  const tokens = useGlobalTokens()
  const saveDecor = useSaveDecor()
  const custom = useCollection('custom_ornaments')
  const insert = useInsert('custom_ornaments')
  const remove = useRemove('custom_ornaments')
  const file = useRef<HTMLInputElement>(null)
  const mine = (custom.data ?? []).filter((c) => !c.deletedAt)

  /** Envia uma imagem; com `selectFor`, já escolhe ela nesse lugar. */
  const upload = (f: File, selectFor?: string) => {
    if (!['image/png', 'image/svg+xml'].includes(f.type)) return toast({ message: 'Escolha uma imagem PNG ou SVG.' })
    if (f.size > MAX_BYTES) return toast({ message: 'A imagem é grande demais. Use uma de até 400 KB.' })
    const reader = new FileReader()
    reader.onload = () => {
      const raw = String(reader.result)
      // garante o formato aceito pelo banco (base64)
      const dataUrl = raw.startsWith('data:image/svg+xml;base64,') || raw.startsWith('data:image/png;base64,') ? raw : null
      if (!dataUrl) return toast({ message: 'Não consegui ler essa imagem. Tente outra.' })
      const name = f.name.replace(/\.(png|svg)$/i, '').slice(0, 80) || 'Meu ornamento'
      const id = crypto.randomUUID()
      insert.mutate({ id, name, dataUrl })
      if (selectFor) saveDecor({ [selectFor]: CUSTOM_PREFIX + id })
      toast({ message: `Ornamento “${name}” adicionado.` })
    }
    reader.readAsDataURL(f)
  }


  const [uploadFor, setUploadFor] = useState<string | null>(null)
  /** Botão "+": envia uma imagem sua e já escolhe ela neste lugar. */
  const plusTile = (key: string, title: string) => (
    <button
      type="button"
      className="orn-choice is-add"
      aria-label={`Adicionar um seu em ${title}`}
      onClick={() => {
        setUploadFor(key)
        file.current?.click()
      }}
    >
      <span className="orn-choice-art">
        <Plus className="h-6 w-6" />
      </span>
      <span className="orn-choice-label">Seu</span>
    </button>
  )
  const grid = (key: string, title: string, opts: { value: string; label: string; art?: React.ReactNode }[], fallback = '', withPlus = true) => {
    const value = tokens[key] || fallback
    return (
      <section>
        <h4 className="mb-2 mt-0 text-sm font-semibold">{title}</h4>
        <div className="orn-grid" role="radiogroup" aria-label={title}>
          {opts.map((o) => (
            <button key={o.value || 'padrao'} type="button" role="radio" aria-checked={value === o.value} className="orn-choice" onClick={() => saveDecor({ [key]: o.value })}>
              <span className="orn-choice-art">{o.art ?? (o.value && o.value !== NO_ORNAMENT ? <OrnamentView value={o.value} className="h-12 w-14" /> : <span className="text-xs text-muted">{o.value ? '—' : 'Aa'}</span>)}</span>
              <span className="orn-choice-label">{o.label}</span>
            </button>
          ))}
          {withPlus && plusTile(key, title)}
        </div>
      </section>
    )
  }
  const today = moonPhase()
  const menuOptions = [
    { value: 'moon-cycle', label: 'Fases da Lua', art: <MoonCycle /> },
    { value: 'moon-today', label: 'Lua de hoje', art: <MoonPhaseIcon phase={today} className="h-9 w-9" /> },
    { value: NO_ORNAMENT, label: 'Nenhum' },
  ]

  return (
    <div className="flex flex-col gap-5">
      <OrnamentColor />
      {grid(DECOR.menuOrnament, 'Enfeite do menu (só a Lua)', menuOptions, 'moon-cycle', false)}

      <section>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h4 className="m-0 mr-auto text-sm font-semibold">Meus ornamentos</h4>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setUploadFor(null)
              file.current?.click()
            }}
          >
            <ImagePlus /> Adicionar o seu
          </Button>
          <input
            ref={file}
            type="file"
            accept="image/png,image/svg+xml"
            className="sr-only"
            aria-label="Escolher imagem PNG ou SVG"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) upload(f, uploadFor ?? undefined)
              setUploadFor(null)
              e.target.value = ''
            }}
          />
        </div>
        <p className="mt-0 text-sm text-muted">Uma imagem PNG ou SVG do seu aparelho, de até 400 KB. Fundo transparente fica mais bonito.</p>
        {mine.length === 0 ? (
          <p className="text-sm text-muted">Você ainda não adicionou ornamentos.</p>
        ) : (
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] gap-2 p-0">
            {mine.map((c) => (
              <li key={c.id} className="flex flex-col items-center gap-1 rounded-[14px] border border-line bg-surface p-2">
                <OrnamentView value={CUSTOM_PREFIX + c.id} className="h-14 w-20" />
                <span className="max-w-full truncate text-xs font-semibold">{c.name}</span>
                <Button size="sm" variant="ghost" onClick={() => remove.mutate(c, `Ornamento “${c.name}”`)} aria-label={`Excluir ${c.name}`}>
                  <Trash2 /> Excluir
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/** Seletor de ícones com busca e grupos. */
export function IconPicker({ value, color, onPick }: { value: string; color: string; onPick: (name: string) => void }) {
  const [group, setGroup] = useState<string>('todos')
  const [q, setQ] = useState('')
  const norm = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const list = ICON_LIBRARY.filter((i) => (group === 'todos' || i.group === group) && (!q.trim() || norm(i.label).includes(norm(q.trim()))))
  return (
    <div className="flex flex-col gap-2">
      {group !== 'imagens' && <input className="input" type="search" aria-label="Buscar ícone" placeholder={`Buscar entre ${ICON_LIBRARY.length} ícones…`} value={q} onChange={(e) => setQ(e.target.value)} />}
      <PillGroup active={group} className="chip-scroll" role="group" aria-label="Grupos de ícones">
        {['todos', 'imagens', ...ICON_GROUPS].map((g) => (
          <button key={g} type="button" className="chip chip-sm" aria-pressed={group === g} onClick={() => setGroup(g)}>
            {g === 'todos' ? 'Todos' : g === 'imagens' ? 'Minhas imagens' : g}
          </button>
        ))}
      </PillGroup>
      {group === 'imagens' ? (
        <GalleryPicker selected={value} onPick={(v) => onPick(v)} />
      ) : (
      <div className="icon-grid" role="group" aria-label="Ícones">
        {list.map((i) => (
          <button key={i.name} type="button" aria-pressed={value === i.name} title={i.label} aria-label={i.label} className={cn('icon-choice', value === i.name && 'is-on')} onClick={() => onPick(i.name)}>
            <DuoIcon name={i.name} color={color} size="lg" />
          </button>
        ))}
        {list.length === 0 && <p className="col-span-full m-0 text-sm text-muted">Nenhum ícone com esse nome.</p>}
      </div>
      )}
    </div>
  )
}
