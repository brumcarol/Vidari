import { useEffect, useState, type CSSProperties } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Bell, BellRing } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection } from '@/data/hooks'
import { NOTICE_PREFS, type NoticePrefs } from '@/domain/notices'
import { usePreference } from '../prefs/usePreference'
import { pushState, testPush, turnOff, turnOn, type PushState } from './push'
import '../central/central.css'

const SAY: Record<PushState, string> = {
  local: 'Funciona com o app publicado e a sua conta aberta.',
  'sem-suporte': 'Este navegador não mostra avisos. No celular, use o Chrome (Android) ou o app instalado (iPhone).',
  instalar: 'No iPhone, os avisos só funcionam com o app na tela inicial. No Safari, toque em Compartilhar, depois em “Adicionar à Tela de Início”, e abra o Vidari por lá.',
  bloqueado: 'Os avisos do Vidari estão bloqueados neste aparelho. Libere nas configurações do navegador ou do celular e volte aqui.',
  desligado: 'Este aparelho ainda não recebe avisos.',
  ligado: 'Este aparelho recebe avisos, mesmo com o app fechado.',
}
type Key = 'meds' | 'events' | 'routine' | 'bills' | 'docs' | 'birthdays' | 'close' | 'habits'
const ROWS: [Key, string, string][] = [
  ['events', 'Compromissos', '30 minutos antes'],
  ['routine', 'Rotina e treinos', 'na hora de cada atividade com horário'],
  ['meds', 'Remédios', 'na hora de cada um, mesmo no silêncio'],
  ['bills', 'Contas', 'na véspera, no dia e se atrasar'],
  ['docs', 'Documentos e garantias', 'com a antecedência de cada um, e no dia'],
  ['birthdays', 'Aniversários', 'uma semana antes e no dia'],
  ['close', 'Fechar o dia', 'se faltar algo'],
  ['habits', 'Hábitos', 'só os que você escolher'],
]

/** Configurações › Avisos no celular (28/12). */
export function NoticesCard() {
  const qc = useQueryClient()
  const pref = usePreference<NoticePrefs>('avisos', NOTICE_PREFS)
  const p = { ...NOTICE_PREFS, ...pref.value }
  const habits = (useCollection('habits').data ?? []).filter((h) => !h.archived)
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const look = () => void pushState().then(setState).catch(() => setState('desligado'))
  useEffect(look, [])
  const run = async (job: () => Promise<void>) => {
    setBusy(true)
    try {
      await job()
    } catch (e) {
      toast({ message: e instanceof Error ? e.message : 'Não deu certo. Tente de novo.' })
    }
    setBusy(false)
    look()
    void qc.invalidateQueries({ queryKey: ['avisos-aparelhos'] })
  }
  return (
    <section className="vi-card cfg-card ce" aria-label="Avisos no celular" style={{ '--c': 'var(--v-brand)' } as CSSProperties}>
      <h2>Avisos no celular</h2>
      <p className="ce-sm flex items-start gap-2 pb-3">
        {state === 'ligado' ? <BellRing aria-hidden className="mt-0.5 h-4 w-4 flex-none" /> : <Bell aria-hidden className="mt-0.5 h-4 w-4 flex-none" />} {state ? SAY[state] : 'Olhando este aparelho…'}
      </p>
      {(state === 'desligado' || state === 'ligado') && (
        <div className="flex flex-wrap gap-2 pb-3">
          {state === 'desligado' ? (
            <Button size="sm" disabled={busy} onClick={() => void run(async () => {
              await turnOn()
              toast({ message: 'Avisos ligados neste aparelho.' })
            })}>
              {busy ? 'Ligando…' : 'Ligar neste aparelho'}
            </Button>
          ) : (
            <>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => void run(async () => void toast({ message: (await testPush()) ? 'Mandei um aviso de teste.' : 'O teste não chegou a nenhum aparelho. Desligue e ligue de novo.' }))}>
                Mandar um teste
              </Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run(turnOff)}>
                Desligar neste aparelho
              </Button>
            </>
          )}
        </div>
      )}
      <ul className="ce-li">
        {ROWS.map(([k, label, sub]) => (
          <li key={k}>
            <div className="ce-sw flex-1">
              <span className="ce-t">
                <b>{label}</b>
                <small>{sub}</small>
              </span>
              {k !== 'events' && k !== 'routine' && k !== 'meds' && <input type="time" className="ce-time" aria-label={`Hora de ${label}`} value={p[k].time} onChange={(e) => e.target.value && pref.save({ [k]: { ...p[k], time: e.target.value } })} />}
              <button type="button" role="switch" className="toggle" aria-checked={p[k].on} aria-label={label} onClick={() => pref.save({ [k]: { ...p[k], on: !p[k].on } })} />
              {k === 'meds' && p.meds.on && (
                <button type="button" className="chip chip-sm" aria-pressed={p.meds.name} onClick={() => pref.save({ meds: { ...p.meds, name: !p.meds.name } })}>
                  Mostrar o nome e a dose
                </button>
              )}
              {k === 'habits' && p.habits.on && (
                <div className="flex w-full flex-wrap gap-1.5" role="group" aria-label="Quais hábitos">
                  {habits.map((h) => (
                    <button key={h.id} type="button" className="chip chip-sm" aria-pressed={p.habits.ids.includes(h.id)} onClick={() => pref.save({ habits: { ...p.habits, ids: p.habits.ids.includes(h.id) ? p.habits.ids.filter((x) => x !== h.id) : [...p.habits.ids, h.id] } })}>
                      {h.name}
                    </button>
                  ))}
                  {!habits.length && <span className="ce-sm">Crie um hábito primeiro.</span>}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className="ce-sw pt-3">
        <span className="ce-t">
          <b>Silêncio</b>
          <small>nada toca neste horário</small>
        </span>
        <span className="inline-flex flex-none items-center gap-1.5">
          <input type="time" className="ce-time" aria-label="Silêncio começa" value={p.quiet.from} onChange={(e) => e.target.value && pref.save({ quiet: { ...p.quiet, from: e.target.value } })} />
          <span className="ce-sm">às</span>
          <input type="time" className="ce-time" aria-label="Silêncio termina" value={p.quiet.to} onChange={(e) => e.target.value && pref.save({ quiet: { ...p.quiet, to: e.target.value } })} />
        </span>
      </div>
      <p className="ce-sm pt-3">Diário, Espiritualidade e Saúde nunca mostram o assunto na tela bloqueada, menos o nome do remédio, se você deixar. Abra o app de vez em quando: é ele que prepara os avisos dos próximos 30 dias.</p>
    </section>
  )
}
