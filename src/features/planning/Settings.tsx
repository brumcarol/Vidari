import { useState } from 'react'
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import { monthName, shiftMonth } from '@/domain/favorites'
import { monthWindow, type PlanWhen } from '@/domain/planning'
import { allStages, groupLabel, STAGE_GROUPS, type StageDef, type StageGroup } from '@/domain/planning-stages'
import { dayMonth } from '@/lib/format'
import type { Planning } from './data'

const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const Switch = ({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) => <button type="button" className="pl-tg" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />

/** O roteiro (ordem, ligar e desligar, etapas dela) e os lembretes. */
export function PlanSettings({ plan }: { plan: Planning }) {
  const { prefs, savePrefs } = plan
  const [group, setGroup] = useState<StageGroup>('organizacao')
  const [name, setName] = useState('')
  const stages = allStages(prefs)
  const list = stages.filter((s) => s.group === group)
  const move = (i: number, step: -1 | 1) => {
    const next = [...list]
    ;[next[i], next[i + step]] = [next[i + step]!, next[i]!]
    savePrefs({ order: STAGE_GROUPS.flatMap((g) => (g === group ? next : stages.filter((s) => s.group === g)).map((s) => s.id)) })
  }
  const toggle = (s: StageDef, on: boolean) => savePrefs({ off: on ? prefs.off.filter((x) => x !== s.id) : [...prefs.off, s.id] })
  const month = shiftMonth(plan.d.today.slice(0, 7), 1)
  const win = monthWindow(month, prefs.before)
  return (
    <div className="pl-two">
      <section className="pl-pan" aria-label="O roteiro">
        <h3>O roteiro</h3>
        <div className="pl-subs" role="group" aria-label="Área do roteiro">
          {STAGE_GROUPS.map((g) => (
            <button type="button" key={g} aria-pressed={group === g} onClick={() => setGroup(g)}>
              {groupLabel(g)}
            </button>
          ))}
        </div>
        <ul className="pl-li">
          {list.map((s, i) => {
            const on = !prefs.off.includes(s.id)
            return (
              <li key={s.id} className={on ? undefined : 'is-off'}>
                <span className="pl-t">
                  <b>{s.name}</b>
                  <small>{on ? (s.own ? 'etapa sua' : (s.subs.filter((x) => x.page).map((x) => x.label).join(', ') || s.help)) : 'desligada'}</small>
                </span>
                <span className="pl-ac">
                  <button type="button" className="pl-ic" aria-label={`Subir ${s.name}`} disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp aria-hidden />
                  </button>
                  <button type="button" className="pl-ic" aria-label={`Descer ${s.name}`} disabled={i === list.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown aria-hidden />
                  </button>
                  <select className="pl-pk" aria-label={`Quando ${s.name} aparece`} value={s.when} onChange={(e) => savePrefs({ when: { ...prefs.when, [s.id]: e.target.value as PlanWhen } })}>
                    <option value="ambos">Mês e semana</option>
                    <option value="mes">Só no mês</option>
                    <option value="semana">Só na semana</option>
                  </select>
                  <Switch on={on} label={`Usar ${s.name}`} onChange={(v) => toggle(s, v)} />
                  {s.own && (
                    <button type="button" className="pl-ic" aria-label={`Excluir ${s.name}`} onClick={() => savePrefs({ own: prefs.own.filter((o) => o.id !== s.id) })}>
                      <Trash2 aria-hidden />
                    </button>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
        <form
          className="pl-add"
          onSubmit={(e) => {
            e.preventDefault()
            const t = name.trim()
            if (t) savePrefs({ own: [...prefs.own, { id: `sua-${crypto.randomUUID().slice(0, 8)}`, name: t, group }] })
            setName('')
          }}
        >
          <input className="input" aria-label="Etapa sua" placeholder={`Etapa sua em ${groupLabel(group)}`} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
          <button type="submit" className="pl-b">
            Pôr
          </button>
        </form>
        <p className="pl-sm">Página nova no app entra aqui sozinha. Os meses já concluídos não reabrem.</p>
      </section>
      <section className="pl-pan pl-cfg" aria-label="Lembretes">
        <h3>Lembretes</h3>
        <div>
          Planejar o próximo mês
          <Switch on={prefs.month} label="Planejar o próximo mês" onChange={(v) => savePrefs({ month: v })} />
        </div>
        <label>
          Começar quantos dias antes do último
          <select className="pl-pk" value={prefs.before} onChange={(e) => savePrefs({ before: Number(e.target.value) })}>
            {[0, 1, 2, 3, 4, 5, 7, 10].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <p className="pl-sm">
          Para {monthName(month)}, aparece de {dayMonth(win.from)} a {dayMonth(win.to)}.
        </p>
        <div>
          Revisar a próxima semana
          <Switch on={prefs.week} label="Revisar a próxima semana" onChange={(v) => savePrefs({ week: v })} />
        </div>
        <label>
          Dia
          <select className="pl-pk" value={prefs.weekday} onChange={(e) => savePrefs({ weekday: Number(e.target.value) })}>
            {WD.map((w, i) => (
              <option key={w} value={i}>
                {w}
              </option>
            ))}
          </select>
        </label>
        <label>
          Horário
          <input className="pl-pk" type="time" value={prefs.time} onChange={(e) => e.target.value && savePrefs({ time: e.target.value })} />
        </label>
      </section>
    </div>
  )
}
