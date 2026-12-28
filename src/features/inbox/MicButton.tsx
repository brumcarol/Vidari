import { useEffect, useRef, useState } from 'react'
import { Mic, Square } from 'lucide-react'

/** O reconhecimento de voz do próprio navegador (Chrome, Edge e Safari têm; onde falta, o botão nem aparece). */
interface Recognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
const maker = () => {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}
const WHY: Record<string, string> = { 'not-allowed': 'O microfone está bloqueado para o Vidari. Libere nas permissões do navegador.', 'service-not-allowed': 'O navegador não deixou usar a voz aqui. Use o microfone do teclado.', 'no-speech': 'Não ouvi nada. Toque e fale de novo.', network: 'Sem internet para entender a voz agora.', 'audio-capture': 'Não achei o microfone deste aparelho.' }

/** Falar em vez de digitar (28/12): a fala vira texto no campo, e ela confere antes de guardar. O áudio não é guardado. */
export function MicButton({ onText }: { onText: (t: string) => void }) {
  const Make = maker()
  const rec = useRef<Recognition | null>(null)
  const [on, setOn] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => () => rec.current?.abort(), [])
  if (!Make) return null
  const toggle = () => {
    if (on) return rec.current?.stop()
    const r = new Make()
    r.lang = 'pt-BR'
    r.interimResults = true
    r.continuous = false
    r.onresult = (e) => onText(Array.from(e.results, (x) => x[0]!.transcript).join(' ').replace(/\s+/g, ' ').trim())
    r.onerror = (e) => e.error !== 'aborted' && setError(WHY[e.error] ?? 'Não deu para ouvir agora. Tente de novo.')
    r.onend = () => setOn(false)
    rec.current = r
    setError(null)
    try {
      r.start()
      setOn(true)
    } catch {
      setError('Não deu para ouvir agora. Tente de novo.')
    }
  }
  return (
    <>
      <button type="button" className="dk-mic" aria-pressed={on} aria-label={on ? 'Parar de ouvir' : 'Falar em vez de digitar'} onClick={toggle}>
        {on ? <Square aria-hidden /> : <Mic aria-hidden />}
      </button>
      <p className="m-0 text-center text-xs text-muted" role={error ? 'alert' : undefined}>
        {error ?? (on ? 'Estou ouvindo…' : 'A voz vira texto pelo navegador, que pode mandar o áudio para a empresa dele. O Vidari guarda só o texto.')}
      </p>
    </>
  )
}
