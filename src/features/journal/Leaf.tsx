import { useLayoutEffect, useRef, useState, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { JournalDay } from '@/domain/entities'
import { answered } from '@/domain/journal'
import { useAutosave } from '@/data/useAutosave'
import { useDayWriter } from './data'
import { DayLink, longDay } from './ui'

/** Campo de escrever que cresce com o texto: a folha fica mais comprida, sem rolagem por dentro. */
export function AutoText({ value, className, ...rest }: { value: string } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value'>) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [value, width])
  return <textarea ref={ref} rows={1} value={value} className={className ?? 'jn-write'} {...rest} />
}

/** Uma pergunta com a resposta, escrita direto na folha. */
export function Answer({ label, value, onSave, autoFocus }: { label: string; value: string; onSave: (v: string) => void; autoFocus?: boolean }) {
  const [v, setV, flush] = useAutosave(value, onSave)
  return (
    <label className="jn-qa">
      <span className="jn-q">{label}</span>
      <AutoText value={v} autoFocus={autoFocus} onChange={(e) => setV(e.target.value)} onBlur={flush} placeholder="escreva aqui…" />
    </label>
  )
}

/** O título do dia, na folha. */
export function DayTitle({ day, rec }: { day: string; rec: JournalDay | undefined }) {
  const writer = useDayWriter()
  const [title, setTitle, flush] = useAutosave(rec?.title ?? '', (v) => writer.patch(day, rec, { title: v.slice(0, 300) || null }))
  return <input className="jn-daytitle" value={title} onChange={(e) => setTitle(e.target.value)} onBlur={flush} placeholder="Um título para este dia" aria-label="Título do dia" maxLength={300} />
}

/** A escrita livre do dia: o resto da folha. */
export function FreeWriting({ day, rec }: { day: string; rec: JournalDay | undefined }) {
  const writer = useDayWriter()
  const [free, setFree, flush] = useAutosave(rec?.freeText ?? '', (v) => writer.patch(day, rec, { freeText: v || null }))
  return <AutoText className="jn-write is-free" value={free} onChange={(e) => setFree(e.target.value)} onBlur={flush} placeholder="Escreva livre aqui…" aria-label="Escrita livre" />
}

/** A folha de outro dia, só para ler (a da esquerda, na página do dia). */
export function ReadLeaf({ day, rec, extra }: { day: string; rec: JournalDay | undefined; extra?: ReactNode }) {
  const ans = rec ? answered(rec) : []
  const blank = !ans.length && !rec?.title && !rec?.freeText?.trim() && !extra
  return (
    <section className="jn-leaf is-before" aria-label={`A folha de ${longDay(day)}`}>
      <span className="jn-leaf-day">{longDay(day)}</span>
      <h2 className="jn-leaf-title">{rec?.title || (blank ? 'Folha em branco' : 'Sem título')}</h2>
      {ans.map(([id, v]) => (
        <div key={id} className="jn-qa">
          <span className="jn-q">{v.q}</span>
          <p className="jn-write is-read">{v.a}</p>
        </div>
      ))}
      {rec?.freeText?.trim() && <p className="jn-write is-read">{rec.freeText}</p>}
      {extra}
      {blank && <p className="jn-leaf-empty">Nada foi escrito neste dia.</p>}
      <span className="jn-leaf-pn">
        <DayLink day={day}>{blank ? 'escrever neste dia' : 'abrir este dia'}</DayLink>
      </span>
    </section>
  )
}

/** O caderno aberto, com as setas de folhear na própria página. */
export function Book({ label, onPrev, onNext, prevLabel = 'Dia anterior', nextLabel = 'Dia seguinte', canPrev = true, canNext = true, className, children }: { label: string; className?: string; onPrev: () => void; onNext: () => void; prevLabel?: string; nextLabel?: string; canPrev?: boolean; canNext?: boolean; children: ReactNode }) {
  return (
    <div className={cn('jn-spread is-book', className)} role="group" aria-label={label}>
      <button type="button" className="jn-flip" onClick={onPrev} disabled={!canPrev} aria-label={prevLabel}>
        <ChevronLeft aria-hidden />
      </button>
      {children}
      <button type="button" className="jn-flip is-next" onClick={onNext} disabled={!canNext} aria-label={nextLabel}>
        <ChevronRight aria-hidden />
      </button>
    </div>
  )
}
