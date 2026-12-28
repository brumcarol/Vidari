import { Feather } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useInsert } from '@/data/hooks'
import { usePoemActions } from '../poems/data'

/**
 * Diário → "Virar poema" (16/12): o texto de um registro vira um rascunho em Poemas, que abre para escrever.
 * O registro continua igual; quando é um registro do Diário, os dois ficam ligados ("veio de").
 */
export function ToPoemButton({ text, from, tags = ['diário'], variant = 'secondary' }: { text: string; from?: { type: 'diario' | 'espirito_registro'; id: string }; tags?: string[]; variant?: 'secondary' | 'ghost' }) {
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

/**
 * "Escrever um poema sobre isto" (16/12, M6): um rascunho novo em Poemas, já ligado à coisa ("escrevi sobre"),
 * que abre para escrever. `start` é o começo do texto (ex.: o nome e a descrição de uma inspiração).
 */
export function PoemAboutButton({ about, label = 'Escrever um poema sobre isto', start = '', size = 'sm' }: { about: { type: string; id: string }; label?: string; start?: string; size?: 'sm' | 'md' }) {
  const actions = usePoemActions()
  const link = useInsert('entity_links')
  return (
    <Button
      size={size}
      variant="secondary"
      onClick={() => {
        const id = actions.create({ body: start.trim() ? `${start.trim()}\n\n` : '' })
        link.mutate({ fromType: 'poema', fromId: id, toType: about.type, toId: about.id, relation: 'escrevi sobre' })
        actions.open(id, true)
      }}
    >
      <Feather aria-hidden /> {label}
    </Button>
  )
}
