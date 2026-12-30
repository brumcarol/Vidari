import type { CollectionName, NewRecord, Patch, RecordOf } from './collections'

/** Filtro simples de igualdade usado pelas consultas de repositório. */
export type Where<C extends CollectionName> = Partial<Record<keyof RecordOf<C> & string, unknown>>

/**
 * Contrato único de acesso a dados. A interface nunca conversa com o banco
 * diretamente: tudo passa por um adaptador (e as gravações, pela fila em write-queue.ts).
 *  - SupabaseAdapter: o definitivo (PostgreSQL + RLS).
 *  - LocalDevAdapter: TEMPORÁRIO, só para desenvolver sem o Supabase.
 */
export interface DataAdapter {
  readonly kind: 'supabase' | 'local-dev'
  list<C extends CollectionName>(collection: C, where?: Where<C>): Promise<RecordOf<C>[]>
  /** Só as linhas mexidas desde a data, incluindo as que foram para a Lixeira. Sem isto, a lista inteira é lida sempre. */
  changes?<C extends CollectionName>(collection: C, since: string): Promise<RecordOf<C>[]>
  /** De quem são os dados (separa a cópia guardada no aparelho). */
  owner?(): Promise<string | null>
  get<C extends CollectionName>(collection: C, id: string): Promise<RecordOf<C> | null>
  /** Cria o registro; se o id já existir, sobrescreve (torna o reenvio seguro, sem duplicar). */
  insert<C extends CollectionName>(collection: C, data: NewRecord<C>): Promise<RecordOf<C>>
  /**
   * Cria vários de uma vez (a estrutura inicial de um pilar). Quem já existe (mesmo id, mesmo na Lixeira)
   * fica como está: rodar de novo nunca duplica nem ressuscita o que ela apagou.
   */
  insertMissing<C extends CollectionName>(collection: C, rows: NewRecord<C>[]): Promise<void>
  update<C extends CollectionName>(collection: C, id: string, patch: Patch<C>): Promise<RecordOf<C>>
  /** Exclusão suave (vai para a Lixeira). */
  remove<C extends CollectionName>(collection: C, id: string): Promise<void>
  /** Itens na Lixeira. */
  listDeleted<C extends CollectionName>(collection: C): Promise<RecordOf<C>[]>
  /** Tira da Lixeira. */
  restore<C extends CollectionName>(collection: C, id: string): Promise<RecordOf<C>>
  /** Exclusão definitiva (só a partir da Lixeira). */
  purge(collection: CollectionName, id: string): Promise<void>
  /** Remove definitivamente itens que estão na Lixeira desde antes da data informada. */
  purgeDeletedBefore(collection: CollectionName, isoDate: string): Promise<void>
  /** Notifica mudanças vindas de outros dispositivos/abas. Retorna função para cancelar. */
  subscribe(collection: CollectionName, onChange: (seen?: { id: string; updatedAt: string }) => void): () => void
}
