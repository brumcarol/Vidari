import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Dialog } from '@/design-system/components/Dialog'
import { DEFAULT_TOKENS } from '@/design-system/tokens/definitions'
import { useGlobalTokens } from '@/design-system/theme/decor'
import { useSaveAppearance } from '@/design-system/theme/hooks'
import { PRIORITY_LABELS, TASK_PRIORITIES, type TaskPriority } from '@/domain/entities'
import { PILLAR_KEYS, PILLARS } from '@/domain/pillars'
import { DISPLAY_STATUS_KEYS, STATUSES, STORED_STATUS_KEYS, type DisplayStatus } from '@/domain/statuses'
import { newId } from '@/lib/id'
import { usePreference } from '../prefs/usePreference'

/*
 * Opções dos botões de Status, Prioridade e Pilar (07/12, opção 5A).
 * Fica numa preferência (sem mudar o banco):
 * - nomes novos das opções do app (as do app só mudam nome e cor; não dá para excluir);
 * - opções criadas por ela, cada uma "conta como" uma do app (ex.: "Esperando resposta" conta como Pausado),
 *   para que filtros, ordem e atraso continuem certos;
 * - qual opção criada cada tarefa usa.
 * As cores de status e pilar são as mesmas da Aparência (tokens); as de prioridade ficam aqui.
 */

export type OptKind = 'status' | 'priority' | 'pillar'
export type CustomOpt = { id: string; label: string; color: string; base: string }
export type TaskOptions = {
  labels: Record<string, string>
  prioColors: Record<string, string>
  customStatus: CustomOpt[]
  customPrio: CustomOpt[]
  picks: Record<string, { status?: string; priority?: string }>
}

export const TASK_OPTIONS_KEY = 'opcoes:tarefa'
const EMPTY: TaskOptions = { labels: {}, prioColors: {}, customStatus: [], customPrio: [], picks: {} }

export const PRIO_DEFAULT_COLORS: Record<TaskPriority, string> = { alta: '#a3122e', media: '#c0703f', baixa: '#8a8698' }

// os nomes originais, para voltar ao padrão quando ela apaga o nome novo
const ORIGINAL = {
  status: Object.fromEntries(DISPLAY_STATUS_KEYS.map((k) => [k, STATUSES[k].label])) as Record<DisplayStatus, string>,
  priority: { ...PRIORITY_LABELS },
  pillar: Object.fromEntries(PILLAR_KEYS.map((k) => [k, PILLARS[k].name])) as Record<string, string>,
}

export function useTaskOptions() {
  return usePreference<TaskOptions>(TASK_OPTIONS_KEY, EMPTY)
}

/** Nome de "Atrasado" nos botões das tarefas (no feminino, como "tarefa atrasada"). */
export const lateLabel = (o: TaskOptions) => o.labels['status.atrasado'] ?? 'Atrasada'

/**
 * Aplica os nomes novos no app todo e as cores das prioridades. Fica no esqueleto do app.
 * Os nomes ficam nas listas do próprio app (STATUSES, PRIORITY_LABELS, PILLARS), então tudo que mostra o nome usa o novo.
 */
export function TaskOptionsApplier() {
  const { value } = useTaskOptions()
  for (const k of DISPLAY_STATUS_KEYS) STATUSES[k].label = value.labels[`status.${k}`] || ORIGINAL.status[k]
  for (const k of TASK_PRIORITIES) PRIORITY_LABELS[k] = value.labels[`priority.${k}`] || ORIGINAL.priority[k]
  for (const k of PILLAR_KEYS) PILLARS[k].name = value.labels[`pillar.${k}`] || ORIGINAL.pillar[k]!
  const colors = JSON.stringify(value.prioColors)
  useEffect(() => {
    const root = document.documentElement.style
    const c = JSON.parse(colors) as Record<string, string>
    for (const k of TASK_PRIORITIES) {
      if (c[k]) root.setProperty(`--v-prio-${k}`, c[k])
      else root.removeProperty(`--v-prio-${k}`)
    }
  }, [colors])
  return null
}

/** Opção criada que a tarefa usa, se ainda valer (a tarefa continua no status/prioridade de base dela). */
export function pickedOption(o: TaskOptions, kind: 'status' | 'priority', taskId: string, current: string | null | undefined): CustomOpt | null {
  const id = o.picks[taskId]?.[kind]
  if (!id || !current) return null
  const opt = (kind === 'status' ? o.customStatus : o.customPrio).find((c) => c.id === id)
  return opt && opt.base === current ? opt : null
}

type Row = { key: string; label: string; original: string; color: string; custom?: CustomOpt }

const TITLES: Record<OptKind, string> = { status: 'Opções de Status', priority: 'Opções de Prioridade', pillar: 'Pilares' }

