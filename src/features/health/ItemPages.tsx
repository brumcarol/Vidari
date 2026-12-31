import { howToDo, movementOf } from '@/domain/movement/library'
import { MoveStage, MoveStill, MuscleLine } from './MoveStage'
import { useState, type CSSProperties } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Dumbbell, ExternalLink, Heart, MessageCircle, Pencil, Phone, Play, Plus, Stethoscope, X } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useInsert, useUpdate } from '@/data/hooks'
import type { HealthStatus } from '@/domain/entities'
import { HEALTH_STATUSES } from '@/domain/entities'
import { exerciseEvolution, HEALTH_KIND_LABELS, HEALTH_STATUS_LABELS, healthGroup, modalityColor, num, prescription, prescriptionLabel, restLabel, sortHealthItems, totalPaid, WEEKDAY_ABBR } from '@/domain/health'
import { dateShort, dateWithWeekday, formatCurrency, relativeDay, todayISO, formatHM } from '@/lib/format'
import { ExpenseButton } from '../links/ExpenseButton'
import { LinksPanel, SpentHere } from '../links/LinksPanel'
import { Empty, ItemBadge, ItemBody, ItemHero, ItemPage, Panel, Props, useGoBack } from '../item/ItemShell'
import { useOpenItem } from '../item/useOpenItem'
import { ItemsList, since } from './DoctorsPage'
import { afterDone, ExerciseDialog, HealthItemDialog, ProDialog, SessionDialog } from './dialogs'
import { FilesView, HEALTH_COLOR, MediaGallery, MediaView, NoDemo, StatusPill, useHealthData } from './parts'
import { loadRun, startExercise, startWorkout } from './runStore'
import { ChartBox, LinesChart } from '../finance/charts'
import { AddToSeriesDialog, DayChips, ExercisesPickerDialog, ItemRxDialog, useSessionItems } from './series'

