import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { getAdapter } from '@/data'
import { supabase } from '@/data/supabase-client'
import { useCollection, useInsert, useRemove, useRestore, useUpdate } from '@/data/hooks'
import { enqueue } from '@/data/write-queue'
import { useAutosave } from '@/data/useAutosave'
import { toast } from '@/design-system/components/Toaster'
import type { NoteBlock, SpiritBook, SpiritKind, SpiritNode, SpiritRecord } from '@/domain/entities'
import { blocksToPlain } from '@/domain/studies'
import { applyTemplate, bookLeaves, deckBooks, byOrder, canMoveInto, isWritten, kidsMap, newNode, positionAt, SPIRIT_SEED, spiritFixes, spiritRoutineSeed, spiritSeed, spreadSeed, subtree } from '@/domain/spirit'
import { newId, nowISO } from '@/lib/id'
import { usePreference } from '../prefs/usePreference'

const EMPTY: never[] = []

/** Tudo da Espiritualidade, sem o que está na Lixeira, com os índices prontos. */
export function useSpirit() {
  const nq = useCollection('spirit_nodes')
  const rq = useCollection('spirit_records')
  const n = nq.data ?? EMPTY
  useSpiritSeed(!nq.isLoading && !rq.isLoading && !nq.isError, n as SpiritNode[])
  const r = rq.data ?? EMPTY
  return useMemo(() => {
    const nodes = (n as SpiritNode[]).filter((x) => !x.deletedAt)
    const records = (r as SpiritRecord[]).filter((x) => !x.deletedAt)
    const byId = new Map(nodes.map((x) => [x.id, x]))
    const byKey = new Map(nodes.filter((x) => x.builtinKey).map((x) => [x.builtinKey!, x]))
    const kids = kidsMap(nodes)
    const of = (kind: SpiritKind, book?: SpiritBook) => nodes.filter((x) => x.kind === kind && (!book || x.book === book)).sort(byOrder)
    /** as cartas na ordem do baralho: grupo por grupo */
    const cards = (book: SpiritBook) => {
      const out: SpiritNode[] = []
      const walk = (k: string) => (kids.get(k) ?? []).forEach((x) => (x.kind === 'carta' && out.push(x), walk(x.id)))
      walk(`raiz:${book}`)
      return out
    }
    return { cards, loading: nq.isLoading || rq.isLoading, error: nq.isError || rq.isError, nodes, records, byId, byKey, kids, of }
  }, [n, r, nq.isLoading, rq.isLoading, nq.isError, rq.isError])
}
export type SpiritData = ReturnType<typeof useSpirit>

let seeding: Promise<void> | null = null

/** Cria os livros, as cartas, as celebrações, os catálogos e as rotinas uma única vez (ids fixos: nunca duplica nem recria o que ela apagou). */
function useSpiritSeed(ready: boolean, nodes: SpiritNode[]) {
  const qc = useQueryClient()
  const pref = usePreference<{ version: number }>('espiritualidade-estrutura', { version: 0 })
  const done = pref.value.version >= SPIRIT_SEED
  const save = useRef(pref.save)
  save.current = pref.save
  const version = pref.value.version
  const have = useRef(nodes)
  have.current = nodes
  useEffect(() => {
    if (!ready || pref.loading || done || seeding) return
    if (version === 1) for (const f of spiritFixes(have.current)) enqueue('spirit_nodes', 'update', f.id, { ...f.patch, updatedAt: nowISO() })
    seeding = (async () => {
      const owner = supabase ? ((await supabase.auth.getSession()).data.session?.user.id ?? null) : 'local'
      if (!owner) return
      const a = getAdapter()
      // quem já tem a estrutura recebe só o que é novo nesta versão: nada do que ela apagou volta
      const fresh = version === 0 ? spiritSeed(owner) : [...(version < 3 ? spreadSeed(owner) : []), ...(version < 4 ? bookLeaves(owner, (await a.list('spirit_nodes')) as SpiritNode[]) : []), ...deckBooks(owner)]
      await a.insertMissing('spirit_nodes', fresh as never)
      if (version === 0) await a.insertMissing('routine_blocks', spiritRoutineSeed(owner) as never)
      save.current({ version: SPIRIT_SEED })
      await Promise.all(['spirit_nodes', 'routine_blocks'].map((k) => qc.invalidateQueries({ queryKey: [k] })))
    })()
      .catch(() => undefined)
      .finally(() => {
        seeding = null
      })
  }, [ready, pref.loading, done, version, qc])
}

