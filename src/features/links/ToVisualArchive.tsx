import { useNavigate } from '@tanstack/react-router'
import { Images } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert } from '@/data/hooks'
import type { Inspiration } from '@/domain/entities'
import { todayISO } from '@/lib/format'

const EMPTY: never[] = []
const VISUAL = '/pilares/beleza/identidade-visual'

/**
 * Inspiração → Arquivo visual (16/12). As inspirações guardam links (Pinterest, Instagram…), não fotos: o botão cria
 * uma referência no Arquivo visual com o nome, a descrição e o primeiro link como fonte, ligada à inspiração ("veio de").
 * Se já mandou, o botão abre a referência em vez de criar outra.
 */
export function ToVisualArchiveButton({ item, url }: { item: Inspiration; url: string | null }) {
  const links = useCollection('entity_links').data ?? EMPTY
  const refs = useCollection('visual_refs').data ?? EMPTY
  const insRef = useInsert('visual_refs')
  const insLink = useInsert('entity_links')
  const navigate = useNavigate()
  const sent = links.find((l) => !l.deletedAt && l.fromType === 'referencia' && l.toType === 'inspiracao' && l.toId === item.id && refs.some((r) => r.id === l.fromId && !r.deletedAt))
  const open = (id: string) => void navigate({ to: VISUAL as never, search: { parte: 'arquivo', id } as never })
  if (sent)
    return (
      <Button size="sm" variant="secondary" onClick={() => open(sent.fromId)}>
        <Images aria-hidden /> Ver no Arquivo visual
      </Button>
    )
  const send = () => {
    const id = insRef.mutate({ image: null, title: item.name.slice(0, 200), description: item.description ?? null, sourceUrl: url, categoryIds: [], styleKeys: [], tags: ['inspiração'], colors: [], date: todayISO(), favorite: false, archived: false, position: Date.now() })
    insLink.mutate({ fromType: 'referencia', fromId: id, toType: 'inspiracao', toId: item.id, relation: 'veio de' })
    toast({ message: 'Mandado para o Arquivo visual.', action: { label: 'Abrir', onClick: () => open(id) } })
  }
  return (
    <Button size="sm" variant="secondary" onClick={send}>
      <Images aria-hidden /> Mandar para o Arquivo visual
    </Button>
  )
}

/**
 * Capa ou fotos → Arquivo visual (16/12, M8 e M9): cada imagem vira uma referência (a mesma imagem, sem copiar o arquivo),
 * ligada à coisa ("veio de"). Imagem que já está no Arquivo não se repete; com todas lá, o botão abre o Arquivo.
 */
export function ImagesToArchiveButton({ me, title, images, label }: { me: { type: string; id: string }; title: string; images: string[]; label: string }) {
  const refs = useCollection('visual_refs').data ?? EMPTY
  const insRef = useInsert('visual_refs')
  const insLink = useInsert('entity_links')
  const navigate = useNavigate()
  const list = images.filter((x, i, a) => !!x && a.indexOf(x) === i)
  if (!list.length) return null
  const alive = refs.filter((r) => !r.deletedAt)
  const missing = list.filter((img) => !alive.some((r) => r.image === img))
  const open = (id?: string) => void navigate({ to: VISUAL as never, search: (id ? { parte: 'arquivo', id } : { parte: 'arquivo' }) as never })
  if (!missing.length) {
    const first = alive.find((r) => r.image === list[0])
    return (
      <Button size="sm" variant="secondary" onClick={() => open(first?.id)}>
        <Images aria-hidden /> Ver no Arquivo visual
      </Button>
    )
  }
  const send = () => {
    let last = ''
    missing.forEach((image, i) => {
      last = insRef.mutate({ image, title: (missing.length > 1 ? `${title} (${i + 1})` : title).slice(0, 200), description: null, sourceUrl: null, categoryIds: [], styleKeys: [], tags: [], colors: [], date: todayISO(), favorite: false, archived: false, position: Date.now() + i })
      insLink.mutate({ fromType: 'referencia', fromId: last, toType: me.type, toId: me.id, relation: 'veio de' })
    })
    toast({ message: missing.length === 1 ? 'Mandada para o Arquivo visual.' : `${missing.length} imagens mandadas para o Arquivo visual.`, action: { label: 'Abrir', onClick: () => open(missing.length === 1 ? last : undefined) } })
  }
  return (
    <Button size="sm" variant="secondary" onClick={send}>
      <Images aria-hidden /> {label}
    </Button>
  )
}
