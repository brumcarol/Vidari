import { useEffect, useMemo, useRef, useState } from 'react'
import * as RD from '@radix-ui/react-dialog'
import { Link } from '@tanstack/react-router'
import { Feather, X } from 'lucide-react'
import { useCollection, useInsert } from '@/data/hooks'
import { LOCALE } from '@/config/locale'
import { addDaysISO, todayISO, toISODateInTZ } from '@/lib/format'
import { isOpen } from '@/domain/hooks'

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
 * Captura rápida: um papel com linhas para escrever (23/12, opção A); o que ela guarda vira um item
 * da Caixa de entrada (tarefa com área "inbox"), sem pedir categoria, página ou prazo.
 */
export function QuickCapture() {
  const [open, setOpen] = useState(false)
  return (
    <RD.Root open={open} onOpenChange={setOpen}>
      <RD.Trigger asChild>
        <button type="button" aria-label="Captura rápida" title="Captura rápida" className="fab fixed right-4 z-40 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] tablet:bottom-6 tablet:right-6">
          <Feather className="h-5 w-5" />
        </button>
      </RD.Trigger>
      <RD.Portal>
        <RD.Overlay className="chat-overlay" />
        <RD.Content className="chat-panel qc" aria-describedby={undefined}>
          {open && <Chat onClose={() => setOpen(false)} />}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}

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
      <RD.Title className="sr-only">Captura rápida</RD.Title>
      <form
        className="qc-paper"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <label htmlFor="captura-texto" className="qc-title">
            O que você não quer esquecer?
          </label>
          <RD.Close className="qc-x" aria-label="Fechar">
            <X aria-hidden />
          </RD.Close>
        </div>
        <textarea
          id="captura-texto"
          ref={inputRef}
          rows={4}
          value={text}
          maxLength={20000}
          autoFocus
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            }
          }}
          className="qc-lines"
        />
        <div className="flex items-center justify-between gap-3">
          <small>A primeira linha vira o título. Enter guarda, Shift+Enter pula linha.</small>
          <button type="submit" className="btn btn-primary btn-sm" aria-label="Guardar na Caixa de entrada" disabled={!text.trim()}>
            Guardar
          </button>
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
