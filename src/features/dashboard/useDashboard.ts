import { useRef, useState } from 'react'
import { toast } from '@/design-system/components/Toaster'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { homeBlock } from './registry'
import { homeArrangements, pickArrangement, sizeFor, useDashPrefs, type Arrangement, type BlockPlace, type DashPrefs } from './prefs'

export const PHONE_QUERY = '(max-width: 47.99rem)'

/**
 * A página principal de agora: a arrumação que vale (pelo horário ou a escolhida), os blocos dela
 * (no celular, os do celular quando ela liga "Arrumação própria no celular") e o Desfazer.
 */
export function useDashboard(now: Date) {
  const { value: prefs, save, ready } = useDashPrefs()
  const phone = useMediaQuery(PHONE_QUERY)
  const arrangements: Arrangement[] = homeArrangements(prefs)
  const current = prefs.home27 ? pickArrangement(arrangements, prefs.active, prefs.auto, now) : arrangements[0]!
  const phoneMode = phone && prefs.phoneOwn
  // enquanto a arrumação dela não chega, não mostra os blocos de fábrica nem deixa gravar: um toque nessa hora apagaria a dela (31/12)
  const blocks = !ready ? [] : (phoneMode ? (current.phone ?? current.blocks) : current.blocks).filter((b) => homeBlock(b.id))

  // Desfazer: guarda como estava antes de cada mudança (até 30 passos, só nesta visita)
  const history = useRef<Partial<DashPrefs>[]>([])
  const [canUndo, setCanUndo] = useState(false)
  const change = (patch: Partial<DashPrefs>) => {
    if (!ready) return toast({ message: 'Os seus blocos ainda estão chegando. Tente de novo em um instante.' })
    const before = Object.fromEntries(Object.keys(patch).map((k) => [k, k === 'arrangements' ? arrangements : prefs[k]])) as Partial<DashPrefs>
    history.current = [...history.current.slice(-29), before]
    setCanUndo(true)
    // a primeira mudança já grava os blocos novos como dela
    save(prefs.home27 && prefs.home28 && prefs.mem28 && prefs.pesq29 ? patch : prefs.home27 ? { arrangements, ...patch, home28: true, mem28: true, pesq29: true } : { arrangements, active: 'principal', auto: false, phoneOwn: false, ...patch, home27: true, home28: true, mem28: true, pesq29: true })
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
  return { ready, prefs, change, undo, canUndo, arrangements, current, blocks, setBlocks, toggleBlock, patchBlock, phone, phoneMode }
}
export type DashState = ReturnType<typeof useDashboard>
