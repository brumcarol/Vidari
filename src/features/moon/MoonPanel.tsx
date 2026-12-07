import { useState } from 'react'
import { Button, ColorField, TagInput } from '@/design-system/components'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { moonSign, type MoonPhaseName } from '@/lib/moon'
import { contrastRatio } from '@/design-system/theme/engine'
import { usePreference } from '../prefs/usePreference'

/** As 8 fases, com a posição no ciclo (para o desenho) e a cor de partida. */
export const PHASES: { name: MoonPhaseName; short: string; at: number; color: string }[] = [
  { name: 'Lua nova', short: 'Nova', at: 0, color: '#3b2f4a' },
  { name: 'Lua crescente', short: 'Crescente', at: 0.125, color: '#7aa86b' },
  { name: 'Quarto crescente', short: 'Quarto crescente', at: 0.25, color: '#2f8f83' },
  { name: 'Crescente gibosa', short: 'Gibosa crescente', at: 0.375, color: '#5b8bd6' },
  { name: 'Lua cheia', short: 'Cheia', at: 0.5, color: '#d9b44a' },
  { name: 'Minguante gibosa', short: 'Gibosa minguante', at: 0.625, color: '#b04a82' },
  { name: 'Quarto minguante', short: 'Quarto minguante', at: 0.75, color: '#6d3b82' },
  { name: 'Lua minguante', short: 'Minguante', at: 0.875, color: '#8a6a2c' },
]
export const MOON_ROWS = ['Energia', 'Correspondências', 'Feitiços', 'Rituais', 'Banhos'] as const
type Row = (typeof MOON_ROWS)[number]
type Tag = { text: string; color?: string | null }
export type MoonPrefs = { colors: Partial<Record<MoonPhaseName, string>>; tags: Partial<Record<MoonPhaseName, Partial<Record<Row, Tag[]>>>> }
const FALLBACK: MoonPrefs = { colors: {}, tags: {} }

/** Cor escolhida para a fase (ou a de partida). */
export const phaseColor = (prefs: MoonPrefs, name: MoonPhaseName) => prefs.colors?.[name] ?? PHASES.find((p) => p.name === name)!.color

/** Letra branca ou escura, a que ler melhor sobre a cor da fase. */
export const inkOn = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) && contrastRatio(c, '#ffffff') < contrastRatio(c, '#2a2140') ? '#2a2140' : '#ffffff')

export function useMoonPrefs() {
  return usePreference<MoonPrefs>('moon', FALLBACK)
}

/**
 * Painel da Lua: cor de cada fase e, para a fase escolhida, etiquetas editáveis de Energia, Correspondências,
 * Feitiços, Rituais e Banhos (texto, cor, excluir). Começa vazio; só o signo da Lua vem sozinho.
 */
export function MoonPanel({ phase, date }: { phase: MoonPhaseName; date: Date }) {
  const { value: prefs, save } = useMoonPrefs()
  const [cur, setCur] = useState<MoonPhaseName>(phase)
  const [editing, setEditing] = useState<{ row: Row; index: number; text: string; color: string | null } | null>(null)
  const sign = moonSign(date)
  const tagsOf = (row: Row): Tag[] => prefs.tags?.[cur]?.[row] ?? []
  const setRow = (row: Row, list: Tag[]) => save({ tags: { ...prefs.tags, [cur]: { ...(prefs.tags?.[cur] ?? {}), [row]: list } } })
  const color = phaseColor(prefs, cur)

  return (
    <section className="moon-panel" aria-label="Painel da Lua">
      <div className="moon-phases" role="radiogroup" aria-label="Fase da Lua">
        {PHASES.map((p) => (
          <button key={p.name} type="button" role="radio" aria-checked={cur === p.name} className="moon-phase-chip" style={{ '--c': phaseColor(prefs, p.name) } as React.CSSProperties} onClick={() => { setCur(p.name); setEditing(null) }}>
            <MoonPhaseIcon phase={p.at} className="h-4 w-4" />
            {p.short}
            {p.name === phase && <span className="sr-only"> (hoje)</span>}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="field-label">Cor da fase {cur}</span>
        <ColorField label={`Cor da fase ${cur}`} value={color} onChange={(c) => save({ colors: { ...prefs.colors, [cur]: c ?? undefined } })} />
      </div>

      <dl className="moon-rows">
        {MOON_ROWS.map((row) => {
          const list = tagsOf(row)
          return (
            <div key={row} className="moon-row">
              <dt>{row}</dt>
              <dd>
                <TagInput
                  label={`${row} na ${cur}`}
                  hideLabel
                  values={list.map((t) => t.text)}
                  colorOf={(v) => list.find((t) => t.text === v)?.color ?? color}
                  onChange={(vals) => setRow(row, vals.map((v) => list.find((t) => t.text === v) ?? { text: v, color: null }))}
                  onOpen={(v) => {
                    const i = list.findIndex((t) => t.text === v)
                    setEditing({ row, index: i, text: v, color: list[i]?.color ?? null })
                  }}
                  placeholder="+ e Enter"
                />
                {editing?.row === row && (
                  <div className="moon-edit" role="group" aria-label="Editar etiqueta">
                    <input className="input" aria-label="Texto da etiqueta" value={editing.text} maxLength={120} onChange={(e) => setEditing({ ...editing, text: e.target.value })} />
                    <ColorField label="Cor da etiqueta" value={editing.color} onChange={(c) => setEditing({ ...editing, color: c })} allowNone noneLabel="Cor da fase" />
                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" variant="ghost" onClick={() => { setRow(row, list.filter((_, i) => i !== editing.index)); setEditing(null) }}>
                        Excluir
                      </Button>
                      <Button size="sm" variant="secondary" className="ml-auto" onClick={() => setEditing(null)}>
                        Cancelar
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          const text = editing.text.trim()
                          if (text) setRow(row, list.map((t, i) => (i === editing.index ? { text, color: editing.color } : t)))
                          setEditing(null)
                        }}
                      >
                        Salvar
                      </Button>
                    </div>
                  </div>
                )}
              </dd>
            </div>
          )
        })}
        <div className="moon-row">
          <dt>Signo da Lua</dt>
          <dd>
            <span className="chip is-on">
              {sign.symbol} {sign.name}
            </span>
          </dd>
        </div>
      </dl>
    </section>
  )
}
