import { Feather } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useInsert } from '@/data/hooks'
import { usePoemActions } from '../poems/data'

/**
 * Diário → "Virar poema" (16/12): o texto de um registro vira um rascunho em Poemas, que abre para escrever.
 * O registro continua igual; quando é um registro do Diário, os dois ficam ligados ("veio de").
 */
export function ToPoemButton({ text, from, tags = ['diário'], variant = 'secondary' }: { text: string; from?: { type: 'diario'; id: string }; tags?: string[]; variant?: 'secondary' | 'ghost' }) {
  const actions = usePoemActions()
  const link = useInsert('entity_links')
  if (!text.trim()) return null
  return (
    <Button
      variant={variant}
      onClick={() => {
        const id = actions.create({ body: text.trim(), tags })
        if (from) link.mutate({ fromType: 'poema', fromId: id, toType: from.type, toId: from.id, relation: 'veio de' })
        actions.open(id, true)
      }}
    >
      <Feather aria-hidden /> Virar poema
    </Button>
  )
}
