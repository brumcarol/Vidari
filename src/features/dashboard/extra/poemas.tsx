import { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Pause, Play } from 'lucide-react'
import { todayISO } from '@/lib/format'
import { usePoemsData } from '@/features/poems/data'
import { QuickFragment } from '@/features/poems/cards'
import { cn } from '@/lib/cn'
import { XCard, XEmpty } from './shared'

/** Quantos fragmentos passam no bloco por dia, e de quanto em quanto tempo troca. */
const PER_DAY = 7
const EVERY_MS = 7000

/** Um número fixo para cada texto + dia: embaralha de um jeito diferente a cada dia, sempre igual no mesmo dia. */
const seeded = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/**
 * Bloco de Poemas (escolhido em 14/12, “P2 + P3 juntos”): um espaço para anotar um fragmento na hora
 * e, embaixo, vários fragmentos seus sorteados para o dia, passando um de cada vez.
 */
export function FragmentosPassando() {
  const { fragments, loading } = usePoemsData()
  const today = todayISO()
  const list = useMemo(
    () =>
      fragments
        .filter((f) => f.status !== 'transformado' && f.text.trim())
        .map((f) => ({ f, k: seeded(`${today}|${f.id}`) }))
        .sort((a, b) => a.k - b.k)
        .slice(0, PER_DAY)
        .map((x) => x.f),
    [fragments, today],
  )
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const [hover, setHover] = useState(false)
  const n = list.length
  useEffect(() => {
    if (paused || hover || n < 2) return
    const t = window.setInterval(() => setI((v) => (v + 1) % n), EVERY_MS)
    return () => window.clearInterval(t)
  }, [paused, hover, n])
  const cur = n ? list[i % n]! : null
  return (
    <XCard page="poemas" title="Fragmentos" to="/palavras/poemas/fragmentos">
      <QuickFragment />
      {loading && !n ? (
        <XEmpty>Carregando…</XEmpty>
      ) : !cur ? (
        <XEmpty>Os fragmentos que você guardar passam aqui, alguns diferentes a cada dia.</XEmpty>
      ) : (
        <section className="xp-frags" aria-label="Fragmentos seus de hoje" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)}>
          <Link key={cur.id} to={'/palavras/poemas/fragmentos' as never} className="xp-frag" aria-live={paused ? 'polite' : 'off'}>
            “{cur.text}”
          </Link>
          {n > 1 && (
            <div className="xp-frag-nav">
              <div className="xp-frag-dots" role="group" aria-label="Escolher o fragmento">
                {list.map((f, j) => (
                  <button key={f.id} type="button" className={cn('xp-frag-dot', j === i % n && 'is-on')} aria-label={`Fragmento ${j + 1} de ${n}`} aria-pressed={j === i % n} onClick={() => setI(j)} />
                ))}
              </div>
              <button type="button" className="xp-frag-pause" aria-label={paused ? 'Passar sozinho' : 'Parar de passar'} title={paused ? 'Passar sozinho' : 'Parar de passar'} onClick={() => setPaused(!paused)}>
                {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
              </button>
            </div>
          )}
        </section>
      )}
    </XCard>
  )
}

const firstLines = (body: string, n = 4) => body.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, n)
const poemHref = (id: string) => `/palavras/poemas/poema/${id}`

/** Poemas · Verso do dia: um dos versos que ela marcou como favoritos, sorteado para o dia. */
export function VersoDoDia() {
  const { poems } = usePoemsData()
  const today = todayISO()
  const lines = poems.filter((p) => !p.archived).flatMap((p) => p.favLines.filter((l) => l.trim()).map((l) => ({ l, p })))
  const pick = lines.length ? [...lines].sort((a, b) => seeded(`${today}|${a.p.id}|${a.l}`) - seeded(`${today}|${b.p.id}|${b.l}`))[0]! : null
  return (
    <XCard page="poemas" title="Verso do dia" to="/palavras/poemas">
      {pick ? (
        <figure className="xb-quote">
          <blockquote>{pick.l}</blockquote>
          <figcaption>
            <Link to={poemHref(pick.p.id) as never}>{pick.p.title || 'Sem título'}</Link>
          </figcaption>
        </figure>
      ) : (
        <XEmpty>Marque versos favoritos nos seus poemas e um deles aparece aqui a cada dia.</XEmpty>
      )}
    </XCard>
  )
}

/** Poemas · Continuar escrevendo: o rascunho mexido por último. */
export function ContinuarEscrevendo() {
  const { poems } = usePoemsData()
  const drafts = poems.filter((p) => !p.archived && p.status === 'rascunho').sort((a, b) => b.editedAt.localeCompare(a.editedAt))
  const p = drafts[0]
  return (
    <XCard page="poemas" title="Continuar escrevendo" to="/palavras/poemas">
      {p ? (
        <>
          <b>{p.title || 'Sem título'}</b>
          <p className="m-0 whitespace-pre-line text-muted">{firstLines(p.body, 3).join('\n') || 'Ainda em branco.'}</p>
          <Link to={poemHref(p.id) as never} search={{ modo: 'escrever' } as never} className="btn btn-primary btn-sm mt-auto self-start">
            Escrever
          </Link>
          {drafts.length > 1 && <small className="text-muted">mais {drafts.length - 1} rascunhos</small>}
        </>
      ) : (
        <XEmpty>Nenhum rascunho aberto.</XEmpty>
      )}
    </XCard>
  )
}

/** Poemas · Poema do dia: um poema favorito (ou pronto), trocando a cada dia. */
export function PoemaDoDia() {
  const { poems } = usePoemsData()
  const today = todayISO()
  const live = poems.filter((p) => !p.archived && p.body.trim())
  const pool = live.some((p) => p.favorite) ? live.filter((p) => p.favorite) : live.filter((p) => p.status === 'pronto')
  const p = pool.length ? [...pool].sort((a, b) => seeded(`${today}|${a.id}`) - seeded(`${today}|${b.id}`))[0]! : null
  return (
    <XCard page="poemas" title="Poema do dia" to="/palavras/poemas">
      {p ? (
        <Link to={poemHref(p.id) as never} className="flex flex-col gap-1 text-inherit no-underline">
          <b className="font-display text-base">{p.title || 'Sem título'}</b>
          <span className="whitespace-pre-line font-display italic">{firstLines(p.body, 6).join('\n')}</span>
        </Link>
      ) : (
        <XEmpty>Favorite um poema (ou marque como pronto) para ele aparecer aqui.</XEmpty>
      )}
    </XCard>
  )
}

/** Poemas · Minhas coleções: as coleções em andamento e quantos poemas cada uma tem. */
export function MinhasColecoes() {
  const { collections } = usePoemsData()
  const list = [...collections].sort((a, b) => (a.status === b.status ? a.name.localeCompare(b.name) : a.status === 'andamento' ? -1 : 1))
  return (
    <XCard page="poemas" title="Minhas coleções" to="/palavras/poemas/colecoes">
      {list.length ? (
        <ul className="xb-list">
          {list.slice(0, 6).map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 flex-none rounded-full" style={{ background: c.color ?? 'var(--c)' }} />
              <span className="flex-1 truncate">{c.name}</span>
              <small className="text-muted">
                {c.poemIds.length} {c.poemIds.length === 1 ? 'poema' : 'poemas'}
                {c.status === 'concluida' ? ' · concluída' : ''}
              </small>
            </li>
          ))}
        </ul>
      ) : (
        <XEmpty>Nenhuma coleção ainda.</XEmpty>
      )}
    </XCard>
  )
}
