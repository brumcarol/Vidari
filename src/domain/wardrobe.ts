/**
 * Guarda-roupa: as contas, sem tela. Tudo vem dos dados reais dela:
 * listas (sugeridas do app + as dela), usos (do histórico), sugestões de combinação (critérios fixos e visíveis) e estatísticas.
 */
import type { WardrobeItem, WardrobeLook, WardrobeOption, WardrobeOptionKind, WardrobePlan, WardrobeWear } from './entities'
import { colorDistance } from './aboutMe'
import { hexToHsl } from './visual'

// ---------- Listas sugeridas ----------

/** Papel da categoria numa combinação. */
export const ROLES = ['cima', 'baixo', 'inteira', 'camada', 'sapato', 'bolsa', 'acessorio', 'outro'] as const
export type Role = (typeof ROLES)[number]
export const ROLE_LABELS: Record<Role, string> = { cima: 'Parte de cima', baixo: 'Parte de baixo', inteira: 'Peça inteira (vestido, macacão)', camada: 'Por cima (casaco, blazer)', sapato: 'Sapatos', bolsa: 'Bolsas', acessorio: 'Acessórios', outro: 'Outros (não entra nas combinações)' }

type B = { key: string; name: string; color?: string; parent?: string; data?: Record<string, unknown> }
const sub = (parent: string, names: string[]): B[] => names.map((n) => ({ key: `${parent}/${slug(n)}`, name: n, parent }))
export const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)

