import type { CollectionName, NewRecord, Patch, RecordOf } from './collections'

/** Filtro simples de igualdade usado pelas consultas de repositório. */
export type Where<C extends CollectionName> = Partial<Record<keyof RecordOf<C> & string, unknown>>

/**
 * Contrato único de acesso a dados. A interface nunca conversa com o banco
 * diretamente: tudo passa por um adaptador. Hoje existem dois:
 *  - SupabaseAdapter: o definitivo (PostgreSQL + RLS).
 *  - LocalDevAdapter: TEMPORÁRIO, só para desenvolver antes de conectar o Supabase.
 */
export interface DataAdapter {
  readonly kind: 'supabase' | 'local-dev'
  list<C extends CollectionName>(collection: C, where?: Where<C>): Promise<RecordOf<C>[]>
  get<C extends CollectionName>(collection: C, id: string): Promise<RecordOf<C> | null>
  insert<C extends CollectionName>(collection: C, data: NewRecord<C>): Promise<RecordOf<C>>
  update<C extends CollectionName>(collection: C, id: string, patch: Patch<C>): Promise<RecordOf<C>>
  /** Exclusão suave (deletedAt), permitindo lixeira e desfazer. */
  remove<C extends CollectionName>(collection: C, id: string): Promise<void>
  /** Notifica mudanças vindas de outros dispositivos/abas. Retorna função para cancelar. */
  subscribe(collection: CollectionName, onChange: () => void): () => void
}
