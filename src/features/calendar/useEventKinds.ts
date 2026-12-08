import { mergeKinds, newKindKey, setEventKinds, type EventKindDef } from '@/domain/eventKinds'
import { usePreference } from '../prefs/usePreference'

type Prefs = { saved: EventKindDef[]; removed: string[] }

/** Os tipos de compromisso dela (nome e cor): mudar, criar e excluir. Também deixa a lista pronta para o Calendário todo. */
export function useEventKinds() {
  const { value, save } = usePreference<Prefs>('tipos-compromisso', { saved: [], removed: [] })
  const saved = Array.isArray(value.saved) ? value.saved : []
  const removed = Array.isArray(value.removed) ? value.removed : []
  const kinds = mergeKinds(saved, removed)
  setEventKinds(kinds)
  const put = (k: EventKindDef) => save({ saved: [...saved.filter((x) => x.key !== k.key), k] })
  return {
    kinds,
    change: (key: string, patch: Partial<Omit<EventKindDef, 'key'>>) => {
      const cur = kinds.find((k) => k.key === key)
      if (cur) put({ ...cur, ...patch })
    },
    add: (label: string, color: string) => {
      const key = newKindKey(label, [...kinds.map((k) => k.key), ...removed])
      put({ key, label: label.trim(), color })
      return key
    },
    remove: (key: string) => save({ saved: saved.filter((x) => x.key !== key), removed: [...removed.filter((x) => x !== key), key] }),
  }
}