function NotFound({ kind, loading, back }: { kind: string; loading: boolean; back: () => void }) {
  return (
    <ItemPage color={HEALTH_COLOR} label="Não encontrado">
      <ItemHero back={{ label: 'Voltar', onClick: back }} kind={kind} title={loading ? 'Carregando…' : 'Não encontrado'} subtitle={loading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Configurações.'} />
    </ItemPage>
  )
}

const Multiline = ({ text }: { text: string | null | undefined }) => (text ? <p className="m-0 whitespace-pre-line">{text}</p> : null)

/* ================= Exercício ================= */

export function ExercisePage({ id }: { id: string }) {
  const navigate = useNavigate()
  const data = useHealthData()
  const openItem = useOpenItem()
  const update = useUpdate('fit_exercises')
  const goBack = useGoBack(() => navigate({ to: '/corpo/treinos' } as never))
  const [editing, setEditing] = useState(false)
  const [toSeries, setToSeries] = useState(false)
  const ex = data.exercises.find((e) => e.id === id)
  if (!ex) return <NotFound kind="Exercício" loading={data.loading} back={goBack} />
  const rx = prescription({ id: 'x', exerciseId: ex.id }, ex)
  const inSessions = data.sessions.filter((s) => s.items.some((it) => it.exerciseId === ex.id))
  const evo = exerciseEvolution(data.logs, ex.id)
  const lastLoad = [...evo].reverse().find((p) => p.load !== null)
  const color = modalityColor(ex.modality)
  const move = movementOf(ex)
  const todo = howToDo(ex)
  const how = (
    <div className="flex flex-col gap-2 text-sm">
      {ex.startPosition && (
        <p className="m-0">
          <b>Posição inicial:</b> {ex.startPosition}
        </p>
      )}
      {todo.steps.length > 0 && (
        <ol className="run-steps">
          {todo.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      )}
      {todo.care && (
        <p className="m-0">
          <b>Cuidados:</b> {todo.care}
        </p>
      )}
    </div>
  )
  return (
    <ItemPage color={color} label={`Exercício: ${ex.name}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: goBack }}
        kind={['Exercício', ex.modality, ex.region].filter(Boolean).join(' · ')}
        title={ex.name}
        subtitle={ex.objective ?? undefined}
        media={ex.media[0] ? <MediaView media={ex.media[0]} className="item-hero-photo" /> : move ? <MoveStill m={move} className="item-hero-photo" /> : <ItemBadge><Dumbbell /></ItemBadge>}
        facts={[
          { k: 'Prescrição', v: prescriptionLabel(rx) || '—' },
          ...(ex.distance ? [{ k: 'Distância', v: ex.distance }] : []),
          { k: 'Em treinos', v: String(inSessions.length) },
          ...(lastLoad ? [{ k: 'Última carga', v: `${num(lastLoad.load!)} (${dateShort(lastLoad.date)})` }] : []),
        ]}
        peekInfo={{
          caps: (
            <>
              {!ex.media.length && !move && <span className="cap">sem demonstração</span>}
              {ex.favorite && <span className="cap" aria-label="favorito">♥</span>}
            </>
          ),
          facts: [
            { k: 'Prescrição', v: prescriptionLabel(rx) || null },
            { k: 'Grupo ou região', v: ex.region },
            { k: 'Em treinos', v: inSessions.length ? inSessions.map((s) => s.name).join(', ') : null },
          ],
          text: ex.description,
          extra: ex.startPosition || todo.steps.length || todo.care ? <div className="ph-how">{move && !ex.media.length && <MoveStage m={move} caption={false} className="mv-peek" />}{how}</div> : null,
        }}
        actions={
          <>
            <Button size="sm" onClick={() => setToSeries(true)}>
              <Plus /> Pôr num treino
            </Button>
            <Button size="sm" variant="secondary" onClick={() => startExercise(ex.id)}>
              <Play /> Fazer só este agora
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)} data-edit>
              <Pencil /> Editar
            </Button>
            <Button size="sm" variant="ghost" aria-pressed={ex.favorite} aria-label={ex.favorite ? `Tirar ${ex.name} dos favoritos` : `Favoritar ${ex.name}`} onClick={() => update.mutate({ id: ex.id, patch: { favorite: !ex.favorite } })}>
              <Heart fill={ex.favorite ? 'currentColor' : 'none'} />
            </Button>
          </>
        }
      />
      <ItemBody
        main={
          <>
            <Panel title="Demonstração">
              {move && (
                <div className="mv-page">
                  <MoveStage m={move} />
                  <MuscleLine m={move} />
                </div>
              )}
              {(ex.media.length > 0 || !move) && <MediaGallery media={ex.media} className="item-gallery" />}
            </Panel>
            <Panel title="Como executar">
              {ex.startPosition || todo.steps.length || todo.care ? how : <Empty>Ainda sem explicação. Em “Editar”, escreva a posição inicial, o passo a passo e os cuidados.</Empty>}
            </Panel>
            {(ex.description || ex.adaptations || ex.notes) && (
              <Panel title="Sobre">
                <Props
                  rows={[
                    { k: 'Descrição', v: <Multiline text={ex.description} /> },
                    { k: 'Minhas adaptações', v: <Multiline text={ex.adaptations} /> },
                    { k: 'Observações', v: <Multiline text={ex.notes} /> },
                  ].filter((r) => r.v.props.text)}
                />
              </Panel>
            )}
            <Panel title="Evolução">
              {evo.length ? (
                <ExerciseChart evo={evo} />
              ) : (
                <Empty>Quando você fizer este exercício em “Iniciar treino” (ou em “Fazer só este agora”), as cargas e repetições aparecem aqui, num gráfico.</Empty>
              )}
            </Panel>
            {evo.length > 0 && (
              <Panel title="Histórico">
                <ul className="item-history">
                  {[...evo].reverse().slice(0, 30).map((p, i) => (
                    <li key={i}>
                      <b>{dateWithWeekday(p.date)}</b>
                      <span>{[`${p.sets} ${p.sets === 1 ? 'série' : 'séries'}`, p.reps ? `${p.reps} repetições` : null, p.load !== null ? `até ${num(p.load)}` : null].filter(Boolean).join(' · ')}</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </>
        }
        side={
          <>
            <Panel title="Nos treinos">
              {inSessions.length ? (
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {inSessions.map((s) => (
                    <li key={s.id}>
                      <button type="button" className="pend-title text-left" onClick={() => openItem('treino', s.id)}>
                        {s.name}
                      </button>
                      <small className="block text-muted">{prescriptionLabel(prescription(s.items.find((it) => it.exerciseId === ex.id)!, ex))}</small>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>Ainda não está em nenhum treino.</Empty>
              )}
            </Panel>
            <Panel title="Detalhes">
              <Props
                rows={[
                  { k: 'Modalidade', v: ex.modality },
                  { k: 'Grupo ou região', v: ex.region },
                  { k: 'Séries', v: ex.sets != null ? String(ex.sets) : null },
                  { k: 'Repetições', v: ex.reps },
                  { k: 'Carga', v: ex.load },
                  { k: 'Tempo', v: ex.duration },
                  { k: 'Distância', v: ex.distance },
                  { k: 'Descanso', v: ex.restSec ? restLabel(ex.restSec) : null },
                ]}
              />
            </Panel>
            <LinksPanel me={{ type: 'exercicio', id: ex.id }} name={ex.name} />
          </>
        }
      />
      <ExerciseDialog exercise={editing ? ex : null} draft={null} onOpenChange={(o) => !o && setEditing(false)} />
      <AddToSeriesDialog data={data} exercise={ex} open={toSeries} onClose={() => setToSeries(false)} />
    </ItemPage>
  )
}

/** O gráfico da evolução de um exercício: a maior carga em cada treino (ou o total de repetições, se não tem carga). */
function ExerciseChart({ evo }: { evo: { date: string; load: number | null; reps: number; sets: number }[] }) {
  const withLoad = evo.filter((p) => p.load !== null)
  const useLoad = withLoad.length > 0
  const pts = useLoad ? withLoad : evo
  const values = pts.map((p) => (useLoad ? p.load! : p.reps))
  const best = Math.max(...values)
  const fmt = (v: number) => num(v)
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-sm text-muted">
        Feito {evo.length} {evo.length === 1 ? 'vez' : 'vezes'} · último {dateShort(evo[evo.length - 1]!.date)} · {useLoad ? `maior carga: ${num(best)}` : `mais repetições num treino: ${num(best)}`}
      </p>
      <ChartBox title={useLoad ? 'Carga (a maior de cada treino)' : 'Repetições (total de cada treino)'} fmt={fmt} table={{ head: ['Dia', useLoad ? 'Carga' : 'Repetições'], rows: pts.map((p, i) => [dateShort(p.date), values[i]!]) }}>
        <LinesChart labels={pts.map((p) => dateShort(p.date))} series={[{ key: 'v', label: useLoad ? 'Carga' : 'Repetições', color: 'var(--v-pillar-saude, #d9a21b)', values }]} fmt={fmt} tick={fmt} zero={false} />
      </ChartBox>
    </div>
  )
}

/* ================= Série de treino ================= */

export function SessionPage({ id }: { id: string }) {
  const navigate = useNavigate()
  const data = useHealthData()
  const openItem = useOpenItem()
  const update = useUpdate('fit_sessions')
  const goBack = useGoBack(() => navigate({ to: '/corpo/treinos' } as never))
  const [editing, setEditing] = useState(false)
  const [picking, setPicking] = useState(false)
  const [rxOf, setRxOf] = useState<string | null>(null)
  const s = data.sessions.find((x) => x.id === id)
  const itemsApi = useSessionItems(s)
  if (!s) return <NotFound kind="Treino" loading={data.loading} back={goBack} />
  const logs = data.logs.filter((l) => l.sessionId === s.id)
  const habit = s.habitId ? data.habits.find((h) => h.id === s.habitId) : null
  const color = s.color ?? modalityColor(s.modality)
  const today = todayISO()
  const running = loadRun()?.sessionId === s.id
  const rows = s.items.map((it, i) => {
    const ex = data.exercises.find((e) => e.id === it.exerciseId)
    return { it, i, ex, rx: prescription(it, ex) }
  })
  return (
    <ItemPage color={color} label={`Treino: ${s.name}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: goBack }}
        kind={['Treino', s.modality, s.focus].filter(Boolean).join(' · ')}
        title={s.name}
        subtitle={s.objective ?? undefined}
        media={rows[0]?.ex?.media[0] ? <MediaView media={rows[0].ex.media[0]} className="item-hero-photo" /> : rows[0]?.ex && movementOf(rows[0].ex) ? <MoveStage m={movementOf(rows[0].ex)!} caption={false} bare className="item-hero-photo" /> : <ItemBadge><Dumbbell /></ItemBadge>}
        facts={[
          { k: 'Dias', v: s.weekdays.length ? s.weekdays.map((d) => WEEKDAY_ABBR[d]).join(' · ') : 'sem dia fixo' },
          { k: 'Quando', v: [s.period, s.time].filter(Boolean).join(' · ') || '—' },
          { k: 'Duração', v: s.durationMin ? `${s.durationMin} min` : '—' },
          { k: 'Feito', v: `${logs.length}×` },
        ]}
        peekInfo={{
          caps: <>{habit && <span className="cap">hábito: {habit.name}</span>}</>,
          facts: [
            { k: 'Dias', v: s.weekdays.length ? s.weekdays.map((d) => WEEKDAY_ABBR[d]).join(' · ') : null },
            { k: 'Quando', v: [s.period, s.time].filter(Boolean).join(' · ') || null },
            { k: 'Última vez', v: logs[0] ? dateShort(logs[0].date) : null },
          ],
          text: s.description,
          extra: (
            <div className="flex flex-col gap-2">
              {rows.length > 0 && (
                <ol className="ph-list">
                  {rows.map(({ it, ex, rx }) => (
                    <li key={it.id}>
                      <b>{ex?.name ?? 'Exercício excluído'}</b> <small className="text-muted">{[prescriptionLabel(rx), it.notes].filter(Boolean).join(' · ')}</small>
                    </li>
                  ))}
                </ol>
              )}
              <Button size="sm" variant="secondary" className="self-start" onClick={() => setPicking(true)}>
                <Plus /> Adicionar exercícios
              </Button>
            </div>
          ),
        }}
        actions={
          <>
            <Button size="sm" onClick={() => startWorkout(s.id, today)}>
              <Play /> {running ? 'Continuar treino' : 'Iniciar treino'}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)} data-edit>
              <Pencil /> Editar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => update.mutate({ id: s.id, patch: { archived: !s.archived } })}>
              {s.archived ? <ArchiveRestore /> : <Archive />} {s.archived ? 'Desarquivar' : 'Arquivar'}
            </Button>
          </>
        }
      >
        <div className="sess-days">
          <span className="sess-days-label">Repete toda semana em</span>
          <DayChips session={s} />
        </div>
      </ItemHero>
      <ItemBody
        main={
          <>
            <Panel title={`Exercícios (${rows.length})`} className="sess-panel">
              <div className="sess-panel-tools">
                <Button size="sm" onClick={() => setPicking(true)}>
                  <Plus /> Adicionar exercícios
                </Button>
                {rows.length > 1 && <small className="text-muted">Use as setas para mudar a ordem.</small>}
              </div>
              {rows.length ? (
                <ol className="sess-ex-list" aria-label="Exercícios do treino">
                  {rows.map(({ it, i, ex, rx }) => (
                    <li key={it.id} style={{ '--m': modalityColor(ex?.modality ?? s.modality) } as CSSProperties}>
                      <span className="fit-step-n">{i + 1}</span>
                      <div className="sess-ex">
                        <button type="button" className="sess-ex-open" onClick={() => ex && openItem('exercicio', ex.id)}>
                          {ex?.media[0] ? <MediaView media={ex.media[0]} className="sess-ex-media" /> : ex && movementOf(ex) ? <MoveStage m={movementOf(ex)!} caption={false} bare className="sess-ex-media mv-mini" /> : <NoDemo compact className="sess-ex-media fit-mini-nodemo" />}
                          <span className="min-w-0 flex-1 text-left">
                            <b className="block">{ex?.name ?? 'Exercício excluído'}</b>
                            {ex?.region && <small className="block text-muted">{ex.region}</small>}
                            {rx.notes && <small className="block text-muted">{rx.notes}</small>}
                          </span>
                        </button>
                        <button type="button" className="sess-rx" onClick={() => setRxOf(it.id)} aria-label={`Séries e repetições de ${ex?.name ?? 'exercício'}`}>
                          {prescriptionLabel(rx) || 'definir séries'} <Pencil className="h-3 w-3" aria-hidden />
                        </button>
                        <span className="sess-ex-tools">
                          <button type="button" className="icon-btn" aria-label={`Subir ${ex?.name ?? 'exercício'}`} disabled={i === 0} onClick={() => itemsApi.move(i, -1)}>
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" className="icon-btn" aria-label={`Descer ${ex?.name ?? 'exercício'}`} disabled={i === rows.length - 1} onClick={() => itemsApi.move(i, 1)}>
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" className="icon-btn" aria-label={`Tirar ${ex?.name ?? 'exercício'} deste treino`} onClick={() => itemsApi.remove(it.id)}>
                            <X className="h-4 w-4" />
                          </button>
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <Empty>Nenhum exercício ainda. Toque em “Adicionar exercícios” e escolha vários de uma vez (ou crie novos pelo nome).</Empty>
              )}
            </Panel>
            <Panel title="Histórico deste treino">
              {logs.length ? (
                <ul className="item-history">
                  {logs.slice(0, 30).map((l) => (
                    <li key={l.id}>
                      <b>{dateWithWeekday(l.date)}</b>
                      <span>{[l.seconds ? `${Math.round(l.seconds / 60)} min` : null, `${l.entries.filter((e) => e.done).length}/${l.entries.length} exercícios`, l.status === 'parcial' ? 'parcial' : null, l.feeling].filter(Boolean).join(' · ')}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>Ainda não foi feito. “Iniciar treino” guarda aqui o que você fez de verdade.</Empty>
              )}
            </Panel>
          </>
        }
        side={
          <>
            <Panel title="Detalhes">
              <Props
                rows={[
                  { k: 'Modalidade', v: s.modality },
                  { k: 'Foco do dia', v: s.focus },
                  { k: 'Objetivo', v: s.objective },
                  { k: 'Hábito ligado', v: habit ? habit.name : null },
                  { k: 'Descrição', v: <Multiline text={s.description} /> },
                  { k: 'Observações', v: <Multiline text={s.notes} /> },
                ].filter((r) => (typeof r.v === 'string' ? r.v : r.v && (r.v as { props?: { text?: string } }).props?.text))}
              />
              {!habit && <p className="m-0 text-xs text-muted">Sem hábito ligado. Em “Editar”, ligue um hábito (ou crie um a partir deste treino): terminar o treino marca o hábito no dia.</p>}
            </Panel>
            <LinksPanel me={{ type: 'treino', id: s.id }} name={s.name} />
          </>
        }
      />
      <SessionDialog data={data} session={editing ? s : null} draft={null} onOpenChange={(o) => !o && setEditing(false)} />
      <ExercisesPickerDialog data={data} open={picking} title={s.name} modality={s.modality} already={s.items.map((it) => it.exerciseId)} onAdd={itemsApi.add} onClose={() => setPicking(false)} />
      <ItemRxDialog item={s.items.find((it) => it.id === rxOf) ?? null} exercise={data.exercises.find((e) => e.id === s.items.find((it) => it.id === rxOf)?.exerciseId)} onSave={(patch) => rxOf && itemsApi.set(rxOf, patch)} onClose={() => setRxOf(null)} />
    </ItemPage>
  )
}

/* ================= Profissional ================= */

export function ProPage({ id }: { id: string }) {
  const navigate = useNavigate()
  const data = useHealthData()
  const goBack = useGoBack(() => navigate({ to: '/pilares/saude/medicos' } as never))
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const p = data.pros.find((x) => x.id === id)
  if (!p) return <NotFound kind="Profissional" loading={data.loading} back={goBack} />
  const spec = data.specialties.find((s) => s.key === p.specialty)
  const mine = data.items.filter((i) => i.proId === p.id)
  const today = todayISO()
  const open = sortHealthItems(mine.filter((i) => healthGroup(i.status) !== 'historico'), 'agendados')
  const done = sortHealthItems(mine.filter((i) => healthGroup(i.status) === 'historico'), 'historico')
  const last = done.find((i) => i.status === 'realizado' && i.date)
  const photo = p.files.find((f) => !/\.pdf$/i.test(f) && !f.startsWith('data:application/pdf'))
  const wa = p.whatsapp?.replace(/\D/g, '')
  const coverage = p.coverage === 'convenio' ? `Convênio${p.planName ? ` (${p.planName})` : ''}` : p.coverage === 'particular' ? 'Particular' : p.coverage === 'ambos' ? `Convênio${p.planName ? ` (${p.planName})` : ''} e particular` : null
  return (
    <ItemPage color={spec?.color ?? HEALTH_COLOR} label={`Profissional: ${p.name}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: goBack }}
        kind={[p.kind === 'clinica' ? 'Clínica' : 'Profissional', data.specsOf(p).map((k) => data.specialties.find((s) => s.key === k)?.name).filter(Boolean).join(', ')].filter(Boolean).join(' · ')}
        title={p.name}
        subtitle={[p.register, coverage].filter(Boolean).join(' · ') || undefined}
        media={photo ? <MediaView media={{ ref: photo, type: 'imagem' }} className="item-hero-photo" /> : <ItemBadge>{spec?.icon ? <span className="item-badge-emoji">{spec.icon}</span> : <Stethoscope />}</ItemBadge>}
        facts={[
          { k: 'Consulta', v: p.price != null ? formatCurrency(p.price) : '—' },
          { k: 'Última vez', v: last?.date ? since(last.date, today) : '—' },
          { k: 'Registros', v: String(mine.length) },
          ...(p.rating ? [{ k: 'Sua nota', v: '★'.repeat(p.rating) }] : []),
        ]}
        peekInfo={{
          caps: <>{coverage && <span className="cap">{coverage}</span>}</>,
          facts: [
            { k: 'Telefone', v: p.phone },
            { k: 'Endereço', v: p.address },
            { k: 'Atendimento', v: p.hours },
            { k: 'Consulta', v: p.price != null ? formatCurrency(p.price) : null },
            { k: 'Próximo', v: open[0]?.date ? `${open[0].name} · ${dateShort(open[0].date)}` : null },
          ],
          text: p.notes,
        }}
        actions={
          <>
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus /> Consulta ou exame
            </Button>
            {p.link && (
              <a className="btn btn-secondary btn-sm" href={p.link} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden /> Site / agendar
              </a>
            )}
            {p.phone && (
              <a className="btn btn-secondary btn-sm" href={`tel:${p.phone.replace(/[^\d+]/g, '')}`}>
                <Phone aria-hidden /> Ligar
              </a>
            )}
            {wa && (
              <a className="btn btn-secondary btn-sm" href={`https://wa.me/${wa.length <= 11 ? `55${wa}` : wa}`} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden /> WhatsApp
              </a>
            )}
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)} data-edit>
              <Pencil /> Editar
            </Button>
          </>
        }
      />
      <ItemBody
        main={
          <>
            <Panel title="Em aberto">{open.length ? <ItemsList data={data} group="agendados" items={open} /> : <Empty>Nada em aberto com este profissional.</Empty>}</Panel>
            <Panel title="Histórico">
              {done.length ? (
                <>
                  <ItemsList data={data} group="historico" items={done} />
                  <p className="m-0 mt-2 text-sm text-muted">Total pago: {formatCurrency(totalPaid(done))}</p>
                </>
              ) : (
                <Empty>As consultas realizadas com este profissional aparecem aqui.</Empty>
              )}
            </Panel>
          </>
        }
        side={
          <>
            <Panel title="Contato e atendimento">
              <Props
                rows={[
                  { k: 'Endereço', v: p.address },
                  { k: 'Telefone', v: p.phone },
                  { k: 'WhatsApp', v: p.whatsapp },
                  { k: 'E-mail', v: p.email ? <a href={`mailto:${p.email}`} className="text-brand">{p.email}</a> : null },
                  { k: 'Horários', v: p.hours },
                  { k: 'Atendimento', v: coverage },
                  { k: 'Consulta', v: p.price != null ? formatCurrency(p.price) : null },
                  { k: 'Registro', v: p.register },
                ]}
              />
              {p.notes && <Multiline text={p.notes} />}
            </Panel>
            <Panel title="Fotos e documentos">
              <FilesView files={p.files} empty={<Empty>Nenhum arquivo. Em “Editar”, adicione fotos e PDFs.</Empty>} />
            </Panel>
            <LinksPanel me={{ type: 'profissional', id: p.id }} name={p.name} />
          </>
        }
      />
      <ProDialog data={data} pro={editing ? p : null} draft={null} onOpenChange={(o) => !o && setEditing(false)} />
      <HealthItemDialog data={data} item={null} draft={adding ? { proId: p.id, specialty: p.specialty } : null} onOpenChange={(o) => !o && setAdding(false)} />
    </ItemPage>
  )
}

