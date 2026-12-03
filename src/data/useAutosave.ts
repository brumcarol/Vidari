import { useEffect, useRef, useState } from 'react'
import { useWriteQueue } from './write-queue'

/**
 * Salvamento automático para campos de texto: guarda o que é digitado
 * localmente e envia ~800ms depois que a pessoa para de digitar
 * (e imediatamente ao sair do campo). Enquanto espera, o indicador mostra "Salvando…".
 *
 * Uso: const [value, setValue, flushNow] = useAutosave(item.title, (v) => update({ title: v }))
 */
export function useAutosave<T>(serverValue: T, save: (value: T) => void, delay = 800): [T, (v: T) => void, () => void] {
  const [value, setValue] = useState(serverValue)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<{ v: T } | null>(null)
  const saveRef = useRef(save)
  saveRef.current = save

  // acompanha mudanças vindas de outro aparelho quando não há edição local pendente
  useEffect(() => {
    if (!pending.current) setValue(serverValue)
  }, [serverValue])

  const flushNow = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    if (pending.current) {
      const { v } = pending.current
      pending.current = null
      useWriteQueue.setState((s) => ({ typing: Math.max(0, s.typing - 1) }))
      saveRef.current(v)
    }
  }

  const set = (v: T) => {
    setValue(v)
    if (!pending.current) useWriteQueue.setState((s) => ({ typing: s.typing + 1 }))
    pending.current = { v }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(flushNow, delay)
  }

  // ao desmontar (trocar de página), salva o que estiver pendente
  useEffect(() => () => flushNow(), [])

  return [value, set, flushNow]
}