/** Janela "Editar opções…": muda nome e cor, cria e exclui. As do app só mudam nome e cor. */
export function OptionsDialog({ kind, open, onOpenChange }: { kind: OptKind; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { value, save } = useTaskOptions()
  const tokens = useGlobalTokens()
  const saveAppearance = useSaveAppearance()
  const tokenColor = (key: string) => tokens[key] ?? DEFAULT_TOKENS[key] ?? '#888888'

  const builtIn: Row[] =
    kind === 'status'
      ? DISPLAY_STATUS_KEYS.map((k) => ({ key: k, label: value.labels[`status.${k}`] ?? '', original: k === 'atrasado' ? 'Atrasada' : ORIGINAL.status[k], color: tokenColor(`status.${k}`) }))
      : kind === 'priority'
        ? TASK_PRIORITIES.map((k) => ({ key: k, label: value.labels[`priority.${k}`] ?? '', original: ORIGINAL.priority[k], color: value.prioColors[k] ?? PRIO_DEFAULT_COLORS[k] }))
        : PILLAR_KEYS.map((k) => ({ key: k, label: value.labels[`pillar.${k}`] ?? '', original: ORIGINAL.pillar[k]!, color: tokenColor(`pillar.${k}`) }))
  const customs = kind === 'status' ? value.customStatus : kind === 'priority' ? value.customPrio : []
  const listKey = kind === 'status' ? 'customStatus' : 'customPrio'
  const bases: { value: string; label: string }[] = kind === 'status' ? STORED_STATUS_KEYS.map((k) => ({ value: k, label: ORIGINAL.status[k] })) : TASK_PRIORITIES.map((k) => ({ value: k, label: ORIGINAL.priority[k] }))

  const rename = (key: string, label: string) => {
    const labels = { ...value.labels }
    if (label.trim()) labels[`${kind}.${key}`] = label.trim()
    else delete labels[`${kind}.${key}`]
    save({ labels })
  }
  const recolor = (key: string, color: string) => {
    if (kind === 'priority') save({ prioColors: { ...value.prioColors, [key]: color } })
    else saveAppearance({ [`${kind}.${key}`]: color }, { mode: 'global' }, 'replace')
  }
  const setCustom = (list: CustomOpt[]) => save({ [listKey]: list } as Partial<TaskOptions>)
  const editCustom = (id: string, patch: Partial<CustomOpt>) => setCustom(customs.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  const removeCustom = (c: CustomOpt) => {
    if (!window.confirm(`Excluir a opção “${c.label}”? As tarefas com ela voltam para “${bases.find((b) => b.value === c.base)?.label ?? c.base}”.`)) return
    const field = kind === 'status' ? 'status' : 'priority'
    const picks = Object.fromEntries(Object.entries(value.picks).map(([t, p]) => [t, p[field] === c.id ? { ...p, [field]: undefined } : p]))
    save({ [listKey]: customs.filter((x) => x.id !== c.id), picks } as Partial<TaskOptions>)
  }
  const [draft, setDraft] = useState({ label: '', color: '#6b8fd6', base: bases[0]?.value ?? '' })
  const add = () => {
    if (!draft.label.trim()) return
    setCustom([...customs, { id: newId(), label: draft.label.trim(), color: draft.color, base: draft.base }])
    setDraft((d) => ({ ...d, label: '' }))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={TITLES[kind]} description={kind === 'pillar' ? 'Os 5 pilares podem mudar de nome e cor.' : 'Mude o nome e a cor, crie e exclua. As marcadas “do app” só mudam de nome e cor.'}>
      <ul className="opt-list" aria-label={TITLES[kind]}>
        {builtIn.map((r) => (
          <li key={r.key} className="opt-row">
            <ColorDot label={`Cor de ${r.label || r.original}`} value={r.color} onChange={(c) => recolor(r.key, c)} />
            <NameInput key={r.label} label={`Nome de ${r.original}`} value={r.label} placeholder={r.original} onSave={(v) => rename(r.key, v)} />
            <span className="opt-lock" title="Opção do app: só muda nome e cor">do app</span>
          </li>
        ))}
        {customs.map((c) => (
          <li key={c.id} className="opt-row">
            <ColorDot label={`Cor de ${c.label}`} value={c.color} onChange={(color) => editCustom(c.id, { color })} />
            <NameInput key={c.label} label={`Nome de ${c.label}`} value={c.label} placeholder="Nome" onSave={(v) => v && editCustom(c.id, { label: v })} />
            <select className="select-sm" aria-label={`${c.label} conta como`} value={c.base} onChange={(e) => editCustom(c.id, { base: e.target.value })}>
              {bases.map((b) => (
                <option key={b.value} value={b.value}>
                  conta como {b.label}
                </option>
              ))}
            </select>
            <button type="button" className="icon-btn" aria-label={`Excluir ${c.label}`} onClick={() => removeCustom(c)}>
              <Trash2 className="h-4 w-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {kind !== 'pillar' && (
        <form
          className="opt-row opt-new"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <ColorDot label="Cor da nova opção" value={draft.color} onChange={(color) => setDraft((d) => ({ ...d, color }))} />
          <input className="input" aria-label="Nome da nova opção" placeholder="Nova opção" value={draft.label} onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))} />
          <select className="select-sm" aria-label="Nova opção conta como" value={draft.base} onChange={(e) => setDraft((d) => ({ ...d, base: e.target.value }))}>
            {bases.map((b) => (
              <option key={b.value} value={b.value}>
                conta como {b.label}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary btn-sm" disabled={!draft.label.trim()}>
            <Plus className="h-4 w-4" aria-hidden /> Criar
          </button>
        </form>
      )}
      {kind !== 'pillar' && <p className="mt-3 text-xs text-muted">“Conta como” diz em qual opção do app ela entra nos filtros, na ordem e no Kanban.</p>}
    </Dialog>
  )
}

function ColorDot({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  return (
    <label className="opt-color" style={{ background: value }} title="Trocar a cor">
      <input type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

/** Campo de nome que salva ao sair (ou no Enter). */
function NameInput({ label, value, placeholder, onSave }: { label: string; value: string; placeholder: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value)
  return (
    <input
      className="input"
      aria-label={label}
      placeholder={placeholder}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v.trim() !== value && onSave(v.trim())}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
      }}
    />
  )
}

