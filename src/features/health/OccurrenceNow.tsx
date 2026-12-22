import { useState, type CSSProperties } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { Button, Segmented, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useInsert, useUpdate } from '@/data/hooks'
import { EPISODE_CHANGES, EPISODE_TRENDS, type EpisodeChange, type EpisodeMed, type EpisodeNote, type EpisodeTrend, type HealthEpisode, type HealthSituation } from '@/domain/entities'
import { CHANGE_LABELS, CHANGE_SHORT, dayOfEpisode, episodeDays, intensityCurve, notesByDay, ongoingEpisode, paceVsLast, previousEpisode, TREND_LABELS, whatHelped } from '@/domain/occurrences'
import { dateShort } from '@/lib/format'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'

/**
 * Saúde › Ocorrências (22/12): o acompanhamento do dia a dia é o centro da página.
 * Sem episódio aberto: “Está acontecendo de novo” começa um hoje. Com episódio aberto: registrar o dia
 * (intensidade, comparado a ontem, se mudou remédio ou tratamento, um texto), a comparação com a última vez
 * no mesmo dia do episódio, a curva e a linha do tempo dos dias. O app só compara o que ela anotou.
 */

const days = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`
/** A cor da intensidade: verde (0) → amarelo → vermelho (10). */
export const intensityColor = (v: number) => `hsl(${Math.round(130 - v * 12.5)} 55% ${v >= 7 ? 44 : 46}%)`

export function NowPanel({ sit, episodes, today, onOpenEp, onPast }: { sit: HealthSituation; episodes: HealthEpisode[]; today: string; onOpenEp: (e: HealthEpisode) => void; onPast: () => void }) {
  const insert = useInsert('health_episodes')
  const update = useUpdate('health_episodes')
  const cur = ongoingEpisode(episodes, sit.id)
  const color = sit.color ?? 'var(--v-pillar-saude)'

  if (!cur) {
    const last = episodes.filter((e) => e.situationId === sit.id).sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
    const again = () => {
      insert.mutate({ situationId: sit.id, startDate: today, endDate: null, symptoms: [], evolution: [], meds: [], itemIds: [], extra: {}, alerts: [], photos: [] })
      toast({ message: `Episódio de ${sit.name} começado hoje. Registre como está.` })
    }
    return (
      <section className="occ-again" aria-label={`Acompanhar ${sit.name}`} style={{ '--sc': color } as CSSProperties}>
        <p className="m-0">
          {last ? (
            <>
              Última vez em {dateShort(last.startDate)}, durou {days(episodeDays(last, today).days)}.
            </>
          ) : (
            'Nenhum episódio anotado ainda.'
          )}{' '}
          Se voltou, toque no botão: o episódio começa hoje e os remédios da última vez aparecem para escolher.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={again}>Está acontecendo de novo</Button>
          <Button variant="secondary" onClick={onPast}>
            Registrar um episódio passado
          </Button>
        </div>
      </section>
    )
  }

  const d = episodeDays(cur, today)
  const finish = () => {
    if (!window.confirm(`Marcar que o episódio de ${sit.name} acabou hoje (${dateShort(today)})?`)) return
    update.mutate({ id: cur.id, patch: { endDate: today } })
    toast({ message: `Episódio encerrado: ${days(d.days)}.` })
  }
  return (
    <section className="occ-now" aria-label={`${sit.name}: em andamento`} style={{ '--sc': color } as CSSProperties}>
      <div className="occ-now-h">
        <h3>{sit.name}</h3>
        <span className="occ-now-pill">em andamento · dia {d.days}</span>
        <span className="text-sm text-muted">começou em {dateShort(cur.startDate)}</span>
        <span className="ml-auto flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => onOpenEp(cur)}>
            Ver o episódio inteiro
          </Button>
          <Button size="sm" variant="secondary" onClick={finish}>
            Acabou
          </Button>
        </span>
      </div>
      <DayTracker key={cur.id} sit={sit} ep={cur} episodes={episodes} today={today} />
    </section>
  )
}

type Draft = { date: string; intensity: number | null; trend: EpisodeTrend | ''; change: EpisodeChange | ''; changeWhat: string; text: string }
const draftOf = (ep: HealthEpisode, date: string): Draft => {
  const n = ep.evolution.find((x) => x.date === date)
  return { date, intensity: n?.intensity ?? null, trend: n?.trend ?? '', change: n?.change ?? '', changeWhat: n?.changeWhat ?? '', text: n?.text ?? '' }
}

export function DayTracker({ sit, ep, episodes, today }: { sit: HealthSituation; ep: HealthEpisode; episodes: HealthEpisode[]; today: string }) {
  const update = useUpdate('health_episodes')
  const [draft, setDraft] = useState<Draft>(() => draftOf(ep, today))
  const set = (p: Partial<Draft>) => setDraft((x) => ({ ...x, ...p }))
  const prev = previousEpisode(episodes, ep)
  const day = dayOfEpisode(ep, draft.date)
  const editing = draft.date !== today
  const isNew = !ep.evolution.some((n) => n.date === draft.date)
  // os remédios para escolher: os deste episódio e os da última vez
  const medNames = [...new Set([...ep.meds.map((m) => m.name), ...(prev?.meds ?? []).map((m) => m.name)])].slice(0, 12)

  const save = () => {
    if (draft.date < ep.startDate || draft.date > today) return toast({ message: 'Escolha um dia entre o começo do episódio e hoje.' })
    if (draft.intensity == null && !draft.trend && !draft.text.trim() && !draft.change) return toast({ message: 'Marque pelo menos a intensidade, se está melhor ou um texto.' })
    const old = ep.evolution.find((n) => n.date === draft.date)
    const what = draft.change ? draft.changeWhat.trim().slice(0, 200) || null : null
    const note: EpisodeNote = { id: old?.id ?? newId().slice(0, 8), date: draft.date, text: draft.text.trim(), intensity: draft.intensity, trend: draft.trend || null, change: draft.change || null, changeWhat: what }
    const evolution = [...ep.evolution.filter((n) => n.date !== draft.date), note]
    // “Comecei” um remédio que não está no episódio entra na lista; “Parei” um que está marca o fim
    let meds: EpisodeMed[] = ep.meds
    if (draft.change === 'comecei' && what && !ep.meds.some((m) => m.name.toLowerCase() === what.toLowerCase())) meds = [...ep.meds, { id: newId().slice(0, 8), name: what, start: draft.date }]
    if (draft.change === 'parei' && what) meds = ep.meds.map((m) => (m.name.toLowerCase() === what.toLowerCase() && !m.end ? { ...m, end: draft.date } : m))
    update.mutate({ id: ep.id, patch: { evolution, meds, ...(ep.intensity == null && draft.intensity != null && draft.date === ep.startDate ? { intensity: draft.intensity } : {}) } })
    toast({ message: old ? `Dia ${day} atualizado.` : `Dia ${day} registrado.` })
    if (editing) setDraft(draftOf({ ...ep, evolution }, today))
  }
  const removeNote = (n: EpisodeNote) => {
    if (!window.confirm(`Tirar o registro de ${dateShort(n.date)}?`)) return
    update.mutate({ id: ep.id, patch: { evolution: ep.evolution.filter((x) => x.id !== n.id) } })
    if (draft.date === n.date) setDraft({ ...draftOf({ ...ep, evolution: [] }, n.date) })
  }

  return (
    <>
      <div className="occ-now-grid">
        <div className="occ-today" role="group" aria-label="Registrar o dia">
          <div className="flex flex-wrap items-end gap-2">
            <h4 className="m-0 mr-auto">{editing ? `Dia ${day} (${dateShort(draft.date)})` : `Como está hoje (${dateShort(today)})?`}</h4>
            <TextField label="Dia" type="date" value={draft.date} min={ep.startDate} max={today} onChange={(e) => e.target.value && setDraft(draftOf(ep, e.target.value))} className="occ-today-date" />
          </div>
          <div className="occ-q">Intensidade</div>
          <div className="occ-scale" role="radiogroup" aria-label="Intensidade de 0 a 10">
            {Array.from({ length: 11 }, (_, v) => (
              <button key={v} type="button" role="radio" aria-checked={draft.intensity === v} className={cn(draft.intensity === v && 'is-on')} style={{ '--ic': intensityColor(v) } as CSSProperties} onClick={() => set({ intensity: draft.intensity === v ? null : v })}>
                {v}
              </button>
            ))}
          </div>
          <div className="occ-q">Comparado ao dia anterior</div>
          <Segmented label="Comparado ao dia anterior" value={draft.trend} onChange={(v) => set({ trend: v })} options={[{ value: '', label: '—' }, ...EPISODE_TRENDS.map((t) => ({ value: t, label: TREND_LABELS[t] }))]} />
          <div className="occ-q">Mudei alguma coisa?</div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mudei alguma coisa?">
            {EPISODE_CHANGES.map((c) => (
              <button key={c} type="button" className="chip" aria-pressed={draft.change === c} onClick={() => set({ change: draft.change === c ? '' : c })}>
                {CHANGE_LABELS[c]}
              </button>
            ))}
            <button type="button" className="chip" aria-pressed={!draft.change} onClick={() => set({ change: '', changeWhat: '' })}>
              Nada
            </button>
          </div>
          {draft.change && (
            <div className="flex flex-col gap-1.5">
              {medNames.length > 0 && (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Remédios deste episódio e da última vez">
                  {medNames.map((m) => (
                    <button key={m} type="button" className="chip chip-sm" aria-pressed={draft.changeWhat === m} onClick={() => set({ changeWhat: m })}>
                      {m}
                    </button>
                  ))}
                </div>
              )}
              <TextField label={draft.change === 'troquei' ? 'Troquei o quê (ex.: A por B)' : draft.change === 'outro' ? 'Qual tratamento' : 'Qual remédio'} value={draft.changeWhat} maxLength={200} onChange={(e) => set({ changeWhat: e.target.value })} />
            </div>
          )}
          <TextArea label="Como estou (opcional)" value={draft.text} maxLength={4000} rows={2} onChange={(e) => set({ text: e.target.value })} />
          <div className="flex flex-wrap justify-end gap-2">
            {editing && (
              <Button variant="ghost" onClick={() => setDraft(draftOf(ep, today))}>
                Voltar para hoje
              </Button>
            )}
            <Button onClick={save}>{isNew ? 'Salvar o dia' : 'Atualizar o dia'}</Button>
          </div>
        </div>
        <div className="occ-side">
          <LastTimeCompare ep={ep} prev={prev} day={day} />
          <Curve ep={ep} prev={prev} name={sit.name} />
        </div>
      </div>
      <Timeline ep={ep} onEdit={(n) => setDraft(draftOf(ep, n.date))} onRemove={removeNote} />
    </>
  )
}

/** “Melhorando mais rápido que da última vez”: no mesmo dia do episódio, com o que ajudou da outra vez. */
function LastTimeCompare({ ep, prev, day }: { ep: HealthEpisode; prev: HealthEpisode | null; day: number }) {
  if (!prev) return <p className="occ-cmp is-none">Na próxima vez, a comparação com este episódio aparece aqui, dia a dia.</p>
  const p = paceVsLast(ep, prev, day)
  const helped = whatHelped(prev)
  const title = !p ? null : p.pace === 'mais rapido' ? 'Melhorando mais rápido que da última vez.' : p.pace === 'mais devagar' ? 'Melhorando mais devagar que da última vez.' : 'Parecido com a última vez.'
  return (
    <div className={cn('occ-cmp', p?.pace === 'mais rapido' && 'is-up', p?.pace === 'mais devagar' && 'is-down')} role="status">
      {p ? (
        <>
          <b>{title}</b> No dia {day} da última vez ({dateShort(prev.startDate)}) a intensidade estava {p.before}; agora está {p.now}.
        </>
      ) : (
        <>Marque a intensidade para comparar com a última vez ({dateShort(prev.startDate)}), no mesmo dia do episódio.</>
      )}
      {helped.length > 0 && <span className="block">Da última vez, o que ajudou: {helped.join(', ')}.</span>}
    </div>
  )
}

/** A curva da intensidade por dia do episódio: agora × a última vez. */
export function Curve({ ep, prev, name }: { ep: HealthEpisode; prev: HealthEpisode | null; name: string }) {
  const now = intensityCurve(ep)
  const before = prev ? intensityCurve(prev) : []
  if (!now.length && !before.length) return null
  const maxDay = Math.max(3, ...now.map((p) => p.day), ...before.map((p) => p.day))
  const W = 320, H = 130, L = 22, R = 10, T = 10, B = 22
  const x = (d: number) => L + ((d - 1) / Math.max(1, maxDay - 1)) * (W - L - R)
  const y = (v: number) => T + (1 - v / 10) * (H - T - B)
  const line = (pts: { day: number; value: number }[]) => pts.map((p) => `${x(p.day)},${y(p.value)}`).join(' ')
  const ticks = maxDay <= 8 ? Array.from({ length: maxDay }, (_, i) => i + 1) : [1, Math.ceil(maxDay / 2), maxDay]
  return (
    <figure className="occ-curve" aria-label={`Intensidade por dia do episódio de ${name}`}>
      <figcaption>Intensidade por dia do episódio</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Agora: ${now.map((p) => `dia ${p.day} ${p.value}`).join(', ') || 'sem intensidade'}${prev ? `. Última vez: ${before.map((p) => `dia ${p.day} ${p.value}`).join(', ')}` : ''}`}>
        {[0, 5, 10].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="occ-curve-grid" />
            <text x={2} y={y(v) + 3} className="occ-curve-t">
              {v}
            </text>
          </g>
        ))}
        {ticks.map((d) => (
          <text key={d} x={x(d)} y={H - 6} textAnchor="middle" className="occ-curve-t">
            {d === 1 ? 'dia 1' : d}
          </text>
        ))}
        {before.length > 1 && <polyline points={line(before)} className="occ-curve-prev" />}
        {before.map((p) => (
          <circle key={`b${p.day}`} cx={x(p.day)} cy={y(p.value)} r={3} className="occ-curve-prev-dot">
            <title>{`Última vez, dia ${p.day}: ${p.value}`}</title>
          </circle>
        ))}
        {now.length > 1 && <polyline points={line(now)} className="occ-curve-now" />}
        {now.map((p) => (
          <circle key={`n${p.day}`} cx={x(p.day)} cy={y(p.value)} r={4.5} className="occ-curve-now-dot">
            <title>{`Agora, dia ${p.day}: ${p.value}`}</title>
          </circle>
        ))}
      </svg>
      <div className="occ-curve-legend">
        <span>
          <i className="is-now" />
          agora
        </span>
        {prev && (
          <span>
            <i className="is-prev" />
            última vez ({dateShort(prev.startDate)})
          </span>
        )}
      </div>
    </figure>
  )
}

