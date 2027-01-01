import { useMemo, useState } from 'react'
import { Link2, X } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { PillGroup } from '@/design-system/components'
import { AUTO_KINDS, suggestLink, type AutoKind, type LinkOption } from '@/domain/habit-auto'
import { useModalities } from '../health/useModalities'

const EMPTY: never[] = []
const any = (...ks: AutoKind[]): LinkOption[] => ks.map((k) => ({ key: k, label: AUTO_KINDS[k], full: AUTO_KINDS[k] }))
const byName = (a: LinkOption, b: LinkOption) => a.label.localeCompare(b.label)

/** Tudo a que um hábito pode se ligar: as coisas gerais e as que ela cadastrou (modalidades, treinos, idiomas, rotina, hobbies). */
function useLinkOptions() {
  const mods = useModalities().list
  const sessions = useCollection('fit_sessions').data ?? EMPTY
  const groups = useCollection('study_groups').data ?? EMPTY
  const blocks = useCollection('routine_blocks').data ?? EMPTY
  const hobbies = useCollection('hobbies').data ?? EMPTY
  return useMemo(() => {
    const live = <T extends { deletedAt?: string | null }>(l: T[]) => l.filter((x) => !x.deletedAt)
    return [
      { id: 'treino', label: 'Treino', items: [...any('treino'), ...mods.map((m) => ({ key: `treino:${m.id}`, label: m.name, full: `Treino de ${m.name}` })), ...live(sessions).filter((s) => !s.archived).map((s) => ({ key: `serie:${s.id}`, label: s.name, full: `Treino ${s.name}` })).sort(byName)] },
      { id: 'estudo', label: 'Estudo', items: [...any('estudo'), ...live(groups).filter((g) => !g.parentId && !g.hidden && g.area !== 'paises').map((g) => ({ key: `estudo:${g.id}`, label: g.name, full: `Estudar ${g.name}` })).sort(byName)] },
      { id: 'palavras', label: 'Ler e escrever', items: any('leitura', 'diario', 'terapeutico', 'poema') },
      { id: 'espiritual', label: 'Espiritual', items: any('espiritual', 'cartas', 'sonho') },
      { id: 'cuidados', label: 'Cuidados', items: any('refeicoes', 'remedios', 'beleza', 'casa') },
      { id: 'rotina', label: 'Rotina', items: live(blocks).filter((b) => !b.onlyDate).map((b) => ({ key: `rotina:${b.id}`, label: b.title, full: b.title })).sort(byName) },
      { id: 'hobby', label: 'Hobbies', items: [...any('hobby'), ...live(hobbies).map((h) => ({ key: `hobby:${h.id}`, label: h.name, full: h.name })).sort(byName)] },
    ].filter((g) => g.items.length)
  }, [mods, sessions, groups, blocks, hobbies])
}

/** “Marcar sozinho quando eu fizer”: escolhe uma ou mais coisas; qualquer uma delas marca o hábito no dia. */
export function HabitLinks({ name, value, onChange }: { name: string; value: string[]; onChange: (v: string[]) => void }) {
  const groups = useLinkOptions()
  const [tab, setTab] = useState<string | null>(null)
  const all = groups.flatMap((g) => g.items)
  const open = groups.find((g) => g.id === tab)
  const hint = value.length ? null : suggestLink(name, all)
  const toggle = (k: string) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k])
  return (
    <div className="field hab-links" role="group" aria-label="Marcar sozinho quando eu fizer">
      <span className="field-label">Marcar sozinho quando eu fizer</span>
      {value.length > 0 && (
        <span className="hab-links-on">
          {value.map((k) => {
            const label = all.find((o) => o.key === k)?.full ?? 'Não existe mais'
            return (
              <button key={k} type="button" onClick={() => toggle(k)} aria-label={`Desligar de ${label}`}>
                <Link2 aria-hidden /> {label} <X aria-hidden />
              </button>
            )
          })}
        </span>
      )}
      {hint && (
        <button type="button" className="hab-links-hint" onClick={() => toggle(hint.key)}>
          <Link2 aria-hidden /> Ligar a “{hint.full}”
        </button>
      )}
      <PillGroup active={tab ?? ''} className="hab-links-tabs" role="group" aria-label="De que parte do app">
        {groups.map((g) => (
          <button key={g.id} type="button" className="chip" aria-pressed={tab === g.id} onClick={() => setTab(tab === g.id ? null : g.id)}>
            {g.label}
          </button>
        ))}
      </PillGroup>
      {open && (
        <div className="hab-links-box" role="group" aria-label={open.label}>
          {open.items.map((o) => (
            <button key={o.key} type="button" aria-pressed={value.includes(o.key)} onClick={() => toggle(o.key)}>
              {o.label}
            </button>
          ))}
        </div>
      )}
      <small>{value.length > 1 ? 'Qualquer uma delas marca o hábito no dia.' : value.length ? 'Quando você fizer, o hábito do dia é marcado na hora.' : 'Sem ligação, você marca na mão.'}</small>
    </div>
  )
}
