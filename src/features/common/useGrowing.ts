import { useCallback, type FormEvent } from 'react'

const NATIVE = typeof CSS !== 'undefined' && !!CSS.supports?.('field-sizing', 'content')
const grow = (el: HTMLTextAreaElement) => {
  el.style.height = 'auto'
  if (el.scrollHeight) el.style.height = `${el.scrollHeight}px`
}

/**
 * Os campos de escrever crescem junto com o texto (28/12). Quem já sabe fazer isso sozinho usa o CSS (`field-sizing`);
 * nos navegadores mais antigos, a altura é medida aqui, ao abrir e a cada letra.
 */
export function useGrowing() {
  const ref = useCallback((el: HTMLElement | null) => {
    if (NATIVE || !el) return
    const all = () => el.querySelectorAll('textarea').forEach(grow)
    all()
    const seen = new MutationObserver(all)
    seen.observe(el, { childList: true, subtree: true })
    return () => seen.disconnect()
  }, [])
  const onInput = (e: FormEvent) => {
    if (!NATIVE && e.target instanceof HTMLTextAreaElement) grow(e.target)
  }
  return { ref, onInput }
}
