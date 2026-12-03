import { useRef, useState } from 'react'
import { ImagePlus, RotateCcw, Trash2 } from 'lucide-react'
import { PAGES, pageByKey, type PageDef } from '@/config/navigation'
import { Button, Dialog } from '@/design-system/components'
import { SelectField } from '@/design-system/components/Field'
import { toast } from '@/design-system/components/Toaster'
import { DuoIcon, ICON_LIBRARY } from '@/design-system/icons/Icon'
import { ORNAMENT_CATALOG } from '@/design-system/icons/ornaments'
import { CUSTOM_PREFIX, NO_ORNAMENT, OrnamentView } from '@/design-system/icons/OrnamentView'
import { DECOR, iconOf, pageColor, useGlobalTokens, useSaveDecor } from '@/design-system/theme/decor'
import { useCollection, useInsert, useRemove } from '@/data/hooks'
import { cn } from '@/lib/cn'

const pageLabel = (p: PageDef) => (p.parent ? `${pageByKey(p.parent)?.label} › ${p.label}` : p.label)

/** Personalizar › Ícones: trocar o ícone de qualquer página. Vale na hora, no menu e nos cabeçalhos. */
export function IconsPanel() {
  const tokens = useGlobalTokens()
  const saveDecor = useSaveDecor()
  const [editing, setEditing] = useState<PageDef | null>(null)
  return (
    <div>
      <p className="mt-0 text-sm text-muted">Ícones duotom: na cor do pilar nas páginas de pilar e na cor principal da paleta nas outras. Toque numa página para trocar o ícone; muda na hora, para todas as páginas.</p>
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-2 p-0">
        {PAGES.map((p) => {
          const changed = !!tokens[DECOR.icon(p.key)]
          return (
            <li key={p.key}>
              <button type="button" className="decor-row" onClick={() => setEditing(p)} aria-label={`Trocar o ícone de ${pageLabel(p)}`}>
                <DuoIcon name={iconOf(p, tokens)} color={pageColor(p)} />
                <span className="min-w-0 flex-1 truncate">{pageLabel(p)}</span>
                {changed && <span className="text-[0.6875rem] text-muted">trocado</span>}
              </button>
            </li>
          )
        })}
      </ul>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title={editing ? `Ícone de ${editing.label}` : ''} description="Escolha um ícone da biblioteca.">
        {editing && (
          <>
            <div className="icon-grid" role="group" aria-label="Ícones">
              {ICON_LIBRARY.map((i) => {
                const on = iconOf(editing, tokens) === i.name
                return (
                  <button
                    key={i.name}
                    type="button"
                    aria-pressed={on}
                    title={i.label}
                    aria-label={i.label}
                    className={cn('icon-choice', on && 'is-on')}
                    onClick={() => {
                      saveDecor({ [DECOR.icon(editing.key)]: i.name === editing.icon ? '' : i.name })
                      setEditing(null)
                    }}
                  >
                    <DuoIcon name={i.name} color={pageColor(editing)} size="lg" />
                  </button>
                )
              })}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => (saveDecor({ [DECOR.icon(editing.key)]: '' }), setEditing(null))}>
                <RotateCcw /> Voltar ao padrão
              </Button>
            </div>
          </>
        )}
      </Dialog>
    </div>
  )
}

const MAX_BYTES = 400 * 1024

/** Personalizar › Ornamentos: o ornamento de cada página (cabeçalho e página vazia) e os enviados por ela. */
export function OrnamentsPanel({ initialPage }: { initialPage: string | null }) {
  const tokens = useGlobalTokens()
  const saveDecor = useSaveDecor()
  const custom = useCollection('custom_ornaments')
  const insert = useInsert('custom_ornaments')
  const remove = useRemove('custom_ornaments')
  const file = useRef<HTMLInputElement>(null)
  const [pageKey, setPageKey] = useState(initialPage && pageByKey(initialPage) ? initialPage : 'dashboard')
  const mine = (custom.data ?? []).filter((c) => !c.deletedAt)

  const upload = (f: File) => {
    if (!['image/png', 'image/svg+xml'].includes(f.type)) return toast({ message: 'Escolha uma imagem PNG ou SVG.' })
    if (f.size > MAX_BYTES) return toast({ message: 'A imagem é grande demais. Use uma de até 400 KB.' })
    const reader = new FileReader()
    reader.onload = () => {
      const raw = String(reader.result)
      // garante o formato aceito pelo banco (base64)
      const dataUrl = raw.startsWith('data:image/svg+xml;base64,') || raw.startsWith('data:image/png;base64,') ? raw : null
      if (!dataUrl) return toast({ message: 'Não consegui ler essa imagem. Tente outra.' })
      const name = f.name.replace(/\.(png|svg)$/i, '').slice(0, 80) || 'Meu ornamento'
      insert.mutate({ name, dataUrl })
      toast({ message: `Ornamento “${name}” adicionado.` })
    }
    reader.readAsDataURL(f)
  }

  const options = [
    { value: '', label: 'Padrão da página' },
    { value: NO_ORNAMENT, label: 'Nenhum' },
    ...ORNAMENT_CATALOG.map((o) => ({ value: o.id as string, label: o.label })),
    ...mine.map((c) => ({ value: CUSTOM_PREFIX + c.id, label: `${c.name} (meu)` })),
  ]

  const picker = (which: 'header' | 'empty', title: string) => {
    const key = which === 'header' ? DECOR.headerOrnament(pageKey) : DECOR.emptyOrnament(pageKey)
    const value = tokens[key] ?? ''
    return (
      <section>
        <h4 className="mb-2 mt-0 text-sm font-semibold">{title}</h4>
        <div className="orn-grid" role="radiogroup" aria-label={title}>
          {options.map((o) => (
            <button key={o.value || 'padrao'} type="button" role="radio" aria-checked={value === o.value} className="orn-choice" onClick={() => saveDecor({ [key]: o.value })}>
              <span className="orn-choice-art">{o.value && o.value !== NO_ORNAMENT ? <OrnamentView value={o.value} className="h-12 w-14" /> : <span className="text-xs text-muted">{o.value ? '—' : 'Aa'}</span>}</span>
              <span className="orn-choice-label">{o.label}</span>
            </button>
          ))}
        </div>
      </section>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="m-0 text-sm text-muted">Escolha o ornamento do topo e o da página vazia de cada página. Muda na hora.</p>
      <SelectField label="Página" value={pageKey} onChange={(e) => setPageKey(e.target.value)} options={PAGES.map((p) => ({ value: p.key, label: pageLabel(p) }))} className="max-w-sm" />
      {picker('header', 'No cabeçalho (topo da página)')}
      {picker('empty', 'Na página vazia')}

      <section>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h4 className="m-0 mr-auto text-sm font-semibold">Meus ornamentos</h4>
          <Button size="sm" variant="secondary" onClick={() => file.current?.click()}>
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
              if (f) upload(f)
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
