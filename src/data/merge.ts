type Obj = Record<string, unknown>
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
/** Iguais por dentro, mesmo com as chaves em outra ordem (o banco devolve o jsonb reordenado). */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]))
  if (!isObj(a) || !isObj(b)) return false
  const ka = Object.keys(a).filter((k) => a[k] !== undefined), kb = Object.keys(b).filter((k) => b[k] !== undefined)
  return ka.length === kb.length && ka.every((k) => k in b && same(a[k], b[k]))
}
/** A “etiqueta” de cada linha de uma lista: o id, ou o próprio valor quando é texto ou número. Sem etiqueta única, a lista é uma coisa só. */
function keysOf(list: unknown[]): string[] | null {
  const ks = list.map((x) => (isObj(x) && typeof x.id === 'string' ? `i:${x.id}` : typeof x === 'string' || typeof x === 'number' ? `v:${typeof x}:${x}` : null))
  return ks.every((k) => k !== null) && new Set(ks).size === ks.length ? (ks as string[]) : null
}
/**
 * Junta duas mudanças feitas ao mesmo tempo em aparelhos diferentes (31/12): `base` é o que este aparelho via antes, `mine` é
 * o que ela mudou aqui e `now` é o que já está guardado. Só o que ela mudou aqui entra por cima; o resto fica como está lá.
 */
export function merge3(base: unknown, mine: unknown, now: unknown): unknown {
  if (same(mine, base)) return now
  if (same(now, base)) return mine
  if (isObj(mine) && isObj(now) && (isObj(base) || base == null)) {
    const b = (base ?? {}) as Obj, out: Obj = { ...now }
    for (const k of new Set([...Object.keys(b), ...Object.keys(mine)])) {
      if (!(k in mine)) {
        if (same(now[k], b[k])) delete out[k]
      } else out[k] = k in now ? merge3(b[k], mine[k], now[k]) : same(mine[k], b[k]) ? undefined : mine[k]
      if (out[k] === undefined) delete out[k]
    }
    return out
  }
  if (Array.isArray(mine) && Array.isArray(now) && (Array.isArray(base) || base == null)) {
    const b = (base ?? []) as unknown[], kb = keysOf(b), km = keysOf(mine), kn = keysOf(now)
    if (!kb || !km || !kn) return mine
    const at = (list: unknown[], ks: string[], k: string) => list[ks.indexOf(k)]
    const out: unknown[] = []
    km.forEach((k, i) => {
      if (kn.includes(k)) out.push(merge3(at(b, kb, k), mine[i], at(now, kn, k)))
      else if (!kb.includes(k) || !same(at(b, kb, k), mine[i])) out.push(mine[i]) // nova, ou tirada lá mas mudada aqui
    })
    now.forEach((x, i) => {
      if (!km.includes(kn[i]!) && !kb.includes(kn[i]!)) out.push(x) // criada no outro aparelho
    })
    return out
  }
  return mine
}
/** Só listas e blocos precisam da junção; texto, número e data valem os últimos. */
export const isMergeable = (x: unknown) => typeof x === 'object' && x !== null
