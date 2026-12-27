import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { toast } from '@/design-system/components/Toaster'
import { cn } from '@/lib/cn'
import type { NoteBlock } from '@/domain/entities'
import { splitPages } from '@/domain/studies'
import type { ExportDoc, ExportFormat, ExportSection } from './exportNotes'

/** Um caderno vira uma seção do arquivo: o nome das páginas só aparece quando há mais de uma ou ela ganhou nome. `only` = só aquela página. */
export function noteSection(title: string, blocks: NoteBlock[], extra: Omit<ExportSection, 'title' | 'pages'> = {}, only?: number): ExportSection {
  const pages = splitPages(blocks)
  const named = pages.length > 1 || !!pages[0]?.marker
  const list = only === undefined ? pages : pages.slice(only, only + 1)
  return { ...extra, title, pages: list.map((p) => ({ title: named ? p.title : null, blocks: p.blocks })) }
}

export type DownloadOption = { key: string; label: string; hint?: string }

/** O botão “Baixar” (Fichário e Caderno): escolhe o que baixar e o formato, PDF ou Word (abre também no Google Docs). */
export function DownloadMenu({ title, options, build, className }: { title: string; options: DownloadOption[]; build: (key: string) => ExportDoc | null; className?: string }) {
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState(options[0]?.key ?? '')
  const [fmt, setFmt] = useState<ExportFormat>('pdf')
  const [busy, setBusy] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  // a janelinha não pode ficar atrás do menu lateral nem sair da tela: empurra para dentro
  useLayoutEffect(() => {
    const el = pop.current
    if (!open || !el) return
    el.style.transform = ''
    const r = el.getBoundingClientRect()
    const aside = document.querySelector('.app-aside')?.getBoundingClientRect()
    const min = (aside && aside.width && aside.right < window.innerWidth / 2 ? aside.right : 0) + 8
    const max = window.innerWidth - 8
    const dx = r.left < min ? min - r.left : r.right > max ? max - r.right : 0
    // não cabe embaixo: abre para cima do botão
    const btn = ref.current!.getBoundingClientRect()
    const dy = r.bottom > window.innerHeight - 90 && btn.top - r.height > 8 ? btn.top - r.height - 6 - r.top : 0
    if (dx || dy) el.style.transform = `translate(${dx}px, ${dy}px)`
  }, [open])
  const chosen = options.some((o) => o.key === pick) ? pick : (options[0]?.key ?? '')
  useEffect(() => {
    if (!open) return
    const off = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', off)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', off)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  const run = async () => {
    const d = build(chosen)
    if (!d || !d.sections.length) return toast({ message: 'Não há nada escrito para baixar aqui.' })
    setBusy(true)
    try {
      const { downloadNotes } = await import('./exportNotes')
      await downloadNotes(d, fmt)
      setOpen(false)
    } catch {
      toast({ message: 'Não deu para fazer o arquivo. Tente de novo.' })
    } finally {
      setBusy(false)
    }
  }
  return (
    <span className={cn('nb-anchor', className)} ref={ref}>
      <button type="button" className="nb-tool dl-btn" aria-label="Baixar" title="Baixar em PDF ou Word" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}>
        <Download aria-hidden /> <span className="nb-tool-t">Baixar</span>
      </button>
      {open && (
        <div ref={pop} className="note-menu nb-pop dl-pop" role="dialog" aria-label={title}>
          <p className="note-menu-k">{title}</p>
          <div role="radiogroup" aria-label="O que baixar" className="flex flex-col gap-0.5">
            {options.map((o) => (
              <button key={o.key} type="button" role="radio" aria-checked={chosen === o.key} className={cn('note-menu-opt', chosen === o.key && 'is-on')} onClick={() => setPick(o.key)}>
                <b>{o.label}</b>
                {o.hint && <small>{o.hint}</small>}
              </button>
            ))}
          </div>
          <div className="dl-fmt" role="radiogroup" aria-label="Formato">
            <span>Formato:</span>
            <button type="button" role="radio" aria-checked={fmt === 'pdf'} className="chip chip-sm" onClick={() => setFmt('pdf')}>
              PDF
            </button>
            <button type="button" role="radio" aria-checked={fmt === 'docx'} className="chip chip-sm" onClick={() => setFmt('docx')}>
              Word / Docs
            </button>
          </div>
          <button type="button" className="btn btn-primary btn-sm dl-go" disabled={busy} onClick={() => void run()}>
            {busy ? 'Fazendo o arquivo…' : `Baixar em ${fmt === 'pdf' ? 'PDF' : 'Word'}`}
          </button>
          <small className="dl-note">O arquivo é feito no seu aparelho. O Word (.docx) também abre no Google Docs.</small>
        </div>
      )}
    </span>
  )
}
