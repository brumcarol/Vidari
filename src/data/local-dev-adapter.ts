import { newId, nowISO } from '@/lib/id'
import type { DataAdapter, Where } from './adapter'
import type { CollectionName, NewRecord, Patch, RecordOf } from './collections'

/**
 * ADAPTADOR TEMPORÁRIO DE DESENVOLVIMENTO.
 * Guarda os dados no navegador apenas enquanto o Supabase não é conectado.
 * Não é a solução definitiva: não sincroniza entre dispositivos e pode ser
 * apagado pelo navegador. A interface mostra um aviso enquanto ele estiver ativo.
 */
const PREFIX = 'vidari:dev:'
type Row = Record<string, unknown> & { id: string; deletedAt?: string | null }

export class LocalDevAdapter implements DataAdapter {
  readonly kind = 'local-dev' as const
  private listeners = new Map<CollectionName, Set<() => void>>()

  constructor(private storage: Storage = window.localStorage) {
    window.addEventListener?.('storage', (e) => {
      if (!e.key?.startsWith(PREFIX)) return
      this.emit(e.key.slice(PREFIX.length) as CollectionName)
    })
  }

  private read(c: CollectionName): Row[] {
    try {
      return JSON.parse(this.storage.getItem(PREFIX + c) ?? '[]') as Row[]
    } catch {
      return []
    }
  }
  private write(c: CollectionName, rows: Row[]) {
    this.storage.setItem(PREFIX + c, JSON.stringify(rows))
    this.emit(c)
  }
  private emit(c: CollectionName) {
    this.listeners.get(c)?.forEach((fn) => fn())
  }

  async list<C extends CollectionName>(c: C, where?: Where<C>): Promise<RecordOf<C>[]> {
    const entries = Object.entries(where ?? {})
    return this.read(c).filter(
      (r) => !r.deletedAt && entries.every(([k, v]) => r[k] === v),
    ) as unknown as RecordOf<C>[]
  }
  async get<C extends CollectionName>(c: C, id: string): Promise<RecordOf<C> | null> {
    return (this.read(c).find((r) => r.id === id && !r.deletedAt) as unknown as RecordOf<C>) ?? null
  }
  async insert<C extends CollectionName>(c: C, data: NewRecord<C>): Promise<RecordOf<C>> {
    const now = nowISO()
    const id = data.id ?? newId()
    const rows = this.read(c)
    const existing = rows.find((r) => r.id === id)
    const row = { ...data, id, createdAt: (existing?.createdAt as string) ?? now, updatedAt: now } as unknown as Row
    this.write(c, existing ? rows.map((r) => (r.id === id ? row : r)) : [...rows, row])
    return row as unknown as RecordOf<C>
  }
  async insertMissing<C extends CollectionName>(c: C, data: NewRecord<C>[]): Promise<void> {
    const now = nowISO()
    const rows = this.read(c)
    const have = new Set(rows.map((r) => r.id))
    const add = data.filter((d) => d.id && !have.has(d.id)).map((d) => ({ ...d, createdAt: now, updatedAt: now }) as unknown as Row)
    if (add.length) this.write(c, [...rows, ...add])
  }
  async update<C extends CollectionName>(c: C, id: string, patch: Patch<C>): Promise<RecordOf<C>> {
    const rows = this.read(c)
    const i = rows.findIndex((r) => r.id === id)
    if (i < 0) throw new Error(`Registro ${id} não encontrado em ${c}`)
    const next = { ...rows[i]!, ...patch, updatedAt: nowISO() } as Row
    rows[i] = next
    this.write(c, rows)
    return next as unknown as RecordOf<C>
  }
  async remove<C extends CollectionName>(c: C, id: string): Promise<void> {
    await this.update(c, id, { deletedAt: nowISO() } as Patch<C>)
  }
  async listDeleted<C extends CollectionName>(c: C): Promise<RecordOf<C>[]> {
    return this.read(c).filter((r) => r.deletedAt) as unknown as RecordOf<C>[]
  }
  async restore<C extends CollectionName>(c: C, id: string): Promise<RecordOf<C>> {
    return this.update(c, id, { deletedAt: null } as Patch<C>)
  }
  async purge(c: CollectionName, id: string): Promise<void> {
    this.write(c, this.read(c).filter((r) => r.id !== id))
  }
  async purgeDeletedBefore(c: CollectionName, isoDate: string): Promise<void> {
    this.write(c, this.read(c).filter((r) => !(r.deletedAt && r.deletedAt < isoDate)))
  }
  subscribe(c: CollectionName, onChange: () => void) {
    if (!this.listeners.has(c)) this.listeners.set(c, new Set())
    this.listeners.get(c)!.add(onChange)
    return () => this.listeners.get(c)?.delete(onChange)
  }

  /** Apaga todos os dados locais de desenvolvimento. */
  clearAll() {
    Object.keys(this.storage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => this.storage.removeItem(k))
  }
}