/* ---------- Versões ---------- */

/** O que uma versão guarda (e devolve ao recuperar). */
export const VERSIONED = ['title', 'subtitle', 'summary', 'icon', 'image', 'blocks', 'plain', 'fields', 'propertyIds', 'typeId', 'materials', 'resources'] as const
const VERSION_EVERY = 10 * 60_000
const lastVersion = new Map<string, number>()
const snapshotOf = (n: SpiritNode) => Object.fromEntries(VERSIONED.map((k) => [k, n[k] ?? null]))

/* ---------- Ações ---------- */

export function useSpiritActions(data: SpiritData) {
  const ins = useInsert('spirit_nodes')
  const upd = useUpdate('spirit_nodes')
  const rem = useRemove('spirit_nodes')
  const restore = useRestore('spirit_nodes')
  const insR = useInsert('spirit_records')
  const updR = useUpdate('spirit_records')
  const remR = useRemove('spirit_records')
  const insV = useInsert('spirit_versions')
  const versions = useCollection('spirit_versions').data ?? EMPTY

  /** Guarda como estava antes de mudar (no máximo uma versão a cada 10 minutos de escrita). */
  const keep = (n: SpiritNode, force = false) => {
    const last = lastVersion.get(n.id) ?? 0
    if (!isWritten(n) || (!force && Date.now() - last < VERSION_EVERY)) return
    lastVersion.set(n.id, Date.now())
    insV.mutate({ nodeId: n.id, snapshot: snapshotOf(n) } as never)
    // guarda as 40 mais novas de cada página
    const old = versions.filter((v) => v.nodeId === n.id && !v.deletedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(39)
    for (const v of old) enqueue('spirit_versions', 'remove', v.id, { ...v })
  }
  const patch = (n: SpiritNode, p: Partial<SpiritNode>) => {
    if (VERSIONED.some((k) => k in p)) keep(n)
    upd.mutate({ id: n.id, patch: p })
  }
  // os irmãos na ordem do índice: modelos, dúvidas, fontes e métodos têm a ordem deles
  const LOOSE: SpiritKind[] = ['livro', 'modelo', 'duvida', 'fonte', 'metodo', 'celebracao', 'propriedade', 'tipo']
  const siblings = (parentId: string | null | undefined, book: SpiritBook, kind?: SpiritKind) => (data.kids.get(parentId && data.byId.has(parentId) ? parentId : `raiz:${book}`) ?? []).filter((x) => (kind && LOOSE.includes(kind) ? x.kind === kind : !LOOSE.includes(x.kind)))
  const add = (p: Pick<SpiritNode, 'book' | 'kind' | 'title'> & Partial<SpiritNode>) => {
    const sib = siblings(p.parentId, p.book, p.kind)
    const id = p.id ?? newId()
    ins.mutate({ ...newNode(p), position: p.position ?? (sib.length ? Math.max(...sib.map((x) => x.position)) + 1 : 0), title: p.title.trim().slice(0, 300) || 'Sem título', id } as never)
    return id
  }
  /** Uma página, ficha ou prática nova dentro de um capítulo, com o modelo, o tipo e a propriedade de lá. */
  const addInside = (parent: SpiritNode | null, book: SpiritBook, kind: 'capitulo' | 'pagina' | 'ficha' | 'pratica', title: string, more: Partial<SpiritNode> = {}) => {
    const tpl = more.templateId ?? parent?.templateId ?? null
    const model = tpl ? data.byId.get(tpl) : undefined
    const withFields = kind === 'ficha' || kind === 'pratica'
    return add({ book, kind, title, parentId: parent?.id ?? null, templateId: tpl, fields: withFields ? (model?.fields ?? []).map((f) => ({ ...f, value: '', photos: undefined })) : [], typeId: kind === 'pratica' ? (parent?.typeId ?? null) : null, status: kind === 'pratica' ? 'experimentar' : null, ...more })
  }
  /** Uma cópia da folha, do lado dela (o que está dentro dela não vai junto). */
  const duplicate = (n: SpiritNode) =>
    add({ book: n.book, kind: n.kind, parentId: n.parentId, title: `${n.title} (cópia)`, subtitle: n.subtitle, summary: n.summary, icon: n.icon, color: n.color, image: n.image, look: n.look, blocks: n.blocks, plain: n.plain, fields: n.fields, templateId: n.templateId, propertyIds: n.propertyIds, typeId: n.typeId, status: n.kind === 'pratica' ? 'experimentar' : n.status, materials: n.materials.map((m) => ({ ...m, wishId: null })), resources: n.resources, meta: n.meta })
  /** Apaga a página e tudo o que está dentro; os registros das práticas continuam guardados. */
  const removeTree = (n: SpiritNode) => {
    const all = [...subtree(n.id, data.kids), n]
    for (const x of all) enqueue('spirit_nodes', 'remove', x.id, { ...x })
    toast({ message: `“${n.title}” foi para a Lixeira${all.length > 1 ? `, com ${all.length - 1} de dentro` : ''}.`, action: { label: 'Desfazer', onClick: () => [...all].reverse().forEach((x) => restore.mutate(x)) } })
  }
  const move = (id: string, parentId: string | null, book: SpiritBook, before: string | null) => {
    if (!canMoveInto(id, parentId, data.kids)) return false
    const sib = siblings(parentId, book).filter((x) => x.id !== id)
    const at = before ? sib.findIndex((x) => x.id === before) : sib.length
    upd.mutate({ id, patch: { parentId, position: positionAt(sib, at < 0 ? sib.length : at) } })
    return true
  }
  const useTemplate = (n: SpiritNode, tpl: SpiritNode) => patch(n, { templateId: tpl.id, fields: applyTemplate(n.fields, tpl.fields) })
  return {
    add, addInside, duplicate, patch, keep, move, removeTree, useTemplate,
    remove: (n: SpiritNode) => rem.mutate(n, `“${n.title}” foi para a Lixeira`),
    recover: (n: SpiritNode, snapshot: Record<string, unknown>) => (keep(n, true), upd.mutate({ id: n.id, patch: Object.fromEntries(VERSIONED.filter((k) => k in snapshot).map((k) => [k, snapshot[k]])) as Partial<SpiritNode> })),
    addRecord: (r: Partial<SpiritRecord> & Pick<SpiritRecord, 'kind'>) => {
      const id = r.id ?? newId()
      insR.mutate({ nodeId: null, area: null, title: '', date: null, time: null, year: null, done: false, data: {}, nodeIds: [], cards: [], materials: [], photos: [], links: [], favorite: false, ...r, id } as never)
      return id
    },
    patchRecord: (id: string, p: Partial<SpiritRecord>) => updR.mutate({ id, patch: p }),
    removeRecord: (r: SpiritRecord) => remR.mutate(r, 'Registro na Lixeira'),
  }
}
export type SpiritActions = ReturnType<typeof useSpiritActions>

/** O texto de uma página, com salvamento automático e versões. */
export function useNodeBlocks(n: SpiritNode, actions: SpiritActions, key: 'blocks' | 'studyBlocks' = 'blocks') {
  const save = useCallback(
    (blocks: NoteBlock[]) => actions.patch(n, key === 'blocks' ? { blocks, plain: blocksToPlain(blocks).slice(0, 20000) } : { studyBlocks: blocks }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [n, key],
  )
  return useAutosave<NoteBlock[]>(n[key], save, 700)
}

export type SpiritSearch = { p?: string; r?: string; parte?: string; v?: string; ano?: number; /** o dia aberto nos Registros */ d?: string }
/** O que está aberto fica no endereço: dá para voltar e para guardar o link. */
export function useSpiritSearch(): [SpiritSearch, (s: SpiritSearch, replace?: boolean, /** troca sem voltar ao topo da página */ stay?: boolean) => void] {
  const search = useSearch({ strict: false }) as SpiritSearch
  const navigate = useNavigate()
  return [search, (s, replace, stay) => void navigate({ to: '.', search: s, replace, ...(stay ? { resetScroll: false } : {}) } as never)]
}
