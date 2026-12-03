import type { SupabaseClient } from '@supabase/supabase-js'
import { AppError } from '@/lib/errors'
import { nowISO } from '@/lib/id'
import type { DataAdapter, Where } from './adapter'
import { COLLECTION_TABLES, type CollectionName, type NewRecord, type Patch, type RecordOf } from './collections'
import { toCamel, toSnake } from './case'

/**
 * Adaptador definitivo. O user_id é preenchido pelo banco (default auth.uid())
 * e o Row Level Security garante que cada conta só enxergue os próprios dados.
 */
export class SupabaseAdapter implements DataAdapter {
  readonly kind = 'supabase' as const
  constructor(private client: SupabaseClient) {}

  private table(c: CollectionName) {
    return this.client.from(COLLECTION_TABLES[c])
  }
  private fail(action: string, error: unknown): never {
    throw new AppError(`Não foi possível ${action}. Tente novamente.`, { cause: error })
  }

  async list<C extends CollectionName>(c: C, where?: Where<C>): Promise<RecordOf<C>[]> {
    let q = this.table(c).select('*').is('deleted_at', null)
    for (const [k, v] of Object.entries(where ?? {})) q = q.eq(toSnakeKey(k), v as never)
    const { data, error } = await q
    if (error) this.fail('carregar os dados', error)
    return (data ?? []).map((r) => toCamel(r) as RecordOf<C>)
  }
  async get<C extends CollectionName>(c: C, id: string): Promise<RecordOf<C> | null> {
    const { data, error } = await this.table(c).select('*').eq('id', id).is('deleted_at', null).maybeSingle()
    if (error) this.fail('carregar o item', error)
    return data ? (toCamel(data) as RecordOf<C>) : null
  }
  async insert<C extends CollectionName>(c: C, record: NewRecord<C>): Promise<RecordOf<C>> {
    const { data, error } = await this.table(c).insert(toSnake(record)).select('*').single()
    if (error) this.fail('salvar', error)
    return toCamel(data) as RecordOf<C>
  }
  async update<C extends CollectionName>(c: C, id: string, patch: Patch<C>): Promise<RecordOf<C>> {
    const { data, error } = await this.table(c)
      .update({ ...toSnake(patch), updated_at: nowISO() })
      .eq('id', id)
      .select('*')
      .single()
    if (error) this.fail('atualizar', error)
    return toCamel(data) as RecordOf<C>
  }
  async remove<C extends CollectionName>(c: C, id: string): Promise<void> {
    const { error } = await this.table(c).update({ deleted_at: nowISO() }).eq('id', id)
    if (error) this.fail('excluir', error)
  }
  subscribe(c: CollectionName, onChange: () => void) {
    const channel = this.client
      .channel(`vidari:${c}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: COLLECTION_TABLES[c] }, onChange)
      .subscribe()
    return () => {
      void this.client.removeChannel(channel)
    }
  }
}

const toSnakeKey = (k: string) => k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)
