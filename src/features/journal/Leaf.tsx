import { useLayoutEffect, useRef, useState, type TextareaHTMLAttributes } from 'react'
import type { JournalDay } from '@/domain/entities'
import { useAutosave } from '@/data/useAutosave'
import { useDayWriter } from './data'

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
