import { useMemo, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { HeartPulse } from 'lucide-react'
import { todayISO, weekdayOfISO } from '@/lib/format'
import { SubpageHub } from '../common/SubpageHub'
import { WEEKDAYS_SHORT } from '../journal/ui'
import { allProgress, chapterHref, dataList, lastJourney, useDiaryData } from './data'
import { emotionColor, strongestByDay } from './emotion'
import { ReflectionCard } from './EmotionalPage'
import { JourneyNow } from './JourneysPage'
import { DiaryLoading, DiaryPage } from './ui'

const EMOTIONAL = '/palavras/diario/emocional'

/** Diário terapêutico (23/12): a pergunta do dia, a jornada de agora e como ela tem se sentido. */
export function DiaryHome() {
  const data = useDiaryData()
  const today = todayISO()
  const list = useMemo(() => allProgress(data), [data])
  const last = lastJourney(data)
  const moods = useMemo(() => [...strongestByDay(data.entries.filter((e) => e.kind === 'emocao' && dataList(e, 'emotions').length > 0))].sort(([a], [b]) => a.localeCompare(b)).slice(-7), [data.entries])
  const count = (k: string) => data.entries.filter((e) => e.kind === k).length
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
  const hubInfo = {
    'diario-jornadas': `${list.filter((p) => p.status === 'andamento').length} em andamento · 20 jornadas`,
    'diario-emocional': plural(count('emocao'), 'registro', 'registros'),
    'diario-ferramentas': '5 ferramentas',
    'diario-evolucao': 'linha do tempo',
    'diario-revisoes': plural(count('revisao'), 'feita', 'feitas'),
    'diario-arquivo': 'busca, PDF e os seus dados',
  }
  return (
    <DiaryPage pageKey="diario" wide>
      <SubpageHub parent="diario" label="Partes do Diário terapêutico" info={hubInfo} />
      {data.error ? <DiaryLoading error={data.error} /> : null}
      <ReflectionCard entries={data.entries} closed />
      {last ? (
        <JourneyNow p={last} label="Você está em" />
      ) : (
        <section className="dt-now" aria-label="Por onde começar">
          <div>
            <small>Por onde começar</small>
            <Link to={'/palavras/diario/jornadas' as never} className="dt-now-t">
              Escolha uma jornada
            </Link>
            <p>São vinte. Dá para pausar, voltar e refazer quando quiser.</p>
          </div>
          <Link to={chapterHref('quem-sou-eu', 1) as never} className="btn btn-primary ml-auto">
            Começar por “Quem sou eu?”
          </Link>
        </section>
      )}
      <section className="dt-feel" aria-label="Como você tem se sentido">
        <div className="dt-feel-h">
          <h2>Como você está se sentindo?</h2>
          <Link to={EMOTIONAL as never} className="btn btn-primary">
            <HeartPulse aria-hidden /> Registrar hoje
          </Link>
        </div>
        {moods.length ? (
          <ul className="dt-ems">
            {moods.map(([day, m]) => (
              <li key={day}>
                <i aria-hidden style={{ '--ec': emotionColor(m.emotion) } as CSSProperties} />
                <b>{m.emotion}</b>
                <small>{day === today ? 'hoje' : `${WEEKDAYS_SHORT[weekdayOfISO(day)]}, ${Number(day.slice(8))}/${Number(day.slice(5, 7))}`}</small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-muted">As emoções que você registrar aparecem aqui, cada uma com a sua cor.</p>
        )}
      </section>
    </DiaryPage>
  )
}
