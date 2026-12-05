import type { ReactNode } from 'react'
import { Segmented } from '@/design-system/components'
import { REVIEW_STYLES, WRITING_STYLES, type WritingStyle } from './writing'

/** Botãozinho para escolher o jeito de escrever. */
export function WritingStyleToggle({ value, onChange, reviews }: { value: WritingStyle; onChange: (s: WritingStyle) => void; /** nas avaliações, sem a Folha de diário */ reviews?: boolean }) {
  return (
    <span className="filter-seg">
      <Segmented<WritingStyle> label="Jeito de escrever" value={value} onChange={onChange} options={(reviews ? REVIEW_STYLES : WRITING_STYLES).map((w) => ({ value: w.value, label: w.label }))} />
    </span>
  )
}

/** A área de escrita no jeito escolhido. */
export function WritingArea({ style, children, label }: { style: WritingStyle; children: ReactNode; label?: string }) {
  return (
    <section className={`wbox ws-${style}`} aria-label={label}>
      {children}
    </section>
  )
}

/**
 * Uma pergunta no jeito escolhido: etiqueta pequena (etapa · número), a pergunta, a dica e a resposta.
 * `htmlFor` liga a pergunta ao campo de texto (o leitor de tela lê a pergunta como nome do campo).
 */
export function WriteQ({ kicker, title, hint, htmlFor, labelId, tools, children, extra }: { kicker?: string; title: string; hint?: string; htmlFor?: string; labelId?: string; tools?: ReactNode; children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="wq">
      {(kicker || tools) && (
        <div className="wq-top">
          {kicker && <span className="wk">{kicker}</span>}
          {tools && <span className="wq-tools">{tools}</span>}
        </div>
      )}
      {htmlFor ? (
        <label className="wt" htmlFor={htmlFor} id={labelId}>
          {title}
        </label>
      ) : (
        <p className="wt" id={labelId}>
          {title}
        </p>
      )}
      {hint && <p className="wh">{hint}</p>}
      <div className="wa">{children}</div>
      {extra}
    </div>
  )
}
