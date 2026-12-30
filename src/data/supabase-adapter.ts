import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import { AppError } from '@/lib/errors'
import { nowISO } from '@/lib/id'
import type { DataAdapter, Where } from './adapter'
import { COLLECTION_TABLES, type CollectionName, type NewRecord, type Patch, type RecordOf } from './collections'
import { toCamel, toSnake } from './case'
import { storedSession } from './supabase-client'

/**
 * Adaptador definitivo. O user_id é preenchido pelo banco (default auth.uid())
 * e o Row Level Security garante que cada conta só enxergue os próprios dados.
 */
const PAGE = 1000
export class SupabaseAdapter implements DataAdapter {
  readonly kind = 'supabase' as const
  constructor(private client: SupabaseClient) {}

  private table(c: CollectionName) {
    return this.client.from(COLLECTION_TABLES[c])
  }

  /** Separa falhas de conexão (reenviáveis) de recusas do servidor. */
  private fail(action: string, error: PostgrestError | Error): never {
    const msg = 'message' in error ? error.message : ''
    const code = 'code' in error ? String(error.code ?? '') : ''
    const network =
      (typeof navigator !== 'undefined' && navigator.onLine === false) ||
      /fetch|network|load failed|timeout/i.test(msg) ||
      code === '' ||
      code === 'PGRST301' || // sessão expirada: o cliente renova e a fila tenta de novo
      /^5\d\d$/.test(code)
    throw new AppError(network ? 'Sem conexão com o servidor.' : `Não foi possível ${action}.`, network ? 'network' : 'rejected', { cause: error })
  }

  async list<C extends CollectionName>(c: C, where?: Where<C>): Promise<RecordOf<C>[]> {
    // o servidor devolve no máximo 1000 linhas por vez: busca de mil em mil, para nada sumir quando a coleção cresce (28/12)
    const out: RecordOf<C>[] = []
    for (let from = 0; ; from += PAGE) {
      let q = this.table(c).select('*').is('deleted_at', null)
      for (const [k, v] of Object.entries(where ?? {})) q = q.eq(toSnakeKey(k), v as never)
      const { data, error } = await q.order('created_at').order('id').range(from, from + PAGE - 1)
      if (error) this.fail('carregar os dados', error)
      out.push(...(data ?? []).map((r) => toCamel(r) as RecordOf<C>))
      if ((data ?? []).length < PAGE) return out
    }
  }
  async changes<C extends CollectionName>(c: C, since: string): Promise<RecordOf<C>[]> {
    const out: RecordOf<C>[] = []
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await this.table(c).select('*').gt('updated_at', since).order('created_at').order('id').range(from, from + PAGE - 1)
      if (error) this.fail('carregar os dados', error)
      out.push(...(data ?? []).map((r) => toCamel(r) as RecordOf<C>))
      if ((data ?? []).length < PAGE) return out
    }
  }
  async owner() {
    const { data } = await this.client.auth.getSession()
    return data.session?.user.id ?? storedSession()?.user.id ?? null
  }
  async get<C extends CollectionName>(c: C, id: string): Promise<RecordOf<C> | null> {
    const { data, error } = await this.table(c).select('*').eq('id', id).is('deleted_at', null).maybeSingle()
    if (error) this.fail('carregar o item', error)
    return data ? (toCamel(data) as RecordOf<C>) : null
  }
  async insert<C extends CollectionName>(c: C, record: NewRecord<C>): Promise<RecordOf<C>> {
    const { data, error } = await this.table(c).upsert({ ...toSnake(record), updated_at: nowISO() }, { onConflict: 'id' }).select('*').single()
    if (error) return (await this.sameDay(c, record, error)) ?? this.fail('salvar', error)
    return toCamel(data) as RecordOf<C>
  }
  /** A mesma marcação do dia já veio do outro aparelho: junta nela, em vez de dar erro (31/12). */
  private async sameDay<C extends CollectionName>(c: C, record: NewRecord<C>, error: PostgrestError): Promise<RecordOf<C> | null> {
    const by = ({ habit_logs: 'habit_id', routine_logs: 'routine_block_id', event_logs: 'event_id', task_logs: 'task_id' } as Partial<Record<CollectionName, string>>)[c]
    if (error.code !== '23505' || !by) return null
    const row = toSnake(record)
    delete row.id
    delete row.created_at
    const { data } = await this.table(c).update({ ...row, deleted_at: null, updated_at: nowISO() }).eq(by as never, row[by] as never).eq('date', row.date as never).select('*').maybeSingle()
    return data ? (toCamel(data) as RecordOf<C>) : null
  }
  async insertMissing<C extends CollectionName>(c: C, rows: NewRecord<C>[]): Promise<void> {
    for (let i = 0; i < rows.length; i += 400) {
      const { error } = await this.table(c).upsert(rows.slice(i, i + 400).map((r) => ({ ...toSnake(r), updated_at: nowISO() })), { onConflict: 'id', ignoreDuplicates: true })
      if (error) this.fail('criar a estrutura inicial', error)
    }
  }
  async update<C extends CollectionName>(c: C, id: string, patch: Patch<C>): Promise<RecordOf<C>> {
    const { data, error } = await this.table(c)
      .update({ ...toSnake(patch), updated_at: nowISO() })
      .eq('id', id)
      .select('*')
      .maybeSingle()
    if (error) this.fail('atualizar', error)
    if (!data) throw new AppError('Este item não existe mais.', 'rejected')
    return toCamel(data) as RecordOf<C>
  }
  async remove<C extends CollectionName>(c: C, id: string): Promise<void> {
    const { error } = await this.table(c).update({ deleted_at: nowISO() }).eq('id', id)
    if (error) this.fail('excluir', error)
  }
  async listDeleted<C extends CollectionName>(c: C): Promise<RecordOf<C>[]> {
    const { data, error } = await this.table(c).select('*').not('deleted_at', 'is', null).order('deleted_at', { ascending: false })
    if (error) this.fail('carregar a lixeira', error)
    return (data ?? []).map((r) => toCamel(r) as RecordOf<C>)
  }
  async restore<C extends CollectionName>(c: C, id: string): Promise<RecordOf<C>> {
    const { data, error } = await this.table(c).update({ deleted_at: null, updated_at: nowISO() }).eq('id', id).select('*').maybeSingle()
    if (error) this.fail('restaurar', error)
    if (!data) throw new AppError('Este item não existe mais.', 'rejected')
    return toCamel(data) as RecordOf<C>
  }
  async purge(c: CollectionName, id: string): Promise<void> {
    const { error } = await this.table(c).delete().eq('id', id).not('deleted_at', 'is', null)
    if (error) this.fail('excluir definitivamente', error)
  }
  async purgeDeletedBefore(c: CollectionName, isoDate: string): Promise<void> {
    const { error } = await this.table(c).delete().lt('deleted_at', isoDate)
    if (error) this.fail('limpar a lixeira', error)
  }
  subscribe(c: CollectionName, onChange: (seen?: { id: string; updatedAt: string }) => void) {
    let joined = false
    const channel = this.client
      .channel(`vidari:${c}:${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: COLLECTION_TABLES[c] }, (p) => {
        const r = p.new as { id?: string; updated_at?: string }
        onChange(r?.id && r.updated_at ? { id: r.id, updatedAt: r.updated_at } : undefined)
      })
      // a conexão ao vivo caiu e voltou: confere o que mudou no intervalo
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return
        if (joined) onChange()
        joined = true
      })
    return () => {
      void this.client.removeChannel(channel)
    }
  }
}

const toSnakeKey = (k: string) => k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)
