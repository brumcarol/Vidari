import { useState, type CSSProperties } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ArrowLeft, MoreHorizontal, Pencil, Plus } from 'lucide-react'
import type { JournalPage } from '@/domain/entities'
import { useAutosave } from '@/data/useAutosave'
import { useFileUrl } from '@/data/media'
import { Button, Dialog } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { NoteEditor } from '../studies/NoteEditor'
import { firstImage, usePageWriter } from './data'
import { Sticker } from './Sticker'
import { fromMine, PAGE_TEMPLATES, templateOf, type MyTemplate } from './templates'
import { usePreference } from '../prefs/usePreference'
import { newId } from '@/lib/id'

function useMyTemplates() {
  const pref = usePreference<{ list: MyTemplate[] }>('diario-modelos', { list: [] })
  return { list: pref.value.list, save: (list: MyTemplate[]) => pref.save({ list }) }
}
import { dayMonthLong, isISODay } from './ui'

/** As páginas extras de um dia: cartões (com a primeira foto de capa) e “+ Nova página”. */
export function ExtraPagesGrid({ day, pages, onOpen }: { day: string; pages: JournalPage[]; onOpen: (id: string) => void }) {
  const [picking, setPicking] = useState(false)
  const writer = usePageWriter()
  const mine = useMyTemplates()
  const createMine = (t: MyTemplate) => {
    const pos = pages.length ? Math.max(...pages.map((p) => p.position)) + 1 : 0
    const id = writer.create(day, t.label, null, fromMine(t), pos)
    setPicking(false)
    onOpen(id)
  }
  const [tpl, setTpl] = useState<MyTemplate | null>(null)
  const create = (tplId: string) => {
    const t = templateOf(tplId)
    const pos = pages.length ? Math.max(...pages.map((p) => p.position)) + 1 : 0
    const id = writer.create(day, t.id === 'branco' ? '' : t.label, t.id === 'branco' ? null : t.id, t.make(), pos)
    setPicking(false)
    onOpen(id)
  }
  return (
    <section aria-label="Páginas extras" className="flex flex-col gap-3">
      <div className="jn-xp">
        {pages.map((p, i) => (
          <PageCard key={p.id} page={p} index={i} pages={pages} onOpen={() => onOpen(p.id)} />
        ))}
        <button type="button" className="jn-xp-add" onClick={() => setPicking(true)}>
          <Plus aria-hidden /> Nova página
        </button>
      </div>
      {picking && (
        <Dialog open onOpenChange={setPicking} title="Nova página">
          <div className="jn-tpl">
            {mine.list.map((t) => (
              <div key={t.id} className="jn-tpl-mine">
                <button type="button" className="jn-tpl-opt" onClick={() => createMine(t)}>
                  <Sticker id="branco" />
                  {t.label}
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar o modelo ${t.label}`} onClick={() => (setPicking(false), setTpl(t))}>
                  <Pencil aria-hidden />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Apagar o modelo ${t.label}`} onClick={() => window.confirm(`Apagar o modelo “${t.label}”? As páginas feitas com ele continuam.`) && mine.save(mine.list.filter((x) => x.id !== t.id))}>
                  ×
                </button>
              </div>
            ))}
            {PAGE_TEMPLATES.map((t) => (
              <button key={t.id} type="button" className="jn-tpl-opt" style={{ '--c': t.color } as CSSProperties} onClick={() => create(t.id)}>
                <Sticker id={t.id} />
                {t.label}
              </button>
            ))}
            <button type="button" className="jn-tpl-opt is-new" onClick={() => (setPicking(false), setTpl({ id: '', label: '', blocks: [] as MyTemplate['blocks'] }))}>
              <Plus aria-hidden className="jn-stk" />
              Criar um modelo
            </button>
          </div>
        </Dialog>
      )}
      {tpl && (
        <TemplateDialog
          tpl={tpl}
          onClose={() => setTpl(null)}
          onSave={(label, blocks) => {
            mine.save(tpl.id ? mine.list.map((t) => (t.id === tpl.id ? { ...t, label, blocks } : t)) : [...mine.list, { id: newId().slice(0, 8), label, blocks }])
            setTpl(null)
            toast({ message: `Modelo “${label}” guardado. Ele aparece em Nova página.` })
          }}
        />
      )}
    </section>
  )
}

