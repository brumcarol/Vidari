import { useState } from 'react'
import { Dices } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { placeState, stars } from '@/domain/places'
import { daysSince } from '@/domain/books'
import { coverOf } from '@/domain/hobbies'
import type { Hobby } from '@/domain/entities'
import { todayISO } from '@/lib/format'
import { usePeek } from '@/features/item/peek'
import { Photo } from '@/features/explore/PhotoField'
import { dayLabel, XBar, XCard, XEmpty } from './shared'

const PlacePic = ({ src, name, className = 'xb-thumb' }: { src: string | null | undefined; name: string; className?: string }) => <Photo src={src} alt="" className={className} fallback={<span className={`${className} is-empty`} aria-hidden>{name.slice(0, 1)}</span>} />
const picOf = (p: { photo?: string | null; photos: string[] }) => p.photo ?? p.photos[0] ?? null

/* ---------------- Explorar ---------------- */

export function ProximoPasseio() {
  const today = todayISO()
  const places = useCollection('places').data ?? []
  const events = useCollection('events').data ?? []
  const logs = useCollection('event_logs').data ?? []
  const peek = usePeek((s) => s.open)
  const planned = places
    .map((p) => ({ p, s: placeState(p, events, logs, today) }))
    .filter((x) => x.s.status === 'planejado' && x.s.visit && x.s.visit.date >= today)
    .sort((a, b) => a.s.visit!.date.localeCompare(b.s.visit!.date))
  const next = planned[0]
  const want = places.filter((p) => p.status === 'quero').length
  return (
    <XCard page="explorar" title="Próximo passeio">
      {!next ? (
        <XEmpty>Nenhum passeio com data marcada. {want ? `Tem ${want} ${want === 1 ? 'lugar' : 'lugares'} em “Quero conhecer”.` : ''}</XEmpty>
      ) : (
        <button type="button" className="xb-trip" onClick={() => peek({ tipo: 'lugar', id: next.p.id })}>
          <span className="xb-trip-pic">
            <PlacePic src={picOf(next.p)} name={next.p.name} className="xb-cover" />
            <span className="xb-trip-date">{dayLabel(next.s.visit!.date)}</span>
          </span>
          <b>{next.p.name}</b>
          <small className="text-muted">
            {(() => {
              const d = daysSince(today, next.s.visit!.date) ?? 0
              return d === 0 ? 'hoje' : d === 1 ? 'amanhã' : `daqui a ${d} dias`
            })()}
            {next.p.city ? ` · ${next.p.city}` : ''}
            {planned.length > 1 ? ` · mais ${planned.length - 1} marcados` : ''}
          </small>
        </button>
      )}
    </XCard>
  )
}

