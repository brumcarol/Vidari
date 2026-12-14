import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, CloudOff, Loader2, Maximize2, Minimize2 } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import type { Poem } from '@/domain/entities'
import { useWriteQueue } from '@/data/write-queue'
import { nowISO } from '@/lib/id'
import { cn } from '@/lib/cn'
import { Button } from '@/design-system/components'
import { fullStyle, paperById, sheetVars, useFont } from './look'
import { usePoemActions, usePoemPrefs } from './data'

/**
 * A folha de escrever. Começa a escrever na hora: o poema só é criado quando aparece a primeira letra.
 * Salva sozinho 0,8 s depois de parar de digitar (e ao sair). Enquanto isso, guarda uma cópia no aparelho:
 * se o app fechar antes de salvar, ela aparece para recuperar. Volta no ponto em que você parou (cursor).
 */
/** O último poema que nasceu de uma folha em branco: a página continua a mesma quando ele ganha endereço. */
export const bornFromBlank: { id: string | null } = { id: null }
const BACKUP = (id: string) => `vidari:poema-copia:${id}`
type Backup = { title: string; body: string; at: string }
const readBackup = (id: string): Backup | null => {
  try {
    const raw = localStorage.getItem(BACKUP(id))
    return raw ? (JSON.parse(raw) as Backup) : null
  } catch {
    return null
  }
}
const writeBackup = (id: string, b: Backup) => {
  try {
    localStorage.setItem(BACKUP(id), JSON.stringify(b))
  } catch {
    /* sem espaço no aparelho: a fila de gravação continua valendo */
  }
}
const dropBackup = (id: string) => {
  try {
    localStorage.removeItem(BACKUP(id))
  } catch {
    /* nada */
  }
}

