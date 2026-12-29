/** Os botões do canto da tela, de cima para baixo (29/12): ela escolhe a ordem. */
export const DOCK_IDS = ['vela', 'musica', 'escrever', 'gasto', 'captura'] as const
export type DockId = (typeof DOCK_IDS)[number]
export const DOCK_LABEL: Record<DockId, string> = { vela: 'Vela', musica: 'Música e sons', escrever: 'Escreva do seu jeito', gasto: 'Gasto rápido', captura: 'Captura rápida' }

/** A ordem guardada, sem repetidos nem desconhecidos; o que faltar entra no fim. */
export const dockOrder = (saved: unknown): DockId[] => {
  const ok = (Array.isArray(saved) ? saved : []).filter((x): x is DockId => (DOCK_IDS as readonly unknown[]).includes(x))
  return [...new Set([...ok, ...DOCK_IDS])]
}

const BTN = 3.25
const CANDLE = 4.225
/**
 * Onde cada botão fica, em rem a partir do pé da coluna. Com a vela numa ponta ela fica solta, fora da cápsula;
 * no meio, entra na cápsula como um botão.
 */
export function dockSpots(order: DockId[], candle: boolean) {
  const list = candle ? order : order.filter((x) => x !== 'vela')
  const at = list.indexOf('vela')
  const loose = at === 0 || at === list.length - 1
  const inPill = list.filter((x) => x !== 'vela' || !loose)
  const base = at === list.length - 1 && at >= 0 ? CANDLE : 0
  const spots = {} as Record<DockId, number>
  inPill.forEach((id, i) => (spots[id] = base + (inPill.length - 1 - i) * BTN))
  if (at === 0) spots.vela = inPill.length * BTN + 0.35
  if (base) spots.vela = 0
  return { spots, base, height: inPill.length * BTN, top: inPill[0]!, bottom: inPill.at(-1)!, loose, total: base + inPill.length * BTN + (at === 0 ? CANDLE : 0) }
}