export const BUILTINS: Record<WardrobeOptionKind, B[]> = {
  categoria: [
    { key: 'blusas', name: 'Blusas e camisetas', data: { role: 'cima' } },
    ...sub('blusas', ['Camiseta', 'Regata', 'Blusa', 'Cropped', 'Body', 'Suéter e tricô']),
    { key: 'camisas', name: 'Camisas', data: { role: 'cima' } },
    ...sub('camisas', ['Social', 'Casual', 'Jeans']),
    { key: 'calcas', name: 'Calças', data: { role: 'baixo' } },
    ...sub('calcas', ['Jeans', 'Alfaiataria', 'Legging', 'Pantalona', 'Jogger']),
    { key: 'shorts', name: 'Shorts e bermudas', data: { role: 'baixo' } },
    { key: 'saias', name: 'Saias', data: { role: 'baixo' } },
    ...sub('saias', ['Curta', 'Midi', 'Longa']),
    { key: 'vestidos', name: 'Vestidos', data: { role: 'inteira' } },
    ...sub('vestidos', ['Curto', 'Midi', 'Longo']),
    { key: 'macacoes', name: 'Macacões e conjuntos', data: { role: 'inteira' } },
    { key: 'casacos', name: 'Casacos e jaquetas', data: { role: 'camada' } },
    ...sub('casacos', ['Blazer', 'Jaqueta', 'Cardigã', 'Sobretudo', 'Moletom']),
    { key: 'academia', name: 'Roupas de academia', data: { role: 'outro' } },
    { key: 'dormir', name: 'Roupas de dormir', data: { role: 'outro' } },
    { key: 'intimas', name: 'Roupas íntimas', data: { role: 'outro' } },
    { key: 'sapatos', name: 'Sapatos', data: { role: 'sapato' } },
    ...sub('sapatos', ['Tênis', 'Sandália', 'Bota', 'Sapatilha', 'Salto', 'Chinelo']),
    { key: 'bolsas', name: 'Bolsas', data: { role: 'bolsa' } },
    ...sub('bolsas', ['Tiracolo', 'De mão', 'Mochila', 'Clutch']),
    { key: 'acessorios', name: 'Acessórios', data: { role: 'acessorio' } },
    ...sub('acessorios', ['Colar', 'Brinco', 'Pulseira', 'Anel', 'Relógio', 'Cinto', 'Óculos', 'Lenço', 'Chapéu']),
  ],
  estado: [
    { key: 'em-uso', name: 'Em uso', color: '#5b3f94', data: { default: true, available: true } },
    { key: 'lavanderia', name: 'Na lavanderia', color: '#2a9d8f', data: { available: false } },
    { key: 'guardada', name: 'Guardada', color: '#c9a227', data: { available: true } },
    // 16/12: aparece também na Wishlist (Guarda-roupa); “Comprei” passa para o estado padrão
    { key: 'quero-comprar', name: 'Quero comprar', color: '#8a6248', data: { available: false } },
  ],
  cor: [
    { key: 'preto', name: 'Preto', color: '#111111' },
    { key: 'branco', name: 'Branco', color: '#ffffff' },
    { key: 'off-white', name: 'Off-white', color: '#f1e6d2' },
    { key: 'bege', name: 'Bege', color: '#d9c2a5' },
    { key: 'caramelo', name: 'Caramelo', color: '#b07a45' },
    { key: 'marrom', name: 'Marrom', color: '#6b4a33' },
    { key: 'cinza', name: 'Cinza', color: '#9ea3ad' },
    { key: 'marinho', name: 'Azul-marinho', color: '#1f2a44' },
    { key: 'jeans', name: 'Jeans', color: '#5b7a99' },
    { key: 'azul', name: 'Azul', color: '#3a6fb5' },
    { key: 'azul-claro', name: 'Azul-claro', color: '#9fc3e6' },
    { key: 'verde', name: 'Verde', color: '#4f7a4f' },
    { key: 'oliva', name: 'Verde-oliva', color: '#6b7a2a' },
    { key: 'amarelo', name: 'Amarelo', color: '#e8c547' },
    { key: 'mostarda', name: 'Mostarda', color: '#c9a227' },
    { key: 'laranja', name: 'Laranja', color: '#e07a3a' },
    { key: 'vermelho', name: 'Vermelho', color: '#c0392b' },
    { key: 'vinho', name: 'Vinho', color: '#6d1f2a' },
    { key: 'rosa', name: 'Rosa', color: '#e8a0b4' },
    { key: 'lilas', name: 'Lilás', color: '#b9a5df' },
    { key: 'roxo', name: 'Roxo', color: '#6a4c93' },
    { key: 'dourado', name: 'Dourado', color: '#d4af37' },
    { key: 'prateado', name: 'Prateado', color: '#c0c4cc' },
  ],
  estampa: ['Lisa', 'Listrada', 'Xadrez', 'Floral', 'Poá', 'Animal print', 'Geométrica', 'Outra estampa'].map((n) => ({ key: slug(n), name: n })),
  estilo: ['Casual', 'Clássico', 'Elegante', 'Romântico', 'Esportivo', 'Moderno', 'Boho', 'Minimalista', 'Criativo'].map((n) => ({ key: slug(n), name: n })),
  ocasiao: ['Trabalho', 'Passeio', 'Academia', 'Jantar', 'Festa', 'Evento', 'Encontro', 'Casual'].map((n) => ({ key: slug(n), name: n })),
  clima: ['Calor', 'Ameno', 'Frio', 'Chuva'].map((n) => ({ key: slug(n), name: n })),
  etiqueta: [],
  material: ['Algodão', 'Jeans', 'Linho', 'Seda', 'Lã', 'Tricô', 'Couro', 'Malha', 'Viscose', 'Sintético'].map((n) => ({ key: slug(n), name: n })),
  estacao: ['Primavera', 'Verão', 'Outono', 'Inverno'].map((n) => ({ key: slug(n), name: n })),
  local: ['Guarda-roupa', 'Gavetas', 'Cabideiro', 'Sapateira', 'Prateleiras', 'Caixas'].map((n) => ({ key: slug(n), name: n })),
  campo: [],
}

/** Uma opção já misturada (sugerida + mudanças dela, ou criada por ela). */
export type Opt = { key: string; kind: WardrobeOptionKind; name: string; color: string | null; parent: string | null; position: number; data: Record<string, unknown>; builtin: boolean; row: WardrobeOption | null }

