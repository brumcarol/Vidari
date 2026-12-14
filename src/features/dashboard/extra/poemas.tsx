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
