import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { NoteBlock } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { ReadBlocks } from './parts'

export type ReadingPage = { id: string; title: string; blocks: NoteBlock[] }

/**
 * Modo leitura (21/12): só a página, grande, como a folha de um livro, sem ferramentas nem menu.
 * As setas (na tela ou no teclado) passam as páginas; no celular, arrastar para o lado. Esc ou “Sair da leitura” volta.
 */
export function ReadingMode({ title, pages, start, color, onClose, onPage }: { title: string; pages: ReadingPage[]; start: number; color: string; onClose: () => void; onPage?: (i: number) => void }) {
  const [i, setI] = useState(Math.max(0, Math.min(start, pages.length - 1)))
  const sheet = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const go = (n: number) => {
    if (n < 0 || n >= pages.length) return
    setI(n)
    onPage?.(n)
    sheet.current?.scrollTo({ top: 0 })
  }
  const latest = useRef({ i, go, onClose })
  latest.current = { i, go, onClose }

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    closeBtn.current?.focus()
    document.body.classList.add('es-full-open')
    const onKey = (e: KeyboardEvent) => {
      const { i: cur, go: to, onClose: close } = latest.current
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight' || e.key === 'PageDown') to(cur + 1)
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') to(cur - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.classList.remove('es-full-open')
      before?.focus?.()
    }
  }, [])

  // arrastar para o lado (celular)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const page = pages[i]
  if (!page) return null
  return createPortal(
    <div
      className="es-reader"
      role="dialog"
      aria-modal="true"
      aria-label={`Modo leitura: ${title}`}
      style={{ '--c': color } as CSSProperties}
      onTouchStart={(e) => (touch.current = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY })}
      onTouchEnd={(e) => {
        const t = touch.current
        touch.current = null
        if (!t) return
        const dx = e.changedTouches[0]!.clientX - t.x
        const dy = e.changedTouches[0]!.clientY - t.y
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(i + (dx < 0 ? 1 : -1))
      }}
    >
      <button ref={closeBtn} type="button" className="es-reader-close" onClick={onClose}>
        Sair da leitura <X aria-hidden />
      </button>
      <button type="button" className="es-reader-nav is-prev" aria-label="Página anterior" disabled={i === 0} onClick={() => go(i - 1)}>
        <ChevronLeft aria-hidden />
      </button>
      <article ref={sheet} className="es-reader-sheet" aria-live="polite">
        <p className="es-reader-kicker">
          {title}
          {pages.length > 1 && ` · Página ${i + 1} de ${pages.length}`}
        </p>
        <h2 className="es-reader-title">{page.title}</h2>
        {page.blocks.some((b) => b.text.trim() || b.rows?.length || b.ref || b.url) ? <ReadBlocks blocks={page.blocks} /> : <p className="es-reader-empty">Esta página ainda está em branco.</p>}
      </article>
      <button type="button" className="es-reader-nav is-next" aria-label="Próxima página" disabled={i === pages.length - 1} onClick={() => go(i + 1)}>
        <ChevronRight aria-hidden />
      </button>
      {pages.length > 1 && (
        <nav className="es-reader-index" aria-label="Páginas">
          {pages.map((p, k) => (
            <button key={p.id} type="button" className={cn('es-reader-pill', k === i && 'is-on')} aria-current={k === i ? 'page' : undefined} onClick={() => go(k)}>
              {p.title}
            </button>
          ))}
        </nav>
      )}
    </div>,
    document.body,
  )
}
