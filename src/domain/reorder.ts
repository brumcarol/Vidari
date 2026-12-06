/**
 * Mudar a ordem de uma lista (arrastar pelo ⋮⋮): a lista mostrada já vem na ordem atual.
 * Devolve só as posições que mudam. A ordem fica no campo `position` de cada coisa, então vale
 * na página dela e no bloco da página principal ao mesmo tempo.
 */
export function moveItem<T extends { id: string; position: number }>(list: T[], id: string, toIndex: number): { id: string; position: number }[] {
  const from = list.findIndex((x) => x.id === id)
  if (from < 0) return []
  const to = Math.max(0, Math.min(list.length - 1, toIndex))
  if (from === to) return []
  const next = [...list]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved!)
  // tenta mexer só no item movido (posição entre os vizinhos); se não houver espaço, renumera a lista mostrada
  const before = next[to - 1]?.position
  const after = next[to + 1]?.position
  const mid = before == null ? (after ?? 0) - 1 : after == null ? before + 1 : (before + after) / 2
  const fits = (before == null || mid > before) && (after == null || mid < after) && Number.isFinite(mid)
  if (fits) return [{ id, position: mid }]
  return next.map((x, i) => ({ id: x.id, position: i })).filter((p, i) => next[i]!.position !== p.position)
}
