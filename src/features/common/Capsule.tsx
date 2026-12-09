import { createContext, useContext, useMemo, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Pencil } from 'lucide-react'
import { ColorField } from '@/design-system/components/ColorField'
import { usePreference } from '../prefs/usePreference'
import { pillarList, pillarVar } from '@/domain/pillars'

/**
 * Cápsulas coloridas (pedido de 09/12): cada resposta de uma tabela ou lista (gênero, autora, plataforma…)
 * fica numa cápsula com cor. Sem escolha, a cor sai sozinha do texto (a mesma resposta tem sempre a mesma cor);
 * tocar na cápsula abre as cores para escolher e, quando dá, “Editar”. A escolha vale no app todo, para o mesmo texto
 * (preferência `cores-capsulas`, chave = o texto em minúsculas).
 */
const NAMED = [
  ['#c2577f', 'Rosa'], ['#8b6bb8', 'Lilás'], ['#4f6fb0', 'Azul'], ['#4e8a6a', 'Verde'], ['#b0703a', 'Caramelo'], ['#8a3550', 'Vinho'],
  ['#3f8f8f', 'Turquesa'], ['#8a6248', 'Marrom'], ['#6a7a3a', 'Oliva'], ['#b0507a', 'Framboesa'], ['#5a6fa0', 'Azul acinzentado'], ['#a0623a', 'Cobre'],
] as const
export const CAPSULE_PALETTE: string[] = NAMED.map(([hex]) => hex)

type Saved = { map: Record<string, string> }
type Ctx = { map: Record<string, string>; save: (key: string, color: string | null) => void }
const CapsuleCtx = createContext<Ctx | null>(null)

/** Lê as cores escolhidas uma vez para a tabela ou lista inteira. */
export function CapsuleColors({ children }: { children: ReactNode }) {
  const { value, save } = usePreference<Saved>('cores-capsulas', { map: {} })
  const ctx = useMemo<Ctx>(
    () => ({
      map: value.map ?? {},
      save: (key, color) => {
        const next = { ...(value.map ?? {}) }
        if (color) next[key] = color
        else delete next[key]
        save({ map: next })
      },
    }),
    [value.map, save],
  )
  return <CapsuleCtx.Provider value={ctx}>{children}</CapsuleCtx.Provider>
}

const PILLAR_BY_NAME = new Map(pillarList().map((p) => [p.name.toLocaleLowerCase('pt-BR'), pillarVar(p.key)]))

/** A cor automática de um texto: a do pilar, se for o nome de um pilar; senão sempre a mesma para o mesmo texto. */
export function autoCapsuleColor(text: string) {
  const pillar = PILLAR_BY_NAME.get(text.trim().toLocaleLowerCase('pt-BR'))
  if (pillar) return pillar
  let h = 0
  for (const ch of text.toLocaleLowerCase('pt-BR')) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return CAPSULE_PALETTE[h % CAPSULE_PALETTE.length]!
}

const capKey = (text: string) => text.trim().toLocaleLowerCase('pt-BR').slice(0, 160)

/** A cor de uma cápsula: a escolhida; senão a da coisa (ex.: a cor do gênero); senão a automática. */
export function useCapsuleColor(text: string, fallback?: string | null) {
  const ctx = useContext(CapsuleCtx)
  return ctx?.map[capKey(text)] ?? fallback ?? autoCapsuleColor(text)
}

/**
 * Uma cápsula colorida. `fallback` é a cor própria da coisa, se tiver (ex.: a cor do gênero).
 * Com `onEdit`, o menu da cápsula também tem “Editar”.
 */
export function Capsule({ text, fallback, onEdit, className }: { text: string; fallback?: string | null; onEdit?: () => void; className?: string }) {
  const ctx = useContext(CapsuleCtx)
  const key = capKey(text)
  const color = useCapsuleColor(text, fallback)
  const style = { '--c': color } as React.CSSProperties
  if (!ctx) {
    return (
      <span className={`nt-val ${className ?? ''}`} style={style}>
        {text}
      </span>
    )
  }
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className={`nt-val is-btn ${className ?? ''}`} style={style} title={onEdit ? 'Escolher a cor ou editar' : 'Escolher a cor'}>
          {text}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="chip-menu cap-menu" align="start" sideOffset={6} collisionPadding={12} aria-label={`Cor de ${text}`}>
          <p className="chip-menu-title">Cor de “{text}”</p>
          <ColorField label={`Cor de ${text}`} value={ctx.map[key] ?? null} onChange={(hex) => ctx.save(key, hex)} colors={NAMED.map(([hex, name]) => ({ hex, name }))} allowNone noneLabel="Cor automática" />
          {onEdit && (
            <Popover.Close asChild>
              <button type="button" className="cap-edit" onClick={onEdit}>
                <Pencil className="h-3.5 w-3.5" aria-hidden /> Editar
              </button>
            </Popover.Close>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
