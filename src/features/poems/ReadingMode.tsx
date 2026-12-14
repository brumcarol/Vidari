import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight, Eye, EyeOff, Minus, Plus, Square, Volume2, X } from 'lucide-react'
import type { Poem, PoemStyle } from '@/domain/entities'
import { poemName } from '@/domain/poems'
import { useUpdate } from '@/data/hooks'
import { cn } from '@/lib/cn'
import { CoverArt, fullStyle, PAPERS, paperById, POEM_FONTS, PoemText, sheetVars, useFont } from './look'
import { usePoemPrefs } from './data'

/** Ler em voz alta com a voz do próprio aparelho (português do Brasil). Nada sai do aparelho. */
export function useSpeech() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
  const [speaking, setSpeaking] = useState(false)
  useEffect(() => () => void (supported && window.speechSynthesis.cancel()), [supported])
  const stop = () => {
    if (supported) window.speechSynthesis.cancel()
    setSpeaking(false)
  }
  const speak = (text: string) => {
    if (!supported || !text.trim()) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'pt-BR'
    u.rate = 0.9
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('pt-br')) ?? window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('pt'))
    if (voice) u.voice = voice
    u.onend = () => setSpeaking(false)
    u.onerror = () => setSpeaking(false)
    setSpeaking(true)
    window.speechSynthesis.speak(u)
  }
  return { supported, speaking, speak, stop }
}

/** O texto que a voz lê: o título e o poema, com uma pausa entre as estrofes. */
export const speechText = (p: Poem) => [p.title ?? '', p.body.replace(/\n\s*\n/g, '.\n\n')].filter(Boolean).join('.\n\n')

/**
 * Modo leitura: tela inteira, só o poema. Os controles somem com “Esconder” (tocar na tela traz de volta).
 * Fonte, tamanho e fundo daqui ficam guardados para as próximas leituras (não mudam o poema).
 */
export function ReadingMode({ poem, list, onNavigate, onClose }: { poem: Poem; list: Poem[]; onNavigate: (id: string) => void; onClose: () => void }) {
  const prefs = usePoemPrefs()
  const update = useUpdate('poems')
  const [hidden, setHidden] = useState(false)
  const [showCover, setShowCover] = useState(!!poem.cover)
  const speech = useSpeech()
  const reader = prefs.value.reader
  const style = fullStyle(reader, poem.style)
  useFont(style.font, ...POEM_FONTS.map((f) => f.id))
  const paper = paperById(style.paper)
  const i = list.findIndex((p) => p.id === poem.id)
  const prev = i > 0 ? list[i - 1] : undefined
  const next = i >= 0 && i < list.length - 1 ? list[i + 1] : undefined
  const box = useRef<HTMLDivElement>(null)

  const setReader = (p: PoemStyle) => prefs.save({ reader: { ...reader, ...p } })
  const go = (p: Poem | undefined) => {
    if (!p) return
    speech.stop()
    setShowCover(!!p.cover)
    onNavigate(p.id)
    box.current?.scrollTo({ top: 0 })
  }
  const toggleLine = (line: string) => update.mutate({ id: poem.id, patch: { favLines: poem.favLines.includes(line) ? poem.favLines.filter((l) => l !== line) : [...poem.favLines, line].slice(0, 300) } })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)) go(next)
      else if (e.key === 'ArrowLeft' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)) go(prev)
    }
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  })

  return (
    <div
      ref={box}
      className={cn('pm-reader', paper.dark && 'is-dark', paper.lines && 'is-lined', hidden && 'is-bare')}
      style={sheetVars(style) as CSSProperties}
      role="dialog"
      aria-modal="true"
      aria-label={`Lendo: ${poemName(poem)}`}
      onClick={(e) => hidden && e.target === e.currentTarget && setHidden(false)}
    >
      {!hidden && (
        <div className="pm-reader-bar" role="toolbar" aria-label="Controles da leitura">
          <button type="button" className="pm-rbtn" onClick={onClose} aria-label="Fechar o modo leitura">
            <X aria-hidden /> <span>Fechar</span>
          </button>
          <span className="pm-reader-sep" />
          <select className="pm-rselect" aria-label="Fonte da leitura" value={style.font} onChange={(e) => setReader({ font: e.target.value })}>
            {POEM_FONTS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
          <button type="button" className="pm-rbtn" aria-label="Diminuir a letra" onClick={() => setReader({ size: Math.max(14, style.size - 1) })}>
            <Minus aria-hidden />
          </button>
          <span className="pm-rsize" aria-live="polite">
            {style.size}
          </span>
          <button type="button" className="pm-rbtn" aria-label="Aumentar a letra" onClick={() => setReader({ size: Math.min(40, style.size + 1) })}>
            <Plus aria-hidden />
          </button>
          <select className="pm-rselect" aria-label="Fundo da leitura" value={style.paper} onChange={(e) => setReader({ paper: e.target.value })}>
            {PAPERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          {Object.keys(reader).length > 0 && (
            <button type="button" className="pm-rbtn" onClick={() => prefs.save({ reader: {} })}>
              <span>Como no poema</span>
            </button>
          )}
          <span className="pm-reader-sep" />
          {poem.cover && (
            <button type="button" className="pm-rbtn" aria-pressed={showCover} onClick={() => setShowCover(!showCover)}>
              <span>Capa</span>
            </button>
          )}
          {speech.supported && (
            <button type="button" className="pm-rbtn" aria-pressed={speech.speaking} onClick={() => (speech.speaking ? speech.stop() : speech.speak(speechText(poem)))}>
              {speech.speaking ? <Square aria-hidden /> : <Volume2 aria-hidden />} <span>{speech.speaking ? 'Parar' : 'Ouvir'}</span>
            </button>
          )}
          <button type="button" className="pm-rbtn" onClick={() => setHidden(true)}>
            <EyeOff aria-hidden /> <span>Esconder</span>
          </button>
        </div>
      )}
      {hidden && (
        <button type="button" className="pm-reader-show" onClick={() => setHidden(false)} aria-label="Mostrar os controles">
          <Eye aria-hidden />
        </button>
      )}
      <article className="pm-reader-page">
        {showCover && poem.cover && <CoverArt cover={poem.cover} fallbackTitle={poem.title ?? ''} size="lg" className="pm-reader-cover" />}
        {poem.title && <h1 className="pm-reader-title">{poem.title}</h1>}
        <PoemText body={poem.body} favLines={poem.favLines} onLine={toggleLine} className="pm-reader-text" />
        {!hidden && <p className="pm-reader-hint">Toque num verso para marcar como favorito.</p>}
      </article>
      {!hidden && list.length > 1 && (
        <nav className="pm-reader-nav" aria-label="Outros poemas">
          <button type="button" className="pm-rbtn" disabled={!prev} onClick={() => go(prev)}>
            <ChevronLeft aria-hidden /> <span>{prev ? poemName(prev) : 'Anterior'}</span>
          </button>
          <span className="pm-reader-count">
            {i + 1} de {list.length}
          </span>
          <button type="button" className="pm-rbtn" disabled={!next} onClick={() => go(next)}>
            <span>{next ? poemName(next) : 'Próximo'}</span> <ChevronRight aria-hidden />
          </button>
        </nav>
      )}
    </div>
  )
}