export function PoemEditor({ poem, focusMode, onFocusMode, onAside }: { poem: Poem | null; focusMode: boolean; onFocusMode: (v: boolean) => void; onAside?: React.ReactNode }) {
  const actions = usePoemActions()
  const prefs = usePoemPrefs()
  const navigate = useNavigate()
  const idRef = useRef<string | null>(poem?.id ?? null)
  const [title, setTitle] = useState(poem?.title ?? '')
  const [body, setBody] = useState(poem?.body ?? '')
  const pending = useRef<{ title?: string; body?: string } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const latest = useRef({ title, body })
  latest.current = { title, body }
  const [recover, setRecover] = useState<Backup | null>(() => {
    const b = readBackup(poem?.id ?? 'novo')
    if (!b) return null
    if (poem && b.body === poem.body && (b.title || '') === (poem.title || '')) return null
    if (!poem && !b.body.trim() && !b.title.trim()) return null
    return b
  })

  const style = fullStyle(poem?.style ?? prefs.value.style)
  useFont(style.font)

  // mudanças vindas de outro aparelho entram quando não há nada esperando para salvar
  useEffect(() => {
    if (!poem || pending.current) return
    setTitle(poem.title ?? '')
    setBody(poem.body)
  }, [poem?.title, poem?.body]) // eslint-disable-line react-hooks/exhaustive-deps

  const caretNow = () => area.current?.selectionStart ?? null

  const flush = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    const p = pending.current
    if (!p) return
    pending.current = null
    useWriteQueue.setState((s) => ({ typing: Math.max(0, s.typing - 1) }))
    const { title: t, body: b } = latest.current
    if (!idRef.current) {
      if (!t.trim() && !b.trim()) return
      const id = actions.create({ title: t.trim() || null, body: b })
      idRef.current = id
      bornFromBlank.id = id
      dropBackup('novo')
      // o endereço passa a ser o do poema (continua escrevendo sem piscar)
      void navigate({ to: '/palavras/poemas/poema/$id', params: { id }, search: { modo: 'escrever' }, replace: true } as never)
      return
    }
    actions.update.mutate({ id: idRef.current, patch: { ...(p.title !== undefined ? { title: p.title.trim() ? p.title : null } : {}), ...(p.body !== undefined ? { body: p.body } : {}), caret: caretNow(), editedAt: nowISO() } })
    dropBackup(idRef.current)
  }
  const flushRef = useRef(flush)
  flushRef.current = flush

  const change = (patch: { title?: string; body?: string }) => {
    if (!pending.current) useWriteQueue.setState((s) => ({ typing: s.typing + 1 }))
    pending.current = { ...pending.current, ...patch }
    const next = { title: patch.title ?? latest.current.title, body: patch.body ?? latest.current.body }
    writeBackup(idRef.current ?? 'novo', { ...next, at: nowISO() })
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => flushRef.current(), 800)
  }

  // ao sair (trocar de página, fechar): salva o que faltar e guarda onde parou
  useEffect(
    () => () => {
      flushRef.current()
      const id = idRef.current
      const c = area.current?.selectionStart
      if (id && typeof c === 'number' && c !== poem?.caret) actions.update.mutate({ id, patch: { caret: c } })
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  )

  // volta exatamente onde parou: cursor no mesmo lugar e a folha rolada até ele
  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    grow(el)
    const pos = Math.min(poem?.caret ?? body.length, body.length)
    el.focus({ preventScroll: true })
    el.setSelectionRange(pos, pos)
    const line = body.slice(0, pos).split('\n').length
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 30
    const y = el.getBoundingClientRect().top + window.scrollY + line * lh - window.innerHeight / 2
    if (line > 6) window.scrollTo({ top: Math.max(0, y) })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (area.current) grow(area.current)
  }, [body, style.size, style.lineHeight, style.width])

  const paper = paperById(style.paper)
  return (
    <div className={cn('pm-write', focusMode && 'is-focus')}>
      <div className="pm-write-bar">
        <SaveState />
        <Button size="sm" variant="ghost" onClick={() => onFocusMode(!focusMode)} aria-pressed={focusMode}>
          {focusMode ? <Minimize2 /> : <Maximize2 />} {focusMode ? 'Sair da tela limpa' : 'Tela limpa'}
        </Button>
      </div>
      {recover && (
        <div className="pm-recover" role="alert">
          <span>
            Encontrei um texto que não chegou a ser salvo ({new Date(recover.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}).
          </span>
          <Button
            size="sm"
            onClick={() => {
              setTitle(recover.title)
              setBody(recover.body)
              change({ title: recover.title, body: recover.body })
              setRecover(null)
            }}
          >
            Recuperar
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              dropBackup(idRef.current ?? 'novo')
              setRecover(null)
            }}
          >
            Descartar
          </Button>
        </div>
      )}
      <div className="pm-write-grid">
        <section className={cn('pm-sheet', paper.lines && 'is-lined', paper.dark && 'is-dark')} style={sheetVars(style) as CSSProperties} aria-label="Folha do poema">
          <input
            className="pm-title-input"
            aria-label="Título (opcional)"
            placeholder="Título (opcional)"
            value={title}
            maxLength={300}
            onChange={(e) => {
              setTitle(e.target.value)
              change({ title: e.target.value })
            }}
            onBlur={flush}
          />
          <textarea
            ref={area}
            className="pm-body-input"
            aria-label="Poema"
            placeholder="Comece por uma palavra…"
            value={body}
            maxLength={200000}
            spellCheck
            onChange={(e) => {
              setBody(e.target.value)
              change({ body: e.target.value })
              grow(e.target)
            }}
            onKeyDown={(e) => {
              // Tab escreve um recuo no verso (sem pular para o próximo campo)
              if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault()
                const el = e.currentTarget
                const s = el.selectionStart
                const next = `${body.slice(0, s)}    ${body.slice(el.selectionEnd)}`
                setBody(next)
                change({ body: next })
                requestAnimationFrame(() => el.setSelectionRange(s + 4, s + 4))
              }
            }}
            onBlur={flush}
          />
        </section>
        {!focusMode && onAside}
      </div>
    </div>
  )
}

function grow(el: HTMLTextAreaElement) {
  el.style.height = 'auto'
  el.style.height = `${Math.max(el.scrollHeight, 360)}px`
}

/** O indicador da folha: Salvando… / Salvo / Sem conexão (salvo neste aparelho) / Não salvo. */
function SaveState() {
  const { queue, failed, offline, typing } = useWriteQueue()
  const mine = queue.some((o) => o.collection === 'poems')
  if (failed.some((o) => o.collection === 'poems'))
    return (
      <span className="pm-save is-error" role="status">
        Não salvo: veja o aviso no topo
      </span>
    )
  if (offline && mine)
    return (
      <span className="pm-save is-offline" role="status">
        <CloudOff aria-hidden /> Sem conexão: guardado neste aparelho
      </span>
    )
  if (typing || mine)
    return (
      <span className="pm-save" role="status">
        <Loader2 className="animate-spin" aria-hidden /> Salvando…
      </span>
    )
  return (
    <span className="pm-save is-ok" role="status">
      <Check aria-hidden /> Salvo
    </span>
  )
}
