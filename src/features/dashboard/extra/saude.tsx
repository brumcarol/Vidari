import { measureSeries, num, saturdayOf, trainingStats, weekStart } from '@/domain/health'
import { addDaysISO, dateShort, todayISO } from '@/lib/format'
import { NextList, TodayWorkouts } from '@/features/health/HealthHome'
import { useHealthData } from '@/features/health/parts'
import { XCard, XEmpty } from './shared'

/**
 * Blocos da Saúde na página inicial (17/12, regra D122). Só mostram o que ela cadastrou; sem metas automáticas.
 */

/** S1 · Próximas consultas (agendadas, da mais perto para a mais longe). */
export function ProximasConsultas() {
  const data = useHealthData()
  return (
    <XCard page="saude-medicos" title="Próximas consultas">
      <NextList data={data} max={5} />
    </XCard>
  )
}

/** S2 · Treinos de hoje, com “Iniciar”. */
export function TreinosHoje() {
  const data = useHealthData()
  return (
    <XCard page="saude-treinos" title="Treinos de hoje">
      <TodayWorkouts data={data} />
    </XCard>
  )
}

/** S3 · Progresso da semana: treinos feitos × planejados (domingo a sábado) e o registro de sábado. */
export function ProgressoSemana() {
  const data = useHealthData()
  const today = todayISO()
  const ws = weekStart(today)
  const st = trainingStats(data.sessions, data.logs, ws, addDaysISO(ws, 6))
  const sat = saturdayOf(today)
  const thisWeek = data.checkins.find((c) => c.date > addDaysISO(sat, -7) && c.date <= sat)
  const weights = measureSeries(data.checkins, 'peso', 'semana')
  const pct = st.planned ? Math.min(100, Math.round((st.done / st.planned) * 100)) : 0
  if (!st.planned && !st.done && !data.checkins.length)
    return (
      <XCard page="saude-progresso" title="Progresso da semana">
        <XEmpty>Monte o plano da semana em Treinos e faça o registro de sábado em Progresso.</XEmpty>
      </XCard>
    )
  return (
    <XCard page="saude-progresso" title="Progresso da semana">
      <div className="flex flex-col gap-2 text-sm">
        <span>
          Treinos: <b>{st.done}</b> de {st.planned} planejados
        </span>
        {st.planned > 0 && (
          <div className="run-rest-bar" role="img" aria-label={`${pct}% dos treinos planejados`}>
            <i style={{ width: `${pct}%` }} />
          </div>
        )}
        {st.minutes > 0 && <span className="text-muted">{st.minutes >= 60 ? `${Math.floor(st.minutes / 60)} h ${st.minutes % 60} min` : `${st.minutes} min`} treinando</span>}
        <span>{thisWeek ? 'Registro de sábado: feito' : `Registro de sábado: ${dateShort(sat)}`}</span>
        {weights.length > 0 && <span className="text-muted">Último peso: {num(weights[weights.length - 1]!.value)} kg</span>}
      </div>
    </XCard>
  )
}