export function LugaresIr() {
  const places = (useCollection('places').data ?? []).filter((p) => p.status !== 'visitado').sort((a, b) => Number(b.status === 'planejado') - Number(a.status === 'planejado') || a.position - b.position)
  const peek = usePeek((s) => s.open)
  return (
    <XCard page="explorar" title="Lugares para ir">
      {places.length === 0 ? (
        <XEmpty>A lista “Quero conhecer” está vazia.</XEmpty>
      ) : (
        <ul className="xb-list">
          {places.map((p) => (
            <li key={p.id}>
              <button type="button" className="xb-media xb-press is-small" onClick={() => peek({ tipo: 'lugar', id: p.id })}>
                <PlacePic src={picOf(p)} name={p.name} />
                <span className="flex min-w-0 flex-1 flex-col text-left">
                  <b className="truncate">{p.name}</b>
                  <small className="text-muted">{[p.kind, p.city, p.status === 'planejado' ? 'planejado' : null].filter(Boolean).join(' · ') || 'Lugar'}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </XCard>
  )
}

export function LugaresAmei() {
  const places = (useCollection('places').data ?? []).filter((p) => p.status === 'visitado' && ((p.rating ?? 0) >= 4 || p.review.again === 'sim')).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
  const peek = usePeek((s) => s.open)
  return (
    <XCard page="explorar" title="Lugares que amei">
      {places.length === 0 ? (
        <XEmpty>Os lugares visitados com nota 4 ou mais (ou “Voltaria”) aparecem aqui.</XEmpty>
      ) : (
        <ul className="xb-list">
          {places.map((p) => (
            <li key={p.id}>
              <button type="button" className="xb-media xb-press is-small" onClick={() => peek({ tipo: 'lugar', id: p.id })}>
                <PlacePic src={picOf(p)} name={p.name} />
                <span className="flex min-w-0 flex-1 flex-col text-left">
                  <b className="truncate">{p.name}</b>
                  <small className="text-muted">{[p.rating ? stars(p.rating) : null, p.review.again === 'sim' ? 'voltaria' : null].filter(Boolean).join(' · ')}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </XCard>
  )
}

export function SortearPasseio() {
  const places = (useCollection('places').data ?? []).filter((p) => p.status === 'quero')
  const peek = usePeek((s) => s.open)
  const [pick, setPick] = useState<string | null>(null)
  const chosen = places.find((p) => p.id === pick) ?? null
  const draw = () => {
    const pool = places.filter((p) => p.id !== pick)
    const p = pool[Math.floor(Math.random() * pool.length)] ?? places[0]
    if (p) setPick(p.id)
  }
  return (
    <XCard page="explorar" title="Sortear um passeio">
      {places.length === 0 ? (
        <XEmpty>Ponha lugares em “Quero conhecer” para sortear.</XEmpty>
      ) : (
        <div className="flex flex-col gap-2">
          {chosen && (
            <button type="button" className="xb-trip" onClick={() => peek({ tipo: 'lugar', id: chosen.id })}>
              <span className="xb-trip-pic">
                <PlacePic src={picOf(chosen)} name={chosen.name} className="xb-cover" />
              </span>
              <b>{chosen.name}</b>
              <small className="text-muted">{[chosen.kind, chosen.city].filter(Boolean).join(' · ') || 'Lugar'}</small>
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-sm self-start" onClick={draw}>
            <Dices aria-hidden /> {chosen ? 'Sortear de novo' : 'Sortear um lugar'}
          </button>
        </div>
      )}
    </XCard>
  )
}

/* ---------------- Hobbies ---------------- */

const monthMinutes = (h: Hobby, month: string) => h.journal.filter((j) => j.date.startsWith(month)).reduce((n, j) => n + (j.minutes ?? 0), 0)
const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`)
const sinceLabel = (d: number | null) => (d == null ? 'ainda não praticou' : d === 0 ? 'hoje' : d === 1 ? 'ontem' : d < 30 ? `há ${d} dias` : d < 60 ? 'há 1 mês' : `há ${Math.floor(d / 30)} meses`)

export function MeusHobbies() {
  const today = todayISO()
  const hobbies = (useCollection('hobbies').data ?? []).filter((h) => h.status === 'praticando').sort((a, b) => (b.lastPracticed ?? '').localeCompare(a.lastPracticed ?? ''))
  const peek = usePeek((s) => s.open)
  return (
    <XCard page="hobbies" title="Meus hobbies">
      {hobbies.length === 0 ? (
        <XEmpty>Nenhum hobby em “Praticando”.</XEmpty>
      ) : (
        <ul className="xb-list">
          {hobbies.map((h) => {
            const d = daysSince(h.lastPracticed, today)
            return (
              <li key={h.id}>
                <button type="button" className="xb-media xb-press is-small" onClick={() => peek({ tipo: 'hobby', id: h.id })}>
                  <PlacePic src={coverOf(h)} name={h.name} />
                  <span className="flex min-w-0 flex-1 flex-col text-left">
                    <b className="truncate">{h.name}</b>
                    {h.category && <small className="text-muted">{h.category}</small>}
                  </span>
                  <small className={d == null || d > 20 ? 'xb-warn' : d > 7 ? 'xb-mid' : 'xb-ok'}>{sinceLabel(d)}</small>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </XCard>
  )
}

export function FotosFiz() {
  const hobbies = useCollection('hobbies').data ?? []
  const peek = usePeek((s) => s.open)
  const photos = hobbies
    .flatMap((h) => [...h.photos.map((p) => ({ key: `${h.id}:${p.id}`, src: p.ref, date: p.date ?? '', h, caption: p.caption })), ...h.journal.filter((j) => j.photo).map((j) => ({ key: `${h.id}:j${j.id}`, src: j.photo!, date: j.date, h, caption: j.note }))])
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 9)
  return (
    <XCard page="hobbies" title="Fotos do que fiz">
      {photos.length === 0 ? (
        <XEmpty>As fotos dos seus hobbies (galeria e diário) aparecem aqui.</XEmpty>
      ) : (
        <div className="xb-photos">
          {photos.map((p) => (
            <button key={p.key} type="button" onClick={() => peek({ tipo: 'hobby', id: p.h.id })} aria-label={`${p.h.name}${p.caption ? `: ${p.caption}` : ''}`} title={p.h.name}>
              <Photo src={p.src} alt="" className="xb-cover" />
            </button>
          ))}
        </div>
      )}
    </XCard>
  )
}

export function ProximaCoisa() {
  const month = todayISO().slice(0, 7)
  const hobbies = (useCollection('hobbies').data ?? []).filter((h) => h.status === 'praticando')
  const peek = usePeek((s) => s.open)
  const rows = hobbies
    .map((h) => ({ h, next: [...h.journal].sort((a, b) => b.date.localeCompare(a.date)).find((j) => j.next?.trim())?.next ?? null, min: monthMinutes(h, month) }))
    .filter((r) => r.next || r.min)
  return (
    <XCard page="hobbies" title="Próxima coisa a tentar">
      {rows.length === 0 ? (
        <XEmpty>O que você anotar no diário do hobby como “próxima vez” aparece aqui.</XEmpty>
      ) : (
        <ul className="xb-list">
          {rows.map(({ h, next, min }) => (
            <li key={h.id}>
              <button type="button" className="xb-media xb-press is-small" onClick={() => peek({ tipo: 'hobby', id: h.id })}>
                <span className="flex min-w-0 flex-1 flex-col text-left">
                  <b className="truncate">{h.name}</b>
                  {next && <small>{next}</small>}
                </span>
                {min > 0 && <small className="xb-ok">{fmtMin(min)} no mês</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </XCard>
  )
}

export function TempoMes() {
  const month = todayISO().slice(0, 7)
  const hobbies = useCollection('hobbies').data ?? []
  const rows = hobbies
    .map((h) => ({ h, min: monthMinutes(h, month) }))
    .filter((r) => r.min > 0)
    .sort((a, b) => b.min - a.min)
  const max = rows[0]?.min ?? 1
  const total = rows.reduce((n, r) => n + r.min, 0)
  return (
    <XCard page="hobbies" title="Tempo no mês">
      {rows.length === 0 ? (
        <XEmpty>Quando você anotar o tempo no diário do hobby, ele aparece aqui.</XEmpty>
      ) : (
        <ul className="xb-list">
          {rows.map(({ h, min }) => (
            <li key={h.id} className="xb-barrow">
              <span className="flex justify-between gap-2">
                <b>{h.name}</b>
                <small>{fmtMin(min)}</small>
              </span>
              <XBar pct={(min / max) * 100} label={`${h.name}: ${fmtMin(min)}`} />
            </li>
          ))}
          <li>
            <small className="text-muted">Total no mês: {fmtMin(total)}</small>
          </li>
        </ul>
      )}
    </XCard>
  )
}

export function QueroComecar() {
  const hobbies = (useCollection('hobbies').data ?? []).filter((h) => h.status === 'quero').sort((a, b) => a.position - b.position)
  const peek = usePeek((s) => s.open)
  return (
    <XCard page="hobbies" title="Quero começar">
      {hobbies.length === 0 ? (
        <XEmpty>Nenhum hobby em “Quero” agora.</XEmpty>
      ) : (
        <ul className="xb-list">
          {hobbies.map((h) => (
            <li key={h.id}>
              <button type="button" className="xb-media xb-press is-small" onClick={() => peek({ tipo: 'hobby', id: h.id })}>
                <PlacePic src={coverOf(h)} name={h.name} />
                <span className="flex min-w-0 flex-1 flex-col text-left">
                  <b className="truncate">{h.name}</b>
                  {h.category && <small className="text-muted">{h.category}</small>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </XCard>
  )
}
