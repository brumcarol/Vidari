import { useState } from 'react'
import { MoreHorizontal, Plus } from 'lucide-react'
import { Button, ColorField, TagInput } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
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
/** Categorias de partida; ela cria, renomeia, reordena e exclui as suas. */
export const MOON_ROWS = ['Energia', 'Correspondências', 'Feitiços', 'Rituais', 'Banhos']
type Tag = { text: string; color?: string | null }
export type MoonPrefs = { colors: Partial<Record<MoonPhaseName, string>>; tags: Partial<Record<MoonPhaseName, Record<string, Tag[]>>>; rows?: string[] }
const FALLBACK: MoonPrefs = { colors: {}, tags: {} }

/** Cor escolhida para a fase (ou a de partida). */
export const phaseColor = (prefs: MoonPrefs, name: MoonPhaseName) => prefs.colors?.[name] ?? PHASES.find((p) => p.name === name)!.color

/** Letra branca ou escura, a que ler melhor sobre a cor da fase. */
export const inkOn = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) && contrastRatio(c, '#ffffff') < contrastRatio(c, '#2a2140') ? '#2a2140' : '#ffffff')

export function useMoonPrefs() {
  return usePreference<MoonPrefs>('moon', FALLBACK)
}

/** Troca o nome (ou apaga, com `to` nulo) de uma categoria em todas as fases. */
function moveRow(tags: MoonPrefs['tags'], from: string, to: string | null): MoonPrefs['tags'] {
  const out: MoonPrefs['tags'] = {}
  for (const [phase, rows] of Object.entries(tags ?? {}) as [MoonPhaseName, Record<string, Tag[]>][]) {
    const next = { ...rows }
    const list = next[from]
    delete next[from]
    if (to && list) next[to] = [...(next[to] ?? []), ...list]
    out[phase] = next
  }
  return out
}

/**
 * Painel da Lua: a cor de cada fase (escolhida uma vez; depois vira uma bolinha que abre ao tocar) e, para a
 * fase escolhida, etiquetas em categorias que ela cria, renomeia, reordena e exclui. O signo da Lua vem sozinho.
 */