/** Mistura as sugeridas com as linhas dela; escondidas saem. Ordem: `position`. */
export function mergeOptions(rows: WardrobeOption[], kind: WardrobeOptionKind): Opt[] {
  const mine = rows.filter((r) => r.kind === kind && !r.deletedAt)
  const over = new Map<string, WardrobeOption>()
  for (const r of [...mine].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))) if (r.builtinKey) over.set(r.builtinKey, r)
  const out: Opt[] = []
  BUILTINS[kind].forEach((b, i) => {
    const r = over.get(b.key)
    if (r?.hidden) return
    out.push({ key: b.key, kind, name: r?.name ?? b.name, color: (r?.color ?? b.color) ?? null, parent: b.parent ?? null, position: r ? r.position : i, data: { ...(b.data ?? {}), ...(r?.data ?? {}) }, builtin: true, row: r ?? null })
  })
  for (const r of mine) if (!r.builtinKey && !r.hidden) out.push({ key: r.id, kind, name: r.name, color: r.color ?? null, parent: r.parent ?? null, position: r.position, data: r.data ?? {}, builtin: false, row: r })
  return out.sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'pt-BR'))
}

export type Options = Record<WardrobeOptionKind, Opt[]> & { byKey: Map<string, Opt> }
export function allOptions(rows: WardrobeOption[]): Options {
  const o = {} as Options
  const byKey = new Map<string, Opt>()
  for (const k of Object.keys(BUILTINS) as WardrobeOptionKind[]) {
    o[k] = mergeOptions(rows, k)
    for (const x of o[k]) byKey.set(`${k}:${x.key}`, x)
  }
  o.byKey = byKey
  return o
}
export const optName = (o: Options, kind: WardrobeOptionKind, key: string | null | undefined) => (key ? (o.byKey.get(`${kind}:${key}`)?.name ?? null) : null)
export const optColor = (o: Options, key: string) => o.byKey.get(`cor:${key}`)?.color ?? null

/** O estado padrão (o marcado como padrão; senão o primeiro). */
export const defaultStatus = (o: Options) => o.estado.find((s) => s.data.default === true)?.key ?? o.estado[0]?.key ?? null
/** Peça disponível = não arquivada e com estado que entra nas sugestões (lavanderia, manutenção… ficam fora). */
export function isAvailable(item: WardrobeItem, o: Options) {
  if (item.archived) return false
  const st = item.status ? o.byKey.get(`estado:${item.status}`) : null
  return st ? st.data.available !== false : true
}
export const roleOf = (item: Pick<WardrobeItem, 'category'>, o: Options): Role => {
  const r = item.category ? o.byKey.get(`categoria:${item.category}`)?.data.role : null
  return typeof r === 'string' && (ROLES as readonly string[]).includes(r) ? (r as Role) : 'outro'
}
export const itemTitle = (item: Pick<WardrobeItem, 'name' | 'category' | 'subcategory'>, o: Options) => item.name.trim() || optName(o, 'categoria', item.subcategory) || optName(o, 'categoria', item.category) || 'Peça sem nome'

// ---------- Usos ----------

export type Usage = { count: number; last: string | null; dates: string[] }
/** Usos de cada peça: dias diferentes (o mesmo dia duas vezes conta uma). */
export function usageByItem(wears: WardrobeWear[]): Map<string, Usage> {
  const days = new Map<string, Set<string>>()
  for (const w of wears) {
    if (w.deletedAt) continue
    if (!days.has(w.itemId)) days.set(w.itemId, new Set())
    days.get(w.itemId)!.add(w.date)
  }
  const out = new Map<string, Usage>()
  for (const [id, s] of days) {
    const dates = [...s].sort().reverse()
    out.set(id, { count: dates.length, last: dates[0] ?? null, dates })
  }
  return out
}
/** Vezes que cada look foi usado: dias com o look confirmado no calendário ou registrado à mão. */
export function usageByLook(plans: WardrobePlan[], wears: WardrobeWear[]): Map<string, Usage> {
  const days = new Map<string, Set<string>>()
  const add = (id: string | null | undefined, d: string) => {
    if (!id) return
    if (!days.has(id)) days.set(id, new Set())
    days.get(id)!.add(d)
  }
  for (const p of plans) if (!p.deletedAt && p.status === 'usado') add(p.lookId, p.date)
  for (const w of wears) if (!w.deletedAt) add(w.lookId, w.date)
  const out = new Map<string, Usage>()
  for (const [id, s] of days) {
    const dates = [...s].sort().reverse()
    out.set(id, { count: dates.length, last: dates[0] ?? null, dates })
  }
  return out
}

