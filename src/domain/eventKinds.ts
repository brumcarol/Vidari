/**
 * Tipos de compromisso (pedido de 08/12, noite, 5B): os 5 de antes + Encontro, e os que ela cria.
 * Cada tipo tem nome e cor; ela muda, cria e exclui na janela do compromisso (preferência `tipos-compromisso`).
 * A cor vale para o compromisso sem pilar e sem cor própria: cor própria > pilar > cor do tipo.
 */
export interface EventKindDef {
  key: string
  label: string
  color: string
}

export const DEFAULT_EVENT_KINDS: EventKindDef[] = [
  { key: 'compromisso', label: 'Compromisso', color: '#6b4ea0' },
  { key: 'consulta', label: 'Consulta', color: '#2c7fb8' },
  { key: 'aniversario', label: 'Aniversário', color: '#d0679d' },
  { key: 'evento', label: 'Evento', color: '#c0392b' },
  { key: 'viagem', label: 'Viagem', color: '#2e8b57' },
  { key: 'encontro', label: 'Encontro', color: '#e67e22' },
  { key: 'mercado', label: 'Mercado', color: '#3f8f6b' },
  { key: 'estudo', label: 'Estudo', color: '#4778d0' },
]

/** A lista guardada (mudanças e tipos novos) por cima da padrão; `removed` são os padrões que ela excluiu. */
export function mergeKinds(saved: EventKindDef[] | undefined, removed: string[] | undefined): EventKindDef[] {
  const out = DEFAULT_EVENT_KINDS.filter((k) => !removed?.includes(k.key)).map((k) => ({ ...k, ...saved?.find((s) => s.key === k.key) }))
  for (const s of saved ?? []) if (!out.some((k) => k.key === s.key) && !removed?.includes(s.key)) out.push(s)
  return out
}

// os tipos atuais (a página guarda aqui quando lê a preferência), para as funções que não são componentes
let current: EventKindDef[] = DEFAULT_EVENT_KINDS
export const setEventKinds = (list: EventKindDef[]) => {
  current = list
}
export const eventKinds = () => current

/** O nome do tipo: o que ela deu, o padrão ou (tipo excluído) a própria chave. */
export function kindLabel(key: string | null | undefined): string {
  const k = key || 'compromisso'
  return current.find((x) => x.key === k)?.label ?? DEFAULT_EVENT_KINDS.find((x) => x.key === k)?.label ?? k.charAt(0).toUpperCase() + k.slice(1)
}
export function kindColor(key: string | null | undefined): string {
  const k = key || 'compromisso'
  return current.find((x) => x.key === k)?.color ?? DEFAULT_EVENT_KINDS.find((x) => x.key === k)?.color ?? '#6b4ea0'
}
/** Chave nova a partir do nome (sem acento, minúscula), sem repetir as que existem. */
export function newKindKey(label: string, taken: string[]): string {
  const base = label.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'tipo'
  let key = base
  for (let i = 2; taken.includes(key); i++) key = `${base}-${i}`
  return key
}
