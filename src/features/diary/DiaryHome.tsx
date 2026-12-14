import { useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { todayISO } from '@/lib/format'
import { SubpageHub } from '../common/SubpageHub'
import { reflectionOf } from './content/reflections'
import { STEPS } from './content/types'
import { allProgress, chapterHref, lastJourney, useDiaryData, whenShort } from './data'
import { JourneyGrid } from './JourneysPage'
import { DiaryLoading, DiaryPage, ProgressBar } from './ui'

/** Diário terapêutico › Visão geral: retomar, a reflexão do dia, os números e as 20 jornadas. */
export function DiaryHome() {
  const data = useDiaryData()
  const today = todayISO()
  const list = useMemo(() => allProgress(data), [data])
  const last = lastJourney(data)
  const todays = data.entries.find((e) => e.kind === 'reflexao' && e.day === today)
  const reflection = todays ? { theme: { label: String(todays.title ?? '') }, q: String(todays.data?.q ?? '') } : reflectionOf(today)
  const count = (k: string) => data.entries.filter((e) => e.kind === k).length
  const chaptersDone = data.sessions.filter((s) => s.chapter > 0 && s.status === 'concluida').length
  const stats = [
    { n: list.filter((p) => p.status !== 'nao').length, label: 'jornadas iniciadas' },
    { n: list.filter((p) => p.status === 'concluida').length, label: 'jornadas concluídas' },
    { n: chaptersDone, label: 'capítulos concluídos' },
    { n: count('reflexao'), label: 'reflexões registradas' },
    { n: count('emocao'), label: 'check-ins emocionais' },
    { n: count('descoberta'), label: 'descobertas salvas' },
  ]
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
  const hubInfo = {
    'diario-jornadas': `${plural(list.filter((p) => p.status === 'andamento').length, 'em andamento', 'em andamento')} · 20 jornadas`,
    'diario-emocional': plural(count('emocao'), 'registro', 'registros'),
    'diario-ferramentas': '5 ferramentas',
    'diario-evolucao': 'linha do tempo',
    'diario-revisoes': plural(count('revisao'), 'feita', 'feitas'),
    'diario-arquivo': 'busca e PDF',
    'diario-privacidade': 'o que fica guardado',
  }
  return (
    <DiaryPage pageKey="diario" wide>
      <SubpageHub parent="diario" label="Partes do Diário terapêutico" info={hubInfo} />
      <p className="dt-intro">
        Um espaço só seu para se conhecer com calma: quem você é, de onde vem, o que sente e quem está se tornando. Aqui não há respostas certas, prazos ou notas. Escreva no seu ritmo, volte quando quiser e leve daqui só o que fizer sentido.
      </p>
      {data.error ? <DiaryLoading error={data.error} /> : null}

      <div className="dt-home-top">
        <section className="card dt-resume" aria-label="Retomar de onde parei">
          {last ? (
            <>
              <span className="dt-eyebrow">Retomar de onde parei</span>
              <b className="dt-resume-name">
                {last.meta.title} · Capítulo {last.next} · {last.meta.chapters[last.next - 1]}
              </b>
              <span className="text-sm text-muted">
                {last.rec?.lastChapter === last.next && last.rec?.lastStep != null ? `Etapa ${last.rec.lastStep + 1} de 6: ${STEPS[last.rec.lastStep]?.label ?? ''} · ` : ''}
                última atividade {whenShort(last.rec?.lastAt ?? last.rec?.startedAt)}
              </span>
              <ProgressBar pct={last.pct} label={`${last.done} de ${last.total} capítulos concluídos`} />
              <div className="flex flex-wrap items-center gap-3">
                <Link to={chapterHref(last.meta.key, last.next) as never} className="btn btn-primary">
                  Continuar minha jornada
                </Link>
                <span className="text-sm text-muted">
                  {last.done} de {last.total} capítulos concluídos
                </span>
              </div>
            </>
          ) : (
            <>
              <span className="dt-eyebrow">Por onde começar</span>
              <b className="dt-resume-name">Escolha uma jornada</b>
              <span className="text-sm text-muted">Cada jornada tem de 14 a 16 capítulos, e cada capítulo, 6 etapas. Você pode pausar, voltar e refazer quando quiser.</span>
              <div>
                <Link to={chapterHref('quem-sou-eu', 1) as never} className="btn btn-primary">
                  Começar por “Quem sou eu?”
                </Link>
              </div>
            </>
          )}
        </section>
        <section className="card dt-today" aria-label="Minha reflexão de hoje">
          <span className="dt-eyebrow">Minha reflexão de hoje · {reflection.theme.label.toLowerCase()}</span>
          <p className="dt-today-q">{reflection.q}</p>
          <span className="text-xs text-muted">{todays ? 'reflexão de hoje guardada' : 'uma pergunta por dia, independente das jornadas'}</span>
          <div className="mt-auto flex flex-wrap gap-2">
            <Link to={'/palavras/diario/emocional' as never} hash="reflexao" className="btn btn-primary">
              {todays ? 'Continuar a reflexão' : 'Responder à reflexão diária'}
            </Link>
            <Link to={'/palavras/diario/emocional' as never} className="dt-ghost">
              Registro emocional
            </Link>
            <Link to={'/palavras/diario/evolucao' as never} className="dt-ghost">
              Minha evolução
            </Link>
          </div>
        </section>
      </div>

      <section aria-label="Números do Diário" className="dt-stats">
        {stats.map((s) => (
          <div key={s.label} className="card">
            <b>{s.n}</b>
            <span>{s.label}</span>
          </div>
        ))}
      </section>

      <section aria-labelledby="dt-all" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id="dt-all" className="dt-h2">
            As vinte jornadas
          </h2>
          <span className="text-sm text-muted">uma ordem sugerida, mas você pode começar por qualquer uma</span>
        </div>
        <JourneyGrid list={list} />
      </section>
    </DiaryPage>
  )
}
