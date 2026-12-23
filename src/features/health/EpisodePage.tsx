import { useState, type CSSProperties } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Stethoscope, AlertTriangle, Pencil } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useUpdate } from '@/data/hooks'
import { EPISODE_IMPACT_LABELS, MED_EFFECT_LABELS } from '@/domain/entities'
import { changesOf, episodeCost, episodeDays, fieldText, intensityCurve, medDays, previousEpisode, whatHelped } from '@/domain/occurrences'
import { dateShort, formatCurrency, todayISO } from '@/lib/format'
import { ItemBadge, ItemBody, ItemHero, ItemPage, Panel, Props, useGoBack } from '../item/ItemShell'
import { useInPeek } from '../item/peek'
import { LinksPanel } from '../links/LinksPanel'
import { Curve, DayTracker, Timeline } from './OccurrenceNow'
import { EpisodeDialog, useOccurrences } from './OccurrencesPage'

const days = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`

/**
 * O episódio de uma ocorrência (22/12, prévia aprovada): tocar no cartão abre a paginazinha; “Abrir página ›”
 * leva para esta página grande, com a curva, o dia a dia, os remédios e as ligações. Editar é um botão.
 */
export function EpisodePage({ id }: { id: string }) {
  const navigate = useNavigate()
  const peek = useInPeek()
  const { situations, episodes, amountOf, loading } = useOccurrences()
  const update = useUpdate('health_episodes')
  const [editing, setEditing] = useState(false)
  const ep = episodes.find((e) => e.id === id)
  const sit = ep ? situations.find((s) => s.id === ep.situationId) : undefined
  const goBack = useGoBack(() => navigate({ to: '/pilares/saude/ocorrencias', search: sit ? { id: sit.id } : {} } as never))
  if (!ep || !sit)
    return (
      <ItemPage color="var(--v-pillar-saude)" label="Não encontrado">
        <ItemHero back={{ label: 'Voltar', onClick: goBack }} kind="Episódio" title={loading ? 'Carregando…' : 'Não encontrado'} subtitle={loading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Sistema.'} />
      </ItemPage>
    )
  const today = todayISO()
  const d = episodeDays(ep, today)
  const curve = intensityCurve(ep)
  const range = curve.length > 1 ? `${curve[0]!.value} → ${curve[curve.length - 1]!.value}` : curve.length ? String(curve[0]!.value) : null
  const helped = whatHelped(ep)
  const cost = episodeCost(ep, amountOf)
  const prev = previousEpisode(episodes, ep)
  const color = sit.color ?? 'var(--v-pillar-saude)'
  const title = `${dateShort(ep.startDate)}${ep.endDate ? ` a ${dateShort(ep.endDate)}` : ''}`
  const status = d.ongoing ? `em andamento · dia ${d.days}` : days(d.days)
  const finish = () => {
    if (!window.confirm(`Marcar que o episódio de ${sit.name} acabou hoje (${dateShort(today)})?`)) return
    update.mutate({ id: ep.id, patch: { endDate: today } })
    toast({ message: `Episódio encerrado: ${days(d.days)}.` })
  }
  const extras = sit.fields.map((f) => ({ k: f.label, v: fieldText(f, ep.extra[f.id]) }))
  return (
    <ItemPage color={color} label={`Episódio de ${sit.name}: ${title}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: goBack }}
        kind={`Episódio · ${sit.name}`}
        title={title}
        subtitle={status}
        media={<ItemBadge><Stethoscope /></ItemBadge>}
        facts={[
          { k: 'Duração', v: status },
          { k: 'Intensidade', v: range ?? '—' },
          { k: 'Impacto', v: ep.impact ? EPISODE_IMPACT_LABELS[ep.impact] : '—' },
          { k: 'Gasto', v: formatCurrency(cost) },
        ]}
        peekInfo={{
          caps: (
            <>
              {range && <span className="occ-st is-soft">intensidade {range}</span>}
              {ep.impact && <span className="occ-st is-soft">{EPISODE_IMPACT_LABELS[ep.impact].toLowerCase()}</span>}
            </>
          ),
          facts: [
            { k: 'O que usei', v: ep.meds.map((m) => m.name).join(', ') || null },
            { k: 'O que ajudou', v: helped.join(', ') || null },
            { k: 'Dias registrados', v: ep.evolution.length ? String(ep.evolution.length) : null },
            { k: 'Sintomas', v: ep.symptoms.join(', ') || null },
            { k: 'Gasto', v: cost ? formatCurrency(cost) : null },
          ],
          text: ep.notes,
        }}
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)} data-edit>
              <Pencil /> Editar
            </Button>
            {d.ongoing && (
              <Button size="sm" variant="secondary" onClick={finish}>
                Acabou
              </Button>
            )}
          </>
        }
      />
      {!peek && (
        <ItemBody
          main={
            <div className="contents" style={{ '--sc': color } as CSSProperties}>
              {ep.alerts.length > 0 && (
                <p className="occ-alert-line">
                  <AlertTriangle aria-hidden /> Sinais de alerta marcados: {ep.alerts.join(', ')}
                </p>
              )}
              {d.ongoing ? (
                <Panel title="Registrar o dia">
                  <DayTracker sit={sit} ep={ep} episodes={episodes} today={today} />
                </Panel>
              ) : (
                <>
                  <Panel title="Intensidade dia a dia">{curve.length ? <Curve ep={ep} prev={prev} name={sit.name} /> : <p className="m-0 text-sm text-muted">Sem intensidade anotada.</p>}</Panel>
                  <Panel title="Dia a dia">{ep.evolution.length ? <Timeline ep={ep} /> : <p className="m-0 text-sm text-muted">Nenhum dia registrado. Em “Editar”, dá para anotar a evolução.</p>}</Panel>
                </>
              )}
              {ep.meds.length > 0 && (
                <Panel title="Remédios e tratamentos">
                  <ul className="occ-meds-list">
                    {ep.meds.map((m) => (
                      <li key={m.id}>
                        <b>{m.name}</b>
                        <span className="text-sm text-muted">{[m.dose, medDays(m, ep, today) ? days(medDays(m, ep, today)!) : null, m.effect ? MED_EFFECT_LABELS[m.effect] : null, m.switchedTo ? `trocou por ${m.switchedTo}` : null].filter(Boolean).join(' · ')}</span>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
            </div>
          }
          side={
            <>
              <Panel title="Resumo">
                <Props
                  rows={[
                    { k: 'Começou', v: dateShort(ep.startDate) },
                    { k: 'Terminou', v: ep.endDate ? dateShort(ep.endDate) : 'em andamento' },
                    { k: 'Sintomas', v: ep.symptoms.join(', ') || null },
                    ...extras,
                    { k: 'O que ajudou', v: helped.join(', ') || null },
                    { k: 'Mudanças', v: changesOf(ep).join('; ') || null },
                    { k: 'Orientações', v: ep.guidance },
                    { k: 'Observações', v: ep.notes },
                    { k: 'Gasto', v: cost ? formatCurrency(cost) : null },
                  ]}
                />
              </Panel>
              <LinksPanel me={{ type: 'episodio', id: ep.id }} name={`o episódio de ${title}`} />
            </>
          }
        />
      )}
      <EpisodeDialog sit={sit} episodes={episodes} target={editing ? { ep } : null} amountOf={amountOf} onClose={() => setEditing(false)} />
    </ItemPage>
  )
}