/** Estado no calendário: usado, planejado ou não confirmado (planejado com o dia já passado). */
export type PlanState = 'usado' | 'planejado' | 'nao-confirmado'
export const planState = (p: Pick<WardrobePlan, 'status' | 'date'>, today: string): PlanState => (p.status === 'usado' ? 'usado' : p.date < today ? 'nao-confirmado' : 'planejado')
export const PLAN_STATE_LABELS: Record<PlanState, string> = { usado: 'Usado', planejado: 'Planejado', 'nao-confirmado': 'Não confirmado' }

/** Os registros que faltam criar ao confirmar um look: uma linha por peça e dia, sem repetir. */
export function wearsToAdd(itemIds: string[], date: string, existing: WardrobeWear[], aliveIds: Set<string>): string[] {
  const has = new Set(existing.filter((w) => !w.deletedAt && w.date === date).map((w) => w.itemId))
  return [...new Set(itemIds)].filter((id) => aliveIds.has(id) && !has.has(id))
}

// ---------- Cores ----------

const NEUTRAL_KEYS = new Set(['preto', 'branco', 'off-white', 'bege', 'caramelo', 'marrom', 'cinza', 'marinho', 'jeans'])
export const isNeutral = (key: string, hex: string | null) => NEUTRAL_KEYS.has(key) || (!!hex && hexToHsl(hex).s < 14)
const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b))

/** Como duas cores conversam (para explicar, não para mandar). */
export function colorRelation(a: { key: string; hex: string | null }, b: { key: string; hex: string | null }): { kind: 'neutro' | 'igual' | 'vizinhas' | 'complementares' | 'contraste' | 'outras'; text: string } {
  if (isNeutral(a.key, a.hex) || isNeutral(b.key, b.hex)) return { kind: 'neutro', text: 'um neutro conversa com quase tudo' }
  if (!a.hex || !b.hex) return { kind: 'outras', text: 'cores diferentes' }
  if (a.key === b.key || colorDistance(a.hex, b.hex) < 10) return { kind: 'igual', text: 'tom sobre tom' }
  const ha = hexToHsl(a.hex)
  const hb = hexToHsl(b.hex)
  const gap = hueGap(ha.h, hb.h)
  if (gap <= 40) return { kind: 'vizinhas', text: 'cores vizinhas no círculo: harmonia suave' }
  if (gap >= 150) return { kind: 'complementares', text: 'cores opostas no círculo: contraste vivo' }
  if (Math.abs(ha.l - hb.l) >= 35) return { kind: 'contraste', text: 'uma clara e uma escura: contraste' }
  return { kind: 'outras', text: 'combinação mais ousada' }
}

// ---------- Combinação a partir de uma peça ----------

/** Que partes completam a peça principal. */
export function complements(role: Role): Role[] {
  switch (role) {
    case 'cima':
      return ['baixo', 'camada', 'sapato', 'bolsa', 'acessorio']
    case 'baixo':
      return ['cima', 'camada', 'sapato', 'bolsa', 'acessorio']
    case 'inteira':
      return ['camada', 'sapato', 'bolsa', 'acessorio']
    case 'camada':
      return ['cima', 'baixo', 'inteira', 'sapato', 'bolsa', 'acessorio']
    case 'outro':
      return []
    default:
      return ['cima', 'baixo', 'inteira', 'camada'].concat(['sapato', 'bolsa', 'acessorio'].filter((r) => r !== role)) as Role[]
  }
}

export type Suggestion = { item: WardrobeItem; score: number; reasons: string[]; cautions: string[] }
const isPlain = (keys: string[]) => keys.length === 0 || keys.every((k) => k === 'lisa')

/**
 * Peças do acervo dela que podem combinar com a principal, por parte (critérios fixos, sempre mostrados):
 * ocasião e clima escolhidos, estação, estilo em comum, relação entre as cores e estampa × lisa.
 * Só peças disponíveis; nada é inventado.
 */
