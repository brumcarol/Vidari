import { useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { Poem, PoemCollection, PoemFragment, PoemStyle, PoemVersion } from '@/domain/entities'
import { duplicateOf, nextVersionNumber, poemName } from '@/domain/poems'
import { nowISO } from '@/lib/id'
import { toast } from '@/design-system/components/Toaster'
import { usePreference } from '../prefs/usePreference'

const EMPTY: never[] = []
const live = <T extends { deletedAt?: string | null }>(xs: T[] | undefined) => (xs ?? EMPTY).filter((x) => !x.deletedAt)

/** Tudo do Caderno de Poemas, já sem o que está na Lixeira. */
export function usePoemsData() {
  const pq = useCollection('poems')
  const vq = useCollection('poem_versions')
  const cq = useCollection('poem_collections')
  const fq = useCollection('poem_fragments')
  const poems = useMemo(() => live(pq.data), [pq.data])
  const versions = useMemo(() => live(vq.data), [vq.data])
  const collections = useMemo(() => live(cq.data).sort((a, b) => a.position - b.position), [cq.data])
  const fragments = useMemo(() => live(fq.data), [fq.data])
  return { poems, versions, collections, fragments, loading: pq.isLoading || cq.isLoading || fq.isLoading, error: pq.error ?? cq.error ?? fq.error ?? vq.error }
}

/** O padrão de aparência dos poemas novos e o jeito de ler (preferência "poemas"). */
export type PoemPrefs = { style: PoemStyle; reader: PoemStyle; view: 'grade' | 'lista' }
export function usePoemPrefs() {
  return usePreference<PoemPrefs>('poemas', { style: {}, reader: {}, view: 'grade' })
}

/** Ações do Caderno (criar, duplicar, versão, arquivar, excluir com confirmação). */
export function usePoemActions() {
  const insert = useInsert('poems')
  const update = useUpdate('poems')
  const remove = useRemove('poems')
  const insertVersion = useInsert('poem_versions')
  const updateCollection = useUpdate('poem_collections')
  const navigate = useNavigate()
  const prefs = usePoemPrefs()

  const open = (id: string, escrever = false) => void navigate({ to: '/palavras/poemas/poema/$id', params: { id }, search: escrever ? { modo: 'escrever' } : {} } as never)

  /** Novo poema (só com o texto que vier, ex.: de um fragmento ou do Laboratório). Devolve o id. */
  const create = (data: Partial<Pick<Poem, 'title' | 'body' | 'tags' | 'category'>> = {}) => {
    const now = nowISO()
    return insert.mutate({
      title: data.title ?? null,
      body: data.body ?? '',
      status: 'rascunho',
      category: data.category ?? null,
      tags: data.tags ?? [],
      favorite: false,
      archived: false,
      style: { ...prefs.value.style },
      cover: null,
      refs: [],
      favLines: [],
      reading: {},
      caret: data.body ? data.body.length : 0,
      editedAt: now,
      position: Date.now(),
    })
  }

  const duplicate = (p: Poem) => {
    const id = insert.mutate(duplicateOf(p, nowISO()))
    toast({ message: `Cópia de “${poemName(p)}” criada.`, action: { label: 'Abrir', onClick: () => open(id) } })
    return id
  }

  const saveVersion = (p: Poem, versions: PoemVersion[], note: string | null) =>
    insertVersion.mutate({ poemId: p.id, number: nextVersionNumber(versions, p.id), title: p.title ?? null, body: p.body, note: note?.trim() || null })

  const setArchived = (p: Poem, archived: boolean) => {
    update.mutate({ id: p.id, patch: { archived } })
    toast({ message: archived ? `“${poemName(p)}” foi para Arquivados.` : `“${poemName(p)}” voltou para a Biblioteca.`, action: { label: 'Desfazer', onClick: () => update.mutate({ id: p.id, patch: { archived: !archived } }) } })
  }

  /** Excluir pergunta antes; o poema vai para a Lixeira (30 dias) e sai das coleções só na tela (o id fica guardado nelas para voltar se restaurar). */
  const removeWithConfirm = (list: Poem[]) => {
    if (!list.length) return false
    const msg = list.length === 1 ? `Excluir “${poemName(list[0]!)}”? Ele fica na Lixeira por 30 dias.` : `Excluir ${list.length} poemas? Eles ficam na Lixeira por 30 dias.`
    if (!window.confirm(msg)) return false
    for (const p of list) remove.mutate(p, list.length === 1 ? 'Poema excluído' : 'Poema excluído')
    return true
  }

  const toggleFav = (p: Poem) => update.mutate({ id: p.id, patch: { favorite: !p.favorite } })

  /** Põe (ou tira) um poema de uma coleção, sem copiar o poema. */
  const setInCollection = (c: PoemCollection, poemId: string, inside: boolean) => {
    const has = c.poemIds.includes(poemId)
    if (inside === has) return
    updateCollection.mutate({ id: c.id, patch: { poemIds: inside ? [...c.poemIds, poemId] : c.poemIds.filter((x) => x !== poemId) } })
  }

  return { create, duplicate, saveVersion, setArchived, removeWithConfirm, toggleFav, setInCollection, open, update }
}

/** Um fragmento virando poema: o fragmento continua igual e passa a apontar para o poema. */
export function useFragmentToPoem() {
  const actions = usePoemActions()
  const updateFragment = useUpdate('poem_fragments')
  return (f: PoemFragment) => {
    const id = actions.create({ body: f.text, tags: f.tags })
    updateFragment.mutate({ id: f.id, patch: { status: 'transformado', poemId: id } })
    actions.open(id, true)
  }
}
