import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { todayISO } from '@/lib/format'
import { reflectionOf } from '@/features/diary/content/reflections'
import { QUICK_EMOTIONS } from '@/features/diary/content/tools'
import { STEPS } from '@/features/diary/content/types'
import { allProgress, chapterHref, lastJourney, useDiaryData, useEntrySaver, whenShort } from '@/features/diary/data'
import { cn } from '@/lib/cn'
import { toast } from '@/design-system/components/Toaster'
import { XBar, XCard, XEmpty } from './shared'

/**
 * Blocos do Diário terapêutico na página inicial (D1, D2 e D3, escolhidos em 14/12).
 * Nenhum mostra respostas, emoções antigas ou descobertas: só a pergunta do dia, o nome da jornada e o check-in de agora.
 */

/** D1 · Um momento para você: a pergunta do dia e os dois acessos. */
export function MomentoParaVoce() {
  const data = useDiaryData()
  const today = todayISO()
  const saved = data.entries.find((e) => e.kind === 'reflexao' && e.day === today)
  const q = saved ? String(saved.data?.q ?? '') : reflectionOf(today).q
  const last = lastJourney(data)
  return (
    <XCard page="diario" title="Um momento para você" to="/palavras/diario">
      <p className="xb-quote m-0">{q}</p>
      <div className="mt-auto flex flex-wrap items-center gap-3">
        <Link to={'/palavras/diario/emocional' as never} hash="reflexao" className="btn btn-primary btn-sm">
          {saved ? 'Continuar a reflexão' : 'Refletir agora'}
        </Link>
        <Link to={(last ? chapterHref(last.meta.key, last.next) : '/palavras/diario/jornadas') as never} className="text-sm font-semibold text-brand">
          Continuar minha jornada ›
        </Link>
      </div>
    </XCard>
  )
}

/** D2 · Continuar minha jornada: a jornada e o capítulo de onde parou (sem nenhuma resposta). */
export function ContinuarJornada() {
  const data = useDiaryData()
  const last = lastJourney(data)
  return (
    <XCard page="diario" title="Continuar minha jornada" to="/palavras/diario/jornadas">
      {last ? (
        <>
          <span className="text-sm">
            <b>{last.meta.title}</b> · capítulo {last.next}: {last.meta.chapters[last.next - 1]}
          </span>
          <XBar pct={last.pct} label={`${last.done} de ${last.total} capítulos`} />
          <span className="text-xs text-muted">
            {last.rec?.lastChapter === last.next && last.rec.lastStep != null ? `etapa ${last.rec.lastStep + 1} de 6 (${STEPS[last.rec.lastStep]?.label.toLowerCase() ?? ''}) · ` : ''}
            {whenShort(last.rec?.lastAt ?? last.rec?.startedAt)}
          </span>
          <Link to={chapterHref(last.meta.key, last.next) as never} className="btn btn-primary btn-sm mt-auto self-start">
            Continuar
          </Link>
        </>
      ) : (
        <XEmpty>Nenhuma jornada em andamento. Escolha uma no Diário terapêutico quando quiser.</XEmpty>
      )}
    </XCard>
  )
}

/** D3 · Como estou agora: emoções + intensidade viram um registro do Diário emocional. Os antigos não aparecem aqui. */
export function ComoEstouAgora() {
  const saver = useEntrySaver()
  const [picked, setPicked] = useState<string[]>([])
  const [level, setLevel] = useState<number | null>(null)
  const save = () => {
    if (!picked.length) return
    const at = new Date().toISOString()
    saver.create('emocao', { at, title: picked.join(', '), data: { emotions: picked, intensity: level, source: 'check-in' } })
    setPicked([])
    setLevel(null)
    toast({ message: 'Check-in guardado no Diário emocional.' })
  }
  return (
    <XCard page="diario" title="Como estou agora" to="/palavras/diario/emocional">
      <div className="xb-emos" role="group" aria-label="Emoções de agora">
        {QUICK_EMOTIONS.map((e) => (
          <button key={e} type="button" className="dt-chip" aria-pressed={picked.includes(e)} onClick={() => setPicked((p) => (p.includes(e) ? p.filter((x) => x !== e) : [...p, e]))}>
            {e}
          </button>
        ))}
        <Link to={'/palavras/diario/emocional' as never} className="dt-chip is-add" aria-label="Outras emoções no Diário emocional">
          +
        </Link>
      </div>
      <div className="dt-scale is-small" role="group" aria-label="Intensidade">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" aria-pressed={level === n} aria-label={`Intensidade ${n}`} onClick={() => setLevel(level === n ? null : n)}>
            {n}
          </button>
        ))}
      </div>
      <button type="button" className="btn btn-primary btn-sm mt-auto self-start" disabled={!picked.length} onClick={save}>
        Registrar
      </button>
    </XCard>
  )
}

/** D4 · Minhas jornadas: as jornadas em andamento ou pausadas e quanto já foi (só nomes e números, nenhuma resposta). */
export function MinhasJornadas() {
  const data = useDiaryData()
  const list = allProgress(data).filter((p) => p.status === 'andamento' || p.status === 'pausada')
  return (
    <XCard page="diario" title="Minhas jornadas" to="/palavras/diario/jornadas">
      {list.length ? (
        <ul className="xb-list">
          {list.slice(0, 5).map((p) => (
            <li key={p.meta.key} className="flex flex-col gap-1">
              <Link to={chapterHref(p.meta.key, p.next) as never} className="truncate font-semibold text-inherit no-underline">
                {p.meta.title}
                {p.status === 'pausada' && <small className="font-normal text-muted"> · pausada</small>}
              </Link>
              <XBar pct={p.pct} label={`${p.done} de ${p.total} capítulos`} />
            </li>
          ))}
        </ul>
      ) : (
        <XEmpty>Nenhuma jornada em andamento.</XEmpty>
      )}
    </XCard>
  )
}

/** D5 · Meu mês no Diário: em quais dias do mês ela escreveu ou fez check-in (só os dias, nenhum conteúdo). */
export function MesNoDiario() {
  const data = useDiaryData()
  const today = todayISO()
  const month = today.slice(0, 7)
  const last = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()
  const days = new Set<string>()
  for (const e of data.entries) {
    const d = e.day ?? e.at.slice(0, 10)
    if (d.startsWith(month)) days.add(d)
  }
  for (const s of data.sessions) if (s.updatedAt.slice(0, 7) === month) days.add(s.updatedAt.slice(0, 10))
  const name = new Date(`${month}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'long' })
  return (
    <XCard page="diario" title="Meu mês no Diário" to="/palavras/diario">
      <div className="xb-diary-month" role="img" aria-label={`${days.size} dias com registro em ${name}`}>
        {Array.from({ length: last }, (_, i) => {
          const d = `${month}-${String(i + 1).padStart(2, '0')}`
          return <i key={d} className={cn(days.has(d) && 'is-on', d === today && 'is-today', d > today && 'is-future')} title={String(i + 1)} />
        })}
      </div>
      <small className="text-muted">
        {days.size ? `${days.size} ${days.size === 1 ? 'dia' : 'dias'} com registro em ${name}.` : `Nenhum registro em ${name} ainda.`} Só os dias aparecem aqui, nunca o que você escreveu.
      </small>
    </XCard>
  )
}
