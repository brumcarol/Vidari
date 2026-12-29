import { createContext, useState, useContext, useMemo, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Pencil } from 'lucide-react'
import { usePreference } from '../prefs/usePreference'
import { pillarList, pillarVar } from '@/domain/pillars'
import { useResolvedTokens, useSaveAppearance } from '@/design-system/theme/hooks'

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

/** Lê as cores escolhidas uma vez para o app inteiro (fica no AppShell). */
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

const PILLAR_BY_NAME = new Map(pillarList().map((p) => [p.name.toLocaleLowerCase('pt-BR'), p.key]))
/** O pilar de um texto (“Beleza” → beleza): a cor dele é sempre a do pilar, a de Configurações › Aparência. */
export const pillarOfText = (text: string) => PILLAR_BY_NAME.get(text.trim().toLocaleLowerCase('pt-BR'))

/** A cor automática de um texto: a do pilar, se for o nome de um pilar; senão sempre a mesma para o mesmo texto. */
export function autoCapsuleColor(text: string) {
  const pillar = pillarOfText(text)
  if (pillar) return pillarVar(pillar)
  let h = 0
  for (const ch of text.toLocaleLowerCase('pt-BR')) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return CAPSULE_PALETTE[h % CAPSULE_PALETTE.length]!
}

export const capKey = (text: string) => text.trim().toLocaleLowerCase('pt-BR').slice(0, 160)

/** A cor de uma cápsula: a escolhida; senão a da coisa (ex.: a cor do gênero); senão a automática. */
export function useCapsuleColor(text: string, fallback?: string | null) {
  const ctx = useContext(CapsuleCtx)
  const pillar = pillarOfText(text)
  if (pillar) return pillarVar(pillar)
  return ctx?.map[capKey(text)] ?? fallback ?? autoCapsuleColor(text)
}

/**
 * Uma cápsula colorida. `fallback` é a cor própria da coisa, se tiver (ex.: a cor do gênero).
 * Com `onEdit`, o menu da cápsula também tem “Editar”.
 */
export function Capsule({ text, fallback, onEdit, className }: { text: string; fallback?: string | null; onEdit?: () => void; className?: string }) {
  const ctx = useContext(CapsuleCtx)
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
          <CapsuleColorField text={text} startOpen={!onEdit} />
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

/** As cores escolhidas (null fora do app, ex.: nos testes de unidade). */
export const useCapsuleColors = () => useContext(CapsuleCtx)

/** A cor escolhida para um texto (nome de pilar não tem: usa sempre a do pilar). */
export const ownCapsuleColor = (ctx: Ctx | null, text: string) => (pillarOfText(text) ? undefined : ctx?.map[capKey(text)])

/**
 * Bolinhas de cor com o círculo de “qualquer cor” no fim (pedido de 21/12: em todo lugar que escolhe cor).
 * `colors` = [hex, nome]; `auto` mostra a bolinha “sem cor”.
 */
export function ColorDots({ label, value, onPick, colors = NAMED, auto, autoLabel = 'Sem cor' }: { label: string; value: string | null | undefined; onPick: (hex: string | null) => void; colors?: readonly (readonly [string, string])[]; auto?: boolean; autoLabel?: string }) {
  const v = value?.toLowerCase() ?? null
  const known = colors.some(([hex]) => hex.toLowerCase() === v)
  return (
    <div className="cap-mini" role="radiogroup" aria-label={label}>
      {auto && <button type="button" role="radio" aria-checked={!v} className="cap-dot is-auto" title={autoLabel} aria-label={autoLabel} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(null)} />}
      {colors.map(([hex, name]) => (
        <button key={hex} type="button" role="radio" aria-checked={v === hex.toLowerCase()} className="cap-dot" style={{ background: hex }} title={name} aria-label={`Cor ${name}`} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(hex)} />
      ))}
      {v && !known && <span role="radio" aria-checked className="cap-dot" style={{ background: v }} title="A sua cor" aria-label="A sua cor" />}
      <label className="cap-dot is-any" title="Escolher outra cor">
        <input type="color" value={v && /^#[0-9a-f]{6}$/.test(v) ? v : '#b04a82'} onChange={(e) => onPick(e.target.value)} aria-label={`${label}: outra cor`} />
      </label>
    </div>
  )
}

/** As bolinhas pequenas (compactas): “de sempre”, as 12 cores e qualquer cor. */
function MiniPalette({ text, value, onPick, auto = true }: { text: string; value: string | null; onPick: (hex: string | null) => void; auto?: boolean }) {
  return (
    <div className="cap-mini" role="radiogroup" aria-label={`Cor de ${text}`}>
      {auto && <button type="button" role="radio" aria-checked={!value} className="cap-dot is-auto" title="Cor de sempre" aria-label="Cor de sempre" onClick={() => onPick(null)} />}
      {NAMED.map(([hex, name]) => (
        <button key={hex} type="button" role="radio" aria-checked={value?.toLowerCase() === hex} className="cap-dot" style={{ background: hex }} title={name} aria-label={`Cor ${name}`} onClick={() => onPick(hex)} />
      ))}
      <label className="cap-dot is-any" title="Qualquer cor">
        <input type="color" value={value ?? '#b04a82'} onChange={(e) => onPick(e.target.value)} aria-label={`Cor de ${text}: qualquer cor`} />
      </label>
    </div>
  )
}

/**
 * “Mudar a cor” compacto (pedido de 09/12): uma linha só no menu; as bolinhas pequenas aparecem ao tocar.
 * Vai no fim dos menus das etiquetas (status, prioridade…) e das cápsulas; a escolha vale no app todo para aquele texto.
 */
export function CapsuleColorField({ text, startOpen = false }: { text: string; startOpen?: boolean }) {
  const ctx = useContext(CapsuleCtx)
  const [open, setOpen] = useState(startOpen)
  const tokens = useResolvedTokens(null)
  const saveLook = useSaveAppearance()
  if (!ctx) return null
  const key = capKey(text)
  const pillar = pillarOfText(text)
  // nome de pilar: muda a cor do pilar no app todo (a mesma de Configurações › Aparência)
  const cur = pillar ? (tokens[`pillar.${pillar}`] ?? null) : (ctx.map[key] ?? null)
  const pick = (hex: string | null) => (pillar ? hex && saveLook({ [`pillar.${pillar}`]: hex }, { mode: 'global' }, 'keep') : ctx.save(key, hex))
  return (
    <div className="cap-field">
      {open ? (
        <MiniPalette text={text} value={cur} onPick={pick} auto={!pillar} />
      ) : (
        <button type="button" className="cap-more" aria-expanded={false} onClick={() => setOpen(true)}>
          <i className="cap-more-dot" style={cur ? { background: cur } : undefined} aria-hidden /> {pillar ? 'Mudar a cor do pilar' : 'Mudar a cor'}
        </button>
      )}
    </div>
  )
}