/* ================= Consulta, exame ou procedimento ================= */

export function HealthItemPage({ id }: { id: string }) {
  const navigate = useNavigate()
  const data = useHealthData()
  const openItem = useOpenItem()
  const update = useUpdate('health_items')
  const insert = useInsert('health_items')
  const goBack = useGoBack(() => navigate({ to: '/pilares/saude/medicos' } as never))
  const [editing, setEditing] = useState(false)
  const [returning, setReturning] = useState(false)
  const i = data.items.find((x) => x.id === id)
  if (!i) return <NotFound kind="Consulta" loading={data.loading} back={goBack} />
  const pro = data.pros.find((p) => p.id === i.proId)
  const spec = data.specialties.find((s) => s.key === i.specialty)
  const today = todayISO()
  const setStatus = (status: HealthStatus) => {
    const date = status === 'realizado' && !i.date ? today : i.date
    update.mutate({ id: i.id, patch: { status, date } })
    if (status === 'realizado' && i.status !== 'realizado') afterDone({ ...i, status, date }, data, insert.mutate)
  }
  const when = i.date ? `${dateWithWeekday(i.date)}${i.time ? ` às ${formatHM(i.time)}` : ''}${relativeDay(i.date, today) ? ` (${relativeDay(i.date, today)})` : ''}` : null
  return (
    <ItemPage color={spec?.color ?? HEALTH_COLOR} label={`${HEALTH_KIND_LABELS[i.kind]}: ${i.name}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: goBack }}
        kind={[HEALTH_KIND_LABELS[i.kind], spec?.name].filter(Boolean).join(' · ')}
        title={i.name}
        subtitle={[pro?.name, i.place].filter(Boolean).join(' · ') || undefined}
        media={<ItemBadge>{spec?.icon ? <span className="item-badge-emoji">{spec.icon}</span> : <Stethoscope />}</ItemBadge>}
        facts={[
          { k: 'Situação', v: <StatusPill status={i.status} /> },
          { k: i.status === 'realizado' ? 'Feito em' : 'Data', v: when ?? '—' },
          ...(i.deadline && healthGroup(i.status) === 'afazer' ? [{ k: 'Prazo', v: dateShort(i.deadline) }] : []),
          { k: i.paid != null ? 'Pago' : 'Estimado', v: i.paid != null ? formatCurrency(i.paid) : i.estimated != null ? formatCurrency(i.estimated) : '—' },
        ]}
        peekInfo={{
          facts: [
            { k: 'Data', v: when },
            { k: 'Prazo', v: i.deadline ? dateShort(i.deadline) : null },
            { k: 'Profissional', v: pro?.name },
            { k: 'Local', v: i.place },
            { k: 'Valor', v: i.paid != null ? `pago ${formatCurrency(i.paid)}` : i.estimated != null ? `~${formatCurrency(i.estimated)}` : null },
            { k: 'Preparo', v: i.prep },
            { k: 'Retorno', v: i.returnOn ? dateShort(i.returnOn) : null },
          ],
          text: i.description ?? i.reason,
        }}
        actions={
          <>
            <label className="health-status-select">
              <StatusPill status={i.status} />
              <select value={i.status} onChange={(e) => setStatus(e.target.value as HealthStatus)} aria-label="Mudar a situação">
                {HEALTH_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {HEALTH_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)} data-edit>
              <Pencil /> Editar
            </Button>
            {i.status === 'realizado' && (
              <Button size="sm" variant="secondary" onClick={() => setReturning(true)}>
                <Plus /> Retorno
              </Button>
            )}
            {i.status === 'realizado' && i.paid ? <ExpenseButton me={{ type: 'consulta', id: i.id }} kind="saude" description={[i.name, pro?.name ?? spec?.name].filter(Boolean).join(' · ')} amount={i.paid} date={i.date} /> : null}
          </>
        }
      />
      <ItemBody
        main={
          <>
            {(i.description || i.reason || i.prep || i.result) && (
              <Panel title="Motivo e preparo">
                <Props
                  rows={[
                    { k: 'Descrição', v: <Multiline text={i.description} /> },
                    { k: 'Motivo ou sintomas', v: <Multiline text={i.reason} /> },
                    { k: 'Preparo', v: <Multiline text={i.prep} /> },
                    { k: 'Resultado', v: <Multiline text={i.result} /> },
                  ].filter((r) => r.v.props.text)}
                />
              </Panel>
            )}
            <Panel title="Fotos e documentos">
              <FilesView files={i.files} empty={<Empty>Pedidos, laudos, receitas e resultados (foto ou PDF). Em “Editar”, adicione os arquivos.</Empty>} />
            </Panel>
          </>
        }
        side={
          <>
            <Panel title="Resumo">
              <Props
                rows={[
                  { k: 'Tipo', v: HEALTH_KIND_LABELS[i.kind] },
                  { k: 'Especialidade', v: spec ? `${spec.icon} ${spec.name}` : null },
                  {
                    k: 'Profissional',
                    v: pro ? (
                      <button type="button" className="pend-title text-left" onClick={() => openItem('profissional', pro.id)}>
                        {pro.name}
                      </button>
                    ) : null,
                  },
                  { k: 'Local', v: i.place },
                  { k: 'Pelo', v: i.coverage === 'convenio' ? 'Convênio' : i.coverage === 'particular' ? 'Particular' : null },
                  { k: 'Valor estimado', v: i.estimated != null ? formatCurrency(i.estimated) : null },
                  { k: 'Valor pago', v: i.paid != null ? formatCurrency(i.paid) : null },
                  { k: 'Retorno', v: i.returnOn ? dateShort(i.returnOn) : null },
                  { k: 'Repetir', v: i.repeatMonths ? `a cada ${i.repeatMonths} ${i.repeatMonths === 1 ? 'mês' : 'meses'}` : null },
                  { k: 'Observações', v: i.notes ? <Multiline text={i.notes} /> : null },
                ]}
              />
            </Panel>
            <SpentHere me={{ type: 'consulta', id: i.id }} />
            <LinksPanel me={{ type: 'consulta', id: i.id }} name={i.name} />
          </>
        }
      />
      <HealthItemDialog data={data} item={editing ? i : null} draft={null} onOpenChange={(o) => !o && setEditing(false)} />
      <HealthItemDialog data={data} item={null} draft={returning ? { returnOf: i, status: i.returnOn ? 'preciso_agendar' : 'preciso_agendar' } : null} onOpenChange={(o) => !o && setReturning(false)} />
    </ItemPage>
  )
}
