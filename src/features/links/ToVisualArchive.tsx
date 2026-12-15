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