export function suggest(main: WardrobeItem, items: WardrobeItem[], o: Options, ctx: { occasion?: string | null; climate?: string | null } = {}): Map<Role, Suggestion[]> {
  const out = new Map<Role, Suggestion[]>()
  const roles = complements(roleOf(main, o))
  const mainColors = main.colors.map((k) => ({ key: k, hex: optColor(o, k) }))
  for (const it of items) {
    if (it.id === main.id || it.deletedAt || !isAvailable(it, o)) continue
    const role = roleOf(it, o)
    if (!roles.includes(role)) continue
    const reasons: string[] = []
    const cautions: string[] = []
    let score = 0
    if (ctx.occasion) {
      if (it.occasions.includes(ctx.occasion)) {
        score += 2
        reasons.push(`marcada para ${optName(o, 'ocasiao', ctx.occasion)?.toLowerCase()}`)
      }
      else if (it.occasions.length) {
        score -= 2
        cautions.push(`marcada para outras ocasiões`)
      }
    }
    if (ctx.climate) {
      if (it.climates.includes(ctx.climate)) {
        score += 1.5
        reasons.push(`boa para ${optName(o, 'clima', ctx.climate)?.toLowerCase()}`)
      }
      else if (it.climates.length) {
        score -= 1.5
        cautions.push(`marcada para outro clima`)
      }
    }
    const season = it.seasons.find((s) => main.seasons.includes(s))
    if (season) {
        score += 1
        reasons.push(`mesma estação (${optName(o, 'estacao', season)?.toLowerCase()})`)
      }
    const style = it.styles.find((s) => main.styles.includes(s))
    if (style) {
        score += 1
        reasons.push(`estilo em comum: ${optName(o, 'estilo', style)?.toLowerCase()}`)
      }
    const itColors = it.colors.map((k) => ({ key: k, hex: optColor(o, k) }))
    if (mainColors.length && itColors.length) {
      const rel = colorRelation(mainColors[0]!, itColors[0]!)
      const pts: Record<typeof rel.kind, number> = { neutro: 1.5, igual: 1, vizinhas: 1, complementares: 1, contraste: 0.5, outras: 0 }
      score += pts[rel.kind]
      reasons.push(rel.text)
    }
    const mainPlain = isPlain(main.patterns)
    const itPlain = isPlain(it.patterns)
    if (mainPlain !== itPlain) {
        score += 1
        reasons.push('uma estampada com uma lisa')
      }
    else if (!mainPlain && !itPlain) {
        score -= 0.5
        cautions.push('duas estampas: fica bom se tiverem uma cor em comum')
      }
    if (!out.has(role)) out.set(role, [])
    out.get(role)!.push({ item: it, score, reasons, cautions })
  }
  for (const [r, list] of out) out.set(r, list.sort((a, b) => b.score - a.score || (b.item.favorite ? 1 : 0) - (a.item.favorite ? 1 : 0)))
  return out
}

// ---------- Busca, filtros e ordem ----------

export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Tudo o que a busca olha numa peça (nomes das opções, não as chaves). */
export function itemText(it: WardrobeItem, o: Options): string {
  const names = (kind: WardrobeOptionKind, keys: string[]) => keys.map((k) => optName(o, kind, k) ?? '')
  const custom = Object.values(it.custom ?? {}).flatMap((v) => (Array.isArray(v) ? v.map(String) : v == null ? [] : [String(v)]))
  return fold(
    [it.name, optName(o, 'categoria', it.category), optName(o, 'categoria', it.subcategory), it.kind, ...names('cor', it.colors), ...names('estampa', it.patterns), it.size, it.brand, ...names('material', it.materials), ...names('estilo', it.styles), ...names('ocasiao', it.occasions), ...names('estacao', it.seasons), ...names('clima', it.climates), optName(o, 'estado', it.status), optName(o, 'local', it.location), ...names('etiqueta', it.tags), it.store, it.notes, ...custom]
      .filter(Boolean)
      .join(' '),
  )
}