/** Criar ou mudar um modelo dela: o nome e o desenho da página, em blocos. */
function TemplateDialog({ tpl, onClose, onSave }: { tpl: MyTemplate; onClose: () => void; onSave: (label: string, blocks: MyTemplate['blocks']) => void }) {
  const [label, setLabel] = useState(tpl.label)
  const [blocks, setBlocks] = useState<MyTemplate['blocks']>(tpl.id ? tpl.blocks : templateOf('branco').make())
  return (
    <Dialog open side wide onOpenChange={(o) => !o && onClose()} title={tpl.id ? 'Editar o modelo' : 'Criar um modelo'}>
      <div className="flex flex-col gap-3">
        <input className="jn-daytitle" value={label} placeholder="Nome do modelo" aria-label="Nome do modelo" maxLength={60} onChange={(e) => setLabel(e.target.value)} />
        <NoteEditor blocks={blocks} onChange={setBlocks} label="Modelo" placeholder="Monte a página: digite “/” para títulos, perguntas, listas, fotos, colunas e mais." />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!label.trim()} onClick={() => onSave(label.trim(), blocks)}>
            Salvar modelo
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

function Cover({ page }: { page: JournalPage }) {
  const src = useFileUrl(firstImage(page.blocks))
  const t = templateOf(page.template)
  return (
    <span className="jn-sheet" style={{ '--c': t.color } as CSSProperties} aria-hidden>
      {src ? <img src={src} alt="" loading="lazy" /> : <em>{(page.plain ?? '').slice(0, 110)}</em>}
      <Sticker id={t.id} />
    </span>
  )
}

function PageCard({ page, index, pages, onOpen }: { page: JournalPage; index: number; pages: JournalPage[]; onOpen: () => void }) {
  const writer = usePageWriter()
  const mine = useMyTemplates()
  const [moving, setMoving] = useState(false)
  const name = page.title || 'Página sem título'
  const swap = (d: number) => {
    const other = pages[index + d]
    if (!other) return
    writer.save(page, { position: other.position })
    writer.save(other, { position: page.position === other.position ? page.position - d : page.position })
  }
  return (
    <div className="jn-xp-card">
      <button type="button" className="jn-xp-open" onClick={onOpen}>
        <Cover page={page} />
        <span className="jn-xp-text">
          <b>{name}</b>
          <small>{templateOf(page.template).label}</small>
        </span>
      </button>
      <Popover.Root>
        <Popover.Trigger asChild>
          <button type="button" className="jn-xp-menu" aria-label={`Mais opções: ${name}`}>
            <MoreHorizontal aria-hidden />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="popover jn-menu" align="end" sideOffset={4}>
            <Popover.Close asChild>
              <button type="button" onClick={() => {
                const t = window.prompt('Nome da página', page.title)
                if (t !== null) writer.save(page, { title: t.trim().slice(0, 200) })
              }}>
                Renomear
              </button>
            </Popover.Close>
            <Popover.Close asChild>
              <button type="button" onClick={() => (writer.duplicate(page), toast({ message: 'Página duplicada.' }))}>
                Duplicar
              </button>
            </Popover.Close>
            <Popover.Close asChild>
              <button type="button" onClick={() => {
                const label = window.prompt('Nome do modelo', page.title || 'Meu modelo')
                if (!label?.trim()) return
                mine.save([...mine.list, { id: newId().slice(0, 8), label: label.trim().slice(0, 60), blocks: page.blocks }])
                toast({ message: `Modelo “${label.trim()}” salvo. Ele aparece em Nova página.` })
              }}>
                Salvar como modelo
              </button>
            </Popover.Close>
            <Popover.Close asChild>
              <button type="button" onClick={() => setMoving(true)}>
                Mover para outro dia
              </button>
            </Popover.Close>
            {index > 0 && (
              <Popover.Close asChild>
                <button type="button" onClick={() => swap(-1)}>
                  Trazer para antes
                </button>
              </Popover.Close>
            )}
            {index < pages.length - 1 && (
              <Popover.Close asChild>
                <button type="button" onClick={() => swap(1)}>
                  Levar para depois
                </button>
              </Popover.Close>
            )}
            <Popover.Close asChild>
              <button type="button" className="is-danger" onClick={() => window.confirm(`Excluir “${name}”? Ela fica na Lixeira por 30 dias.`) && writer.remove(page)}>
                Excluir
              </button>
            </Popover.Close>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {moving && <MoveDialog page={page} onClose={() => setMoving(false)} />}
    </div>
  )
}

function MoveDialog({ page, onClose }: { page: JournalPage; onClose: () => void }) {
  const writer = usePageWriter()
  const [day, setDay] = useState(page.day)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Mover para outro dia" description={page.title || 'Página sem título'}>
      <label className="flex flex-col gap-1 text-sm">
        Novo dia
        <input type="date" className="input" value={day} onChange={(e) => isISODay(e.target.value) && setDay(e.target.value)} />
      </label>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="primary" disabled={day === page.day} onClick={() => (writer.save(page, { day }), toast({ message: `Página movida para ${dayMonthLong(day)}.` }), onClose())}>
          Mover
        </Button>
      </div>
    </Dialog>
  )
}

/** Uma página extra aberta: o nome e o editor em blocos do Caderno (salva sozinha). */
export function ExtraPageEditor({ page, onBack }: { page: JournalPage; onBack: () => void }) {
  const mine = useMyTemplates()
  const writer = usePageWriter()
  const [title, setTitle, flushTitle] = useAutosave(page.title, (v) => writer.save(page, { title: v.slice(0, 200) }))
  const [blocks, setBlocks] = useAutosave(page.blocks, (b) => writer.save(page, { blocks: b }))
  return (
    <section className="jn-paper jn-xp-page" aria-label={`Página extra: ${page.title || 'sem título'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="jn-back" onClick={onBack}>
          <ArrowLeft aria-hidden /> Páginas de {dayMonthLong(page.day)}
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            const label = (window.prompt('Nome do modelo', title || 'Meu modelo') ?? '').trim().slice(0, 60)
            if (!label) return
            const same = mine.list.find((t) => t.label === label)
            mine.save(same ? mine.list.map((t) => (t.id === same.id ? { ...t, blocks } : t)) : [...mine.list, { id: newId().slice(0, 8), label, blocks }])
            toast({ message: same ? 'Modelo atualizado.' : 'Modelo guardado. Ele aparece em “Nova página”.' })
          }}
        >
          Salvar como modelo
        </button>
      </div>
      <input className="jn-daytitle" value={title} placeholder="Nome da página" aria-label="Nome da página" maxLength={200} onChange={(e) => setTitle(e.target.value)} onBlur={flushTitle} />
      <NoteEditor key={page.id} blocks={blocks} onChange={setBlocks} label="Página extra" placeholder="Escreva aqui. Digite “/” para títulos, listas, fotos, galeria, vídeo, GIF, colunas e mais." />
    </section>
  )
}