/** Os dias deste episódio, do mais novo para o mais velho; tocar no lápis carrega o dia para corrigir. */
export function Timeline({ ep, onEdit, onRemove }: { ep: HealthEpisode; onEdit?: (n: EpisodeNote) => void; onRemove?: (n: EpisodeNote) => void }) {
  const list = notesByDay(ep)
  if (!list.length) return null
  return (
    <ul className="occ-tl" aria-label="Os dias deste episódio">
      {list.map((n, i) => (
        <li key={n.id}>
          <span className="occ-tl-d">
            {dateShort(n.date)}
            <small>dia {n.day}</small>
          </span>
          <span className="occ-tl-n" style={{ '--ic': n.intensity != null ? intensityColor(n.intensity) : 'var(--v-line)' } as CSSProperties} aria-label={n.intensity != null ? `Intensidade ${n.intensity}` : 'Sem intensidade'}>
            {n.intensity ?? '–'}
          </span>
          <span className="occ-tl-txt">
            {n.text || <span className="text-muted">sem texto</span>}
            {n.change && <span className="occ-tl-chg">{`${CHANGE_SHORT[n.change]}${n.changeWhat ? `: ${n.changeWhat}` : ''}`}</span>}
          </span>
          <span className="occ-tl-acts">
            {n.trend ? <span className={cn('occ-trend', `is-${n.trend}`)}>{n.trend === 'melhor' ? '↑ melhor' : n.trend === 'pior' ? '↓ pior' : '= igual'}</span> : i === list.length - 1 ? <span className="occ-trend is-igual">primeiro registro</span> : null}
            {onEdit && (
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Corrigir o registro de ${dateShort(n.date)}`} onClick={() => onEdit(n)}>
                <Pencil aria-hidden />
              </button>
            )}
            {onRemove && (
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar o registro de ${dateShort(n.date)}`} onClick={() => onRemove(n)}>
                <Trash2 aria-hidden />
              </button>
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}
