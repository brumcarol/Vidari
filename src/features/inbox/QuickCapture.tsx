import { useEffect, useMemo, useRef, useState } from 'react'
import * as RD from '@radix-ui/react-dialog'
import { Link } from '@tanstack/react-router'
import { ArrowUp, Feather, X } from 'lucide-react'
import { useCollection, useInsert } from '@/data/hooks'
import { Grimoire } from '@/design-system/icons/ornaments'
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
 * Captura rápida em formato de conversa: cada mensagem enviada vira um item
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
        <RD.Content className="chat-panel" aria-describedby={undefined}>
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
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .slice(-40),
    [tasks],
  )
  const today = todayISO()
  const dayLabel = (iso: string) => (iso === today ? 'Hoje' : iso === addDaysISO(today, -1) ? 'Ontem' : capitalize(dayFmt.format(new Date(iso + 'T12:00:00Z'))))

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [items.length])

  // campo cresce conforme o texto
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [text])

  const send = () => {
    const parsed = splitCapture(text)
    if (!parsed) return
    insert.mutate({ title: parsed.title, notes: parsed.notes, area: 'inbox', status: 'pendente', position: Date.now() })
    setText('')
    inputRef.current?.focus()
  }

  let lastDay = ''
  return (
    <>
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand text-brand-ink">
          <Feather className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <RD.Title className="m-0 font-display text-xl font-semibold leading-tight">Captura rápida</RD.Title>
          <Link to="/caixa-de-entrada" onClick={onClose} className="text-xs text-brand no-underline hover:underline">
            Vai para a Caixa de entrada
          </Link>
        </div>
        <RD.Close className="icon-btn" aria-label="Fechar">
          <X className="h-4 w-4" />
        </RD.Close>
      </header>

      <div ref={listRef} className="chat-list" aria-live="polite" aria-label="Capturas na Caixa de entrada">
        {items.length === 0 ? (
          <div className="m-auto flex flex-col items-center gap-1 px-6 text-center text-sm text-muted">
            <Grimoire className="h-12 w-24 opacity-70" />
            <p className="m-0 font-semibold text-ink">A caixa de entrada está vazia</p>
            <p className="m-0">O que você não quer esquecer? Escreva aqui e organize depois.</p>
          </div>
        ) : (
          items.map((t) => {
            const day = toISODateInTZ(new Date(t.createdAt))
            const sep = day !== lastDay
            lastDay = day
            return (
              <div key={t.id} className="flex flex-col">
                {sep && <div className="chat-day">{dayLabel(day)}</div>}
                <div className="chat-bubble">
                  <p className="m-0 font-semibold">{t.title}</p>
                  {t.notes && <p className="m-0 mt-0.5 whitespace-pre-line opacity-90">{t.notes}</p>}
                  <span className="chat-time">{timeFmt.format(new Date(t.createdAt))}</span>
                </div>
              </div>
            )
          })
        )}
      </div>

      <form
        className="chat-composer"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <label htmlFor="captura-texto" className="sr-only">
          O que você não quer esquecer?
        </label>
        <textarea
          id="captura-texto"
          ref={inputRef}
          rows={1}
          value={text}
          maxLength={20000}
          autoFocus
          placeholder="Escreva algo para não esquecer…"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            }
          }}
          className="chat-input"
        />
        <button type="submit" className="chat-send" aria-label="Enviar para a Caixa de entrada" disabled={!text.trim()}>
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
      <p className="m-0 px-4 pb-3 text-[0.6875rem] text-muted">A 1ª linha vira o título; as outras, a descrição. Enter envia · Shift+Enter pula linha.</p>
    </>
  )
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