export const SORTS = ['recentes', 'antigas', 'nome', 'mais-usadas', 'menos-usadas', 'nunca-usadas', 'favoritas'] as const
export type Sort = (typeof SORTS)[number]
export const SORT_LABELS: Record<Sort, string> = { recentes: 'Mais recentes', antigas: 'Mais antigas', nome: 'Nome', 'mais-usadas': 'Mais usadas', 'menos-usadas': 'Menos usadas', 'nunca-usadas': 'Nunca usadas primeiro', favoritas: 'Favoritas primeiro' }

export function sortItems(list: WardrobeItem[], sort: Sort, usage: Map<string, Usage>, o: Options): WardrobeItem[] {
  const n = (it: WardrobeItem) => usage.get(it.id)?.count ?? 0
  const name = (it: WardrobeItem) => itemTitle(it, o)
  const byName = (a: WardrobeItem, b: WardrobeItem) => name(a).localeCompare(name(b), 'pt-BR')
  const s = [...list]
  switch (sort) {
    case 'recentes':
      return s.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    case 'antigas':
      return s.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    case 'nome':
      return s.sort(byName)
    case 'mais-usadas':
      return s.sort((a, b) => n(b) - n(a) || byName(a, b))
    case 'menos-usadas':
      return s.sort((a, b) => n(a) - n(b) || byName(a, b))
    case 'nunca-usadas':
      return s.sort((a, b) => Number(n(a) > 0) - Number(n(b) > 0) || byName(a, b))
    case 'favoritas':
      return s.sort((a, b) => Number(b.favorite) - Number(a.favorite) || byName(a, b))
  }
}

// ---------- Estatísticas e frases ----------

export function countBy<T>(list: T[], keys: (t: T) => (string | null | undefined)[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const t of list) for (const k of new Set(keys(t))) if (k) m.set(k, (m.get(k) ?? 0) + 1)
  return m
}

/** Em quantos looks (não arquivados) cada peça aparece. */
export function looksPerItem(looks: WardrobeLook[]): Map<string, number> {
  return countBy(
    looks.filter((l) => !l.archived && !l.deletedAt),
    (l) => l.itemIds,
  )
}

/** Duplas de peças que se repetem nos looks usados (a combinação recorrente). */
export function recurringPairs(plans: WardrobePlan[], looks: WardrobeLook[]): { a: string; b: string; n: number }[] {
  const byId = new Map(looks.map((l) => [l.id, l]))
  const pairs = new Map<string, number>()
  for (const p of plans) {
    if (p.deletedAt || p.status !== 'usado' || !p.lookId) continue
    const ids = [...new Set(byId.get(p.lookId)?.itemIds ?? [])].sort()
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pairs.set(`${ids[i]}|${ids[j]}`, (pairs.get(`${ids[i]}|${ids[j]}`) ?? 0) + 1)
  }
  return [...pairs]
    .filter(([, n]) => n >= 2)
    .map(([k, n]) => ({ a: k.split('|')[0]!, b: k.split('|')[1]!, n }))
    .sort((x, y) => y.n - x.n)
}

/** Frases feitas só com os números dela, sem cobrança. */
export function insights(d: { items: WardrobeItem[]; usage: Map<string, Usage>; inLooks: Map<string, number>; pairs: { a: string; b: string; n: number }[]; o: Options }): string[] {
  const alive = d.items.filter((i) => !i.archived && !i.deletedAt)
  if (!alive.length) return []
  const out: string[] = []
  const title = (id: string) => {
    const it = alive.find((i) => i.id === id)
    return it ? itemTitle(it, d.o) : null
  }
  const versatile = [...d.inLooks].filter(([id]) => title(id)).sort((a, b) => b[1] - a[1])[0]
  if (versatile && versatile[1] >= 2) out.push(`${title(versatile[0])} aparece em ${versatile[1]} looks: é a sua peça mais versátil.`)
  const pair = d.pairs.find((p) => title(p.a) && title(p.b))
  if (pair) out.push(`${title(pair.a)} + ${title(pair.b)} se repetem em ${pair.n} looks usados: uma dupla que funciona para você.`)
  const cats = [...countBy(alive, (i) => [i.category])].sort((a, b) => b[1] - a[1])
  if (cats[0] && cats[0][1] >= 3) out.push(`A categoria com mais peças é ${(optName(d.o, 'categoria', cats[0][0]) ?? '').toLowerCase()} (${cats[0][1]} de ${alive.length}).`)
  const used = alive.filter((i) => (d.usage.get(i.id)?.count ?? 0) > 0).length
  if (used) out.push(`Você já usou ${used} de ${alive.length} peças (${Math.round((used / alive.length) * 100)}% do acervo).`)
  const never = alive.length - used
  if (never > 0 && used > 0) out.push(`${never} ${never === 1 ? 'peça ainda não foi usada' : 'peças ainda não foram usadas'} desde o cadastro: talvez valha experimentar uma num look novo.`)
  return out
}

