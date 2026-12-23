import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'
import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Button, Dialog, SelectField, TextArea, TextField, Toggle } from '@/design-system/components'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import { INSPIRATION_NETWORK_LABELS, INSPIRATION_NETWORKS, type Inspiration, type InspirationLinks, type InspirationNetwork, type PlaceLink } from '@/domain/entities'
import { groupFields, groupLabel, groupOf, INSPIRATION_GROUPS, safeUrl, type InspirationGroup } from '@/domain/inspirations'
import { newId } from '@/lib/id'

export type InspirationDraft = { parentId: string | null; group?: InspirationGroup }

/** Criar ou editar uma categoria (com pilar) ou uma subcategoria (dentro de uma categoria), com os 5 tipos de link. */
export function InspirationDialog({ item, draft, categories, onOpenChange, onCreated }: { item: Inspiration | null; draft: InspirationDraft | null; categories: Inspiration[]; onOpenChange: (o: boolean) => void; onCreated?: (id: string, isCategory: boolean) => void }) {
  const open = !!item || !!draft
  const isSub = item ? !!item.parentId : !!draft?.parentId
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={item ? item.name : isSub ? 'Nova subcategoria' : 'Nova categoria'} eyebrow="Inspirações">
      {open && <Form key={item?.id ?? 'nova'} item={item} draft={draft ?? { parentId: null }} categories={categories} onCreated={onCreated} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

const http = (u: string) => !u.trim() || !!safeUrl(u)

function Form({ item, draft, categories, onCreated, onDone }: { item: Inspiration | null; draft: InspirationDraft; categories: Inspiration[]; onCreated?: (id: string, isCategory: boolean) => void; onDone: () => void }) {
  const flow = useCreateFlow('inspiracao')
  const insert = useInsert('inspirations')
  const update = useUpdate('inspirations')
  const remove = useRemove('inspirations')
  const [name, setName] = useState(item?.name ?? '')
  const [parentId, setParentId] = useState(item ? (item.parentId ?? '') : (draft.parentId ?? ''))
  const [group, setGroup] = useState<InspirationGroup>(item ? groupOf(item) : (draft.group ?? 'outros'))
  const [description, setDescription] = useState(item?.description ?? '')
  const [links, setLinks] = useState<InspirationLinks>(item?.links ?? {})
  const [outros, setOutros] = useState<PlaceLink[]>(item?.links.outros ?? [])
  const [favorite, setFavorite] = useState(item?.favorite ?? false)
  const [error, setError] = useState<string | null>(null)
  const isSub = !!parentId
  /** categoria criada antes da regra "categoria não tem link": mostra os links para ela poder tirar */
  const hadLinks = !!item && !item.parentId && (Object.keys(item.links ?? {}).length > 0)
  const setNet = (n: InspirationNetwork, field: 'url' | 'label', v: string) => setLinks({ ...links, [n]: { url: links[n]?.url ?? '', label: links[n]?.label, [field]: v } })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome.')
    const nets = Object.fromEntries(
      INSPIRATION_NETWORKS.flatMap((k) => {
        const url = links[k]?.url.trim() ?? ''
        return url ? [[k, { url, ...(links[k]?.label?.trim() ? { label: links[k]!.label!.trim() } : {}) }]] : []
      }),
    )
    const others = outros.map((o) => ({ ...o, label: o.label.trim(), url: o.url.trim() })).filter((o) => o.url)
    if ([...Object.values(nets).map((x) => x.url), ...others.map((o) => o.url)].some((u) => !http(u))) return setError('Os links precisam começar com http:// ou https://')
    const parent = categories.find((c) => c.id === parentId)
    const data = {
      name: n,
      parentId: parentId || null,
      ...(parent ? { pillar: parent.pillar ?? null, area: parent.area ?? null } : groupFields(group)),
      description: description.trim() || null,
      links: { ...nets, ...(others.length ? { outros: others } : {}) },
      favorite,
    }
    if (item) {
      update.mutate({ id: item.id, patch: data })
      // a categoria mudou de pilar: as subcategorias acompanham
      if (!data.parentId) for (const c of categories.filter((x) => x.parentId === item.id)) update.mutate({ id: c.id, patch: { pillar: data.pillar, area: data.area } })
    } else {
      const id = insert.mutate({ ...data, position: Date.now() })
      onCreated?.(id, !data.parentId)
      return flow.after(id, onDone, 'Inspiração criada')
    }
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus={!item} required placeholder={isSub ? 'ex.: Penteados' : 'ex.: Cabelo'} />
      {isSub ? (
        <SelectField label="Categoria" value={parentId} onChange={(e) => setParentId(e.target.value)} options={categories.filter((c) => c.id !== item?.id).map((c) => ({ value: c.id, label: `${groupLabel(groupOf(c))} › ${c.name}` }))} />
      ) : (
        <SelectField label="Pilar ou área" value={group} onChange={(e) => setGroup(e.target.value as InspirationGroup)} options={INSPIRATION_GROUPS.map((g) => ({ value: g, label: groupLabel(g) }))} />
      )}
      <TextArea label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />

      {!isSub && !hadLinks && <p className="m-0 text-xs text-muted">As categorias não têm links: crie subcategorias dentro dela (ex.: Penteados, em Cabelo) e guarde os links nelas.</p>}
      {(isSub || hadLinks) && (
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="field-label mb-1">Links das playlists e pastas</legend>
        {!isSub && <p className="m-0 text-xs text-muted">Esta categoria tem links de antes. As categorias não têm mais links: passe estes para uma subcategoria e apague daqui.</p>}
        {INSPIRATION_NETWORKS.map((k) => (
          <div key={k} className="flex flex-wrap items-center gap-2">
            <span className={`inspo-dot inspo-${k}`} aria-hidden>
              {DOT[k]}
            </span>
            <input className="input min-w-0 flex-[2_1_12rem]" type="url" aria-label={`Link do ${INSPIRATION_NETWORK_LABELS[k]}`} placeholder={`https:// (${INSPIRATION_NETWORK_LABELS[k]})`} value={links[k]?.url ?? ''} maxLength={2000} onChange={(e) => setNet(k, 'url', e.target.value)} />
            <input className="input min-w-0 flex-[1_1_8rem]" aria-label={`Nome do link do ${INSPIRATION_NETWORK_LABELS[k]}`} placeholder="nome (opcional)" value={links[k]?.label ?? ''} maxLength={80} onChange={(e) => setNet(k, 'label', e.target.value)} />
          </div>
        ))}
        {outros.map((o, i) => (
          <div key={o.id} className="flex flex-wrap items-center gap-2">
            <span className="inspo-dot inspo-outro" aria-hidden>
              +
            </span>
            <input className="input min-w-0 flex-[2_1_12rem]" type="url" aria-label={`Outro link ${i + 1}`} placeholder="https://" value={o.url} maxLength={2000} onChange={(e) => setOutros(outros.map((x) => (x.id === o.id ? { ...x, url: e.target.value } : x)))} />
            <input className="input min-w-0 flex-[1_1_8rem]" aria-label={`Nome do outro link ${i + 1}`} placeholder="nome, ex.: blog" value={o.label} maxLength={80} onChange={(e) => setOutros(outros.map((x) => (x.id === o.id ? { ...x, label: e.target.value } : x)))} />
            <button type="button" className="icon-btn" aria-label={`Tirar o outro link ${i + 1}`} onClick={() => setOutros(outros.filter((x) => x.id !== o.id))}>
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
        <Button variant="ghost" size="sm" className="self-start" onClick={() => setOutros([...outros, { id: newId().slice(0, 8), label: '', url: '' }])}>
          <Plus /> Outro link
        </Button>
      </fieldset>
      )}
      <Toggle checked={favorite} onChange={setFavorite} label="Favorito" />

      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {item && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(item, item.parentId ? 'Subcategoria excluída' : 'Categoria excluída (com as subcategorias)')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        {!item && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        {!item && <AndOpenButton flow={flow} />}
        <Button type="submit">{item ? 'Salvar' : 'Criar'}</Button>
      </div>
    </form>
  )
}

export const DOT: Record<InspirationNetwork, string> = { instagram: 'IG', tiktok: 'TT', pinterest: 'P', youtube: 'YT' }
