import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Check, Feather } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useCollection, useInsert } from '@/data/hooks'
import { LOCALE } from '@/config/locale'
import { addDaysISO, todayISO, toISODateInTZ } from '@/lib/format'
import { isOpen } from '@/domain/hooks'
import { DockPanel, NotebookArt } from './DockPanel'
import { useOneDock } from '@/features/common/useOneDock'

const timeFmt = new Intl.DateTimeFormat(LOCALE.language, { hour: '2-digit', minute: '2-digit', hourCycle: LOCALE.hourCycle, timeZone: LOCALE.timeZone })
const dayFmt = new Intl.DateTimeFormat(LOCALE.language, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

/** Separa o texto digitado: a 1ª linha vira o título; o resto, a descrição. */
export function splitCapture(text: string): { title: string; notes: string | null } | null {
  const lines = text.replace(/\r/g, '').split('\n')
  const first = lines.findIndex((l) => l.trim() !== '')
  if (first < 0) return null
  const title = lines[first]!.trim().slice(0, 500)
  const rest = lines
    .slice(first + 1)
    .join('\n')
    .trim()
  return { title, notes: rest || null }
}

/**
 * Captura rápida: o mesmo cabeçalho do botão de Sons (27/12); o que ela guarda vira um item
 * da Caixa de entrada (tarefa com área "inbox"), sem pedir categoria, página ou prazo.
 */
export function QuickCapture() {
  const [open, setOpen] = useState(false)
  useOneDock('captura', open, () => setOpen(false))
  const n = (useCollection('tasks').data ?? []).filter((t) => t.area === 'inbox' && isOpen(t)).length
  return (
    <DockPanel
      open={open}
      onOpenChange={setOpen}
      name="Captura rápida"
      art={<NotebookArt />}
      eyebrow="Caixa de entrada"
      title="O que está na sua cabeça?"
      sub={n ? `${n} ${n === 1 ? 'anotação esperando' : 'anotações esperando'} você organizar` : 'guarde agora, organize depois'}
      trigger={
        <button type="button" aria-label="Captura rápida" title="Captura rápida" className="fab fixed right-4 z-40 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] tablet:bottom-6 tablet:right-6">
          <Feather className="h-5 w-5" />
        </button>
      }
    >
      <Chat onClose={() => setOpen(false)} />
    </DockPanel>
  )
}

const KINDS = ['Ideia', 'Tarefa', 'Lembrar']
function Chat({ onClose }: { onClose: () => void }) {
  const tasks = useCollection('tasks').data
  const insert = useInsert('tasks')
  const [text, setText] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const items = useMemo(
    () =>
      (tasks ?? [])
        .filter((t) => t.area === 'inbox' && isOpen(t))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 40),
    [tasks],
  )
  const today = todayISO()
  const dayLabel = (iso: string) => (iso === today ? 'Guardadas hoje' : iso === addDaysISO(today, -1) ? 'Ontem' : capitalize(dayFmt.format(new Date(iso + 'T12:00:00Z'))))

  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 })
  }, [items.length])

  // campo cresce conforme o texto
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 288)}px`
  }, [text])

  /** Ideia, Tarefa ou Lembrar: vai na frente do texto, para saber do que se trata na hora de organizar */
  const mark = (k: string) => {
    const bare = text.replace(new RegExp(`^(${KINDS.join('|')}): `), '')
    setText(text.startsWith(`${k}: `) ? bare : `${k}: ${bare}`)
    inputRef.current?.focus()
  }
  const send = () => {
    const parsed = splitCapture(text)
    if (!parsed) return
    insert.mutate({ title: parsed.title, notes: parsed.notes, area: 'inbox', status: 'pendente', position: Date.now() })
    setText('')
    inputRef.current?.focus()
  }

  const days = [...new Set(items.map((t) => toISODateInTZ(new Date(t.createdAt))))]
  return (
    <>
      <form
        className="dk-body"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <textarea
          aria-label="O que você não quer esquecer?"
          ref={inputRef}
          rows={2}
          value={text}
          maxLength={20000}
          autoFocus
          placeholder="escreva e guarde, organiza depois"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            }
          }}
          className="dk-in"
        />
        <div className="flex flex-wrap items-center gap-2">
          {KINDS.map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={text.startsWith(`${k}: `)} onClick={() => mark(k)}>
              {k}
            </button>
          ))}
          <Button type="submit" className="ml-auto" aria-label="Guardar na Caixa de entrada" disabled={!text.trim()}>
            <Check aria-hidden className="h-4 w-4" /> Guardar
          </Button>
        </div>
      </form>

      <div ref={listRef} className="qc-saved" role="region" aria-live="polite" aria-label="Capturas na Caixa de entrada">
        <Link to="/caixa-de-entrada" onClick={onClose} className="qc-all">
          abrir a Caixa ›
        </Link>
        {items.length === 0 && (
          <>
            <h3>A caixa de entrada está vazia</h3>
            <p className="m-0 text-sm text-muted">O que você guardar aparece aqui, para organizar depois.</p>
          </>
        )}
        {days.map((day) => (
          <section key={day}>
            <h3>{dayLabel(day)}</h3>
            <ul>
              {items
                .filter((t) => toISODateInTZ(new Date(t.createdAt)) === day)
                .map((t) => (
                  <li key={t.id}>
                    <Feather aria-hidden />
                    <span>
                      <span>{t.title}</span>
                      {t.notes && <small className="line-clamp-2 whitespace-pre-line">{t.notes}</small>}
                    </span>
                    <time>{timeFmt.format(new Date(t.createdAt))}</time>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