// ---------- Cores lidas da foto ----------

/**
 * As cores do cadastro mais perto das cores que apareceram na foto (só as que ocupam uma parte boa dela).
 * É uma leitura de verdade dos pixels, não um palpite: mesmo assim, ela confere e escolhe.
 */
export function nearestColorOptions(swatches: { hex: string; weight: number }[], o: Options, max = 3): { key: string; hex: string; weight: number }[] {
  const out: { key: string; hex: string; weight: number }[] = []
  const opts = o.cor.filter((c) => c.color)
  for (const s of [...swatches].sort((a, b) => b.weight - a.weight)) {
    if (s.weight < 0.12) continue
    let best: Opt | null = null
    let dist = Infinity
    for (const c of opts) {
      const d = colorDistance(s.hex, c.color!)
      if (d < dist) {
        dist = d
        best = c
      }
    }
    if (!best || dist > 35) continue
    const found = out.find((x) => x.key === best!.key)
    if (found) found.weight += s.weight
    else out.push({ key: best.key, hex: s.hex, weight: s.weight })
  }
  return out.sort((a, b) => b.weight - a.weight).slice(0, max)
}

// ---------- Ligações com a Identidade Visual (16/12) ----------

/** Que partes do Guarda-roupa servem para cada parte da combinação do Laboratório. */
export const LAB_SLOT_ROLES: Record<string, Role[]> = { cima: ['cima', 'inteira'], casaco: ['camada'], baixo: ['baixo'], sapato: ['sapato'], bolsa: ['bolsa'], acessorios: ['acessorio'] }

/** A cor mais perto de uma cor (distância em Lab, ΔE) entre as cores de uma peça; Infinity sem cor. */
const itemColorDistance = (item: WardrobeItem, o: Options, hex: string) => Math.min(Infinity, ...item.colors.map((k) => optColor(o, k)).filter((c): c is string => !!c).map((c) => colorDistance(c, hex)))

/**
 * Montar a combinação do Laboratório com as peças de verdade: para cada parte com cor, até 3 peças disponíveis
 * da mesma parte do look, da cor mais perto para a mais longe (até ΔE 40, “parecida”).
 */
export function matchCombination(parts: Record<string, { color?: string | null } | undefined>, items: WardrobeItem[], o: Options, max = 3): { slot: string; color: string; items: { item: WardrobeItem; distance: number }[] }[] {
  const out: { slot: string; color: string; items: { item: WardrobeItem; distance: number }[] }[] = []
  for (const [slot, roles] of Object.entries(LAB_SLOT_ROLES)) {
    const color = parts[slot]?.color
    if (!color) continue
    const found = items
      .filter((i) => !i.archived && isAvailable(i, o) && roles.includes(roleOf(i, o)))
      .map((item) => ({ item, distance: itemColorDistance(item, o, color) }))
      .filter((x) => x.distance <= 40)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, max)
    out.push({ slot, color, items: found })
  }
  return out
}

/** As cores da peça que estão numa paleta (ΔE até 16, a mesma conta da Coloração: “continuar usando”). */
export function colorsInPalette(item: WardrobeItem, o: Options, palette: string[]): string[] {
  return item.colors.filter((k) => {
    const hex = optColor(o, k)
    return !!hex && palette.some((p) => colorDistance(hex, p) <= 16)
  })
}

/** O estado das peças que ela ainda quer comprar (aparecem na Wishlist). */
export const WISH_STATUS = 'quero-comprar'