export function MoonPanel({ phase, date }: { phase: MoonPhaseName; date: Date }) {
  const { value: prefs, save } = useMoonPrefs()
  const [cur, setCur] = useState<MoonPhaseName>(phase)
  const [editing, setEditing] = useState<{ row: string; index: number; text: string; color: string | null } | null>(null)
  const [colorOpen, setColorOpen] = useState(false)
  const [rowMenu, setRowMenu] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<{ from: string | null; text: string } | null>(null)
  const sign = moonSign(date)
  const rows = prefs.rows ?? MOON_ROWS
  const tagsOf = (row: string): Tag[] => prefs.tags?.[cur]?.[row] ?? []
  const setRow = (row: string, list: Tag[]) => save({ tags: { ...prefs.tags, [cur]: { ...(prefs.tags?.[cur] ?? {}), [row]: list } } })
  const color = phaseColor(prefs, cur)
  const chosen = !!prefs.colors?.[cur]
  const showColor = !chosen || colorOpen

  const finishRename = () => {
    if (!renaming) return
    const text = renaming.text.trim()
    setRenaming(null)
    if (!text || (renaming.from !== text && rows.includes(text))) return
    if (renaming.from === null) save({ rows: [...rows, text] })
    else if (renaming.from !== text) save({ rows: rows.map((r) => (r === renaming.from ? text : r)), tags: moveRow(prefs.tags, renaming.from, text) })
  }
  const moveUp = (row: string, dir: -1 | 1) => {
    const i = rows.indexOf(row)
    const j = i + dir
    if (j < 0 || j >= rows.length) return
    const next = [...rows]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    save({ rows: next })
  }
  const remove = (row: string) => {
    const before = { rows, tags: prefs.tags }
    const count = Object.values(prefs.tags ?? {}).reduce((n, r) => n + (r?.[row]?.length ?? 0), 0)
    if (count && !window.confirm(`Excluir a categoria ${row} e as ${count} etiquetas dela em todas as fases?`)) return
    save({ rows: rows.filter((r) => r !== row), tags: moveRow(prefs.tags, row, null) })
    toast({ message: `Categoria ${row} excluída`, action: { label: 'Desfazer', onClick: () => save(before) } })
  }

  return (
    <section className="moon-panel" aria-label="Painel da Lua">
      <div className="moon-phases" role="radiogroup" aria-label="Fase da Lua">
        {PHASES.map((p) => (
          <button key={p.name} type="button" role="radio" aria-checked={cur === p.name} className="moon-phase-chip" style={{ '--c': phaseColor(prefs, p.name) } as React.CSSProperties} onClick={() => { setCur(p.name); setEditing(null); setColorOpen(false) }}>
            <MoonPhaseIcon phase={p.at} className="h-4 w-4" />
            {p.short}
            {p.name === phase && <span className="sr-only"> (hoje)</span>}
          </button>
        ))}
      </div>
      <div className="moon-head">
        <strong>{cur}</strong>
        {chosen && (
          <button type="button" className="moon-dot" style={{ background: color }} aria-expanded={colorOpen} aria-label={`Trocar a cor da fase ${cur}`} title="Trocar a cor" onClick={() => setColorOpen((o) => !o)} />
        )}
        <span className="moon-sign" title="Signo da Lua agora">
          <span aria-hidden>{sign.symbol}</span> Lua em {sign.name}
        </span>
      </div>
      {showColor && (
        <div className="flex flex-col gap-1.5">
          <span className="field-label">{chosen ? `Trocar a cor da fase ${cur}` : `Escolha a cor da fase ${cur}`}</span>
          <ColorField
            label={`Cor da fase ${cur}`}
            value={color}
            onChange={(c) => {
              save({ colors: { ...prefs.colors, [cur]: c ?? undefined } })
              setColorOpen(false)
            }}
          />
        </div>
      )}

      <dl className="moon-rows">
        {rows.map((row, ri) => {
          const list = tagsOf(row)
          return (
            <div key={row} className="moon-row">
              <dt>
                {renaming?.from === row ? (
                  <input className="input input-sm" aria-label={`Novo nome da categoria ${row}`} autoFocus value={renaming.text} maxLength={40} onChange={(e) => setRenaming({ ...renaming, text: e.target.value })} onBlur={finishRename} onKeyDown={(e) => { if (e.key === 'Enter') finishRename(); if (e.key === 'Escape') setRenaming(null) }} />
                ) : (
                  <span>{row}</span>
                )}
                <button type="button" className="moon-row-more" aria-label={`Opções da categoria ${row}`} aria-expanded={rowMenu === row} onClick={() => setRowMenu(rowMenu === row ? null : row)}>
                  <MoreHorizontal aria-hidden />
                </button>
              </dt>
              {rowMenu === row && (
                <dd className="moon-row-menu" role="group" aria-label={`Opções de ${row}`}>
                  <Button size="sm" variant="ghost" onClick={() => { setRenaming({ from: row, text: row }); setRowMenu(null) }}>Mudar o nome</Button>
                  <Button size="sm" variant="ghost" disabled={ri === 0} onClick={() => moveUp(row, -1)}>Subir</Button>
                  <Button size="sm" variant="ghost" disabled={ri === rows.length - 1} onClick={() => moveUp(row, 1)}>Descer</Button>
                  <Button size="sm" variant="ghost" className="text-danger" onClick={() => { setRowMenu(null); remove(row) }}>Excluir categoria</Button>
                </dd>
              )}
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
      </dl>
      {renaming?.from === null ? (
        <input className="input" aria-label="Nome da nova categoria" placeholder="Nome da categoria e Enter" autoFocus value={renaming.text} maxLength={40} onChange={(e) => setRenaming({ ...renaming, text: e.target.value })} onBlur={finishRename} onKeyDown={(e) => { if (e.key === 'Enter') finishRename(); if (e.key === 'Escape') setRenaming(null) }} />
      ) : (
        <Button size="sm" variant="secondary" className="self-start" onClick={() => setRenaming({ from: null, text: '' })}>
          <Plus aria-hidden /> Categoria
        </Button>
      )}
    </section>
  )
}
