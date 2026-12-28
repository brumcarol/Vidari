/** O que vai junto de um momento de conexão: como ela chegou, como saiu, o que usou e a intenção. */
export type MomentMore = { antes: string; depois: string; usei: string[]; intencao: string }
export const MOODS = ['Agitada', 'Ansiosa', 'Cansada', 'Triste', 'Neutra', 'Calma', 'Leve', 'Em paz', 'Grata', 'Forte']
export const USED = ['Vela', 'Incenso', 'Ervas', 'Cristais', 'Cartas', 'Água', 'Música', 'Oração']
export const NO_MORE: MomentMore = { antes: '', depois: '', usei: [], intencao: '' }
const LINES: [keyof MomentMore, string][] = [['antes', 'Cheguei'], ['depois', 'Saí'], ['usei', 'Usei'], ['intencao', 'Intenção']]

/** Em `spiritual_connections` isto fica escrito nas observações, uma linha para cada, legível também fora do app. */
export function packMoment(m: MomentMore, notes: string): string | null {
  const lines = LINES.flatMap(([k, l]) => {
    const v = k === 'usei' ? m.usei.join(', ') : (m[k] as string).trim().replace(/\n+/g, ' ')
    return v ? [`${l}: ${v}`] : []
  })
  return [...lines, notes.trim()].filter(Boolean).join('\n') || null
}
export function unpackMoment(t: string | null | undefined): MomentMore & { notes: string } {
  const out = { ...NO_MORE, usei: [] as string[], notes: '' }
  const rest: string[] = []
  for (const line of (t ?? '').split('\n')) {
    const hit = LINES.find(([, l]) => line.startsWith(`${l}: `))
    if (!hit) rest.push(line)
    else {
      const v = line.slice(hit[1].length + 2)
      if (hit[0] === 'usei') out.usei = v.split(',').map((x) => x.trim()).filter(Boolean)
      else out[hit[0]] = v
    }
  }
  out.notes = rest.join('\n').trim()
  return out
}
export const moreOfRecord = (d: Record<string, unknown>): MomentMore => ({ antes: typeof d.antes === 'string' ? d.antes : '', depois: typeof d.depois === 'string' ? d.depois : '', usei: Array.isArray(d.usei) ? d.usei.filter((x): x is string => typeof x === 'string') : [], intencao: typeof d.intencao === 'string' ? d.intencao : '' })
/** O que mais se repete, do maior para o menor. */
export function tally(xs: string[]): [string, number][] {
  const m = new Map<string, number>()
  for (const x of xs) if (x.trim()) m.set(x.trim(), (m.get(x.trim()) ?? 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
}
