import { useEffect, useRef, useState } from 'react'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { blockById } from './registry'
import { fromLegacy, pickArrangement, refitExtras, sizeFor, useDashPrefs, type Arrangement, type BlockPlace, type DashPrefs } from './prefs'
import { useDashboardLayout } from './useDashboardLayout'

export const PHONE_QUERY = '(max-width: 47.99rem)'

/**
 * A página principal de agora: a arrumação que vale (pelo horário ou a escolhida), os blocos dela
 * (no celular, os do celular quando ela liga "Arrumação própria no celular") e o Desfazer.
 */
export function useDashboard(now: Date) {
  const { value: prefs, save } = useDashPrefs()
  const legacy = useDashboardLayout()
  const phone = useMediaQuery(PHONE_QUERY)
  const arrangements: Arrangement[] = prefs.arrangements.length ? prefs.arrangements : [fromLegacy(legacy.widgets)]
  // uma vez só: os blocos a mais com a altura padrão antiga ficam do tamanho do que mostram (13/12)
  const needsFit = !prefs.xfit && prefs.arrangements.length > 0
  useEffect(() => {
    if (needsFit) save({ arrangements: refitExtras(prefs.arrangements), xfit: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsFit])
  const current = pickArrangement(arrangements, prefs.active, prefs.auto, now)
  const phoneMode = phone && prefs.phoneOwn
  const blocks = (phoneMode ? (current.phone ?? current.blocks) : current.blocks).filter((b) => blockById(b.id))

  // Desfazer: guarda como estava antes de cada mudança (até 30 passos, só nesta visita)
  const history = useRef<Partial<DashPrefs>[]>([])
  const [canUndo, setCanUndo] = useState(false)
  const change = (patch: Partial<DashPrefs>) => {
    const before = Object.fromEntries(Object.keys(patch).map((k) => [k, k === 'arrangements' ? arrangements : prefs[k]])) as Partial<DashPrefs>
    history.current = [...history.current.slice(-29), before]
    setCanUndo(true)
    save(patch)
  }
  const undo = () => {
    const prev = history.current.pop()
    setCanUndo(history.current.length > 0)
    if (prev) save(prev)
  }
  const setBlocks = (next: BlockPlace[]) => change({ arrangements: arrangements.map((a) => (a.id === current.id ? (phoneMode ? { ...a, phone: next } : { ...a, blocks: next }) : a)) })
  const toggleBlock = (id: string, on: boolean) => {
    if (on && !blocks.some((b) => b.id === id)) {
      const [w, h] = sizeFor(id)
      setBlocks([...blocks, { id, w, h }])
    } else if (!on) setBlocks(blocks.filter((b) => b.id !== id))
  }
  const patchBlock = (id: string, patch: Partial<BlockPlace>) => setBlocks(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)))
  return { prefs, change, undo, canUndo, arrangements, current, blocks, setBlocks, toggleBlock, patchBlock, phone, phoneMode }
}
export type DashState = ReturnType<typeof useDashboard>
