import { cn } from '@/lib/cn'
import { useState, type FormEvent } from 'react'
import { MapPin, Cloud, CloudFog, CloudLightning, CloudRain, CloudSun, Moon, Snowflake, Sun, type LucideIcon } from 'lucide-react'
import { Button, Dialog, PillGroup } from '@/design-system/components'
import { KIND_CODE, SKY_LABELS, skyKind, skyLabel, type SkyKind } from '@/domain/weather'
import { formatTime, hourInBrasilia, todayISO } from '@/lib/format'
import { findCities, NO_CITY, useCity, useWeather, type CityHit } from './useWeather'

const ICONS: Record<SkyKind, LucideIcon> = { sol: Sun, nuvens: CloudSun, nublado: Cloud, neblina: CloudFog, chuva: CloudRain, temporal: CloudLightning, neve: Snowflake }
export function SkyIcon({ code, night, className = 'h-4 w-4' }: { code: number; night?: boolean; className?: string }) {
  const k = skyKind(code)
  const I = night && k === 'sol' ? Moon : ICONS[k]
  return <I className={className} aria-hidden />
}

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const wd = (iso: string, today: string) => (iso === today ? 'hoje' : WD[new Date(`${iso}T12:00:00Z`).getUTCDay()]!)

/** O tempo de um dia (símbolo e máxima; com `full`, a mínima também), nos dias do Calendário. Sem cidade ou fora da previsão, não aparece nada. */
export function DayWeatherMark({ date, full, big }: { date: string; full?: boolean; big?: boolean }) {
  const d = useWeather().day(date)
  if (!d) return null
  const past = date < todayISO()
  const label = `${SKY_LABELS[skyKind(d.code)]}${d.note ? ` com ${d.note}` : ''}, máxima ${d.max}°, mínima ${d.min}°`
  return (
    <span className={cn('wx-mark', past && 'is-past', big && 'is-big')} role="img" aria-label={label} title={label}>
      <SkyIcon code={d.code} className={big ? 'h-5 w-5' : 'h-4 w-4'} />
      {d.max}°
      {full && <small>{d.min}°</small>}
    </span>
  )
}

/** No Calendário, enquanto ela não escolheu a cidade: o convite para o tempo aparecer nos dias. */
export function CityInvite() {
  const { hasCity, loading } = useWeather()
  const [open, setOpen] = useState(false)
  if (loading || (hasCity && !open)) return null
  return (
    <>
      <button type="button" className="text-add self-start" onClick={() => setOpen(true)}>
        <MapPin aria-hidden /> Escolher a cidade para ver o tempo em cada dia
      </button>
      <WeatherDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

/** Os próximos dias, um ao lado do outro. */
export function ForecastStrip({ days = 7, className }: { days?: number; className?: string }) {
  const { weather } = useWeather()
  const today = todayISO()
  const list = (weather?.days ?? []).filter((d) => d.date >= today).slice(0, days)
  if (!list.length) return null
  return (
    <ul className={`wx-strip ${className ?? ''}`} aria-label="Previsão dos próximos dias">
      {list.map((d) => (
        <li key={d.date} title={`${SKY_LABELS[skyKind(d.code)]}${d.note ? `, ${d.note}` : ''} · chance de chuva ${Math.round(d.rain)}%`}>
          <span>{wd(d.date, today)}</span>
          <SkyIcon code={d.code} className="h-5 w-5" />
          <b>{d.max}°</b>
          <small>{d.min}°</small>
        </li>
      ))}
    </ul>
  )
}

/** Escolher a cidade do clima (nas Configurações e na janela do clima). */
export function CityPicker({ onPicked }: { onPicked?: () => void }) {
  const { value, save } = useCity()
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<CityHit[] | null>(null)
  const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle')
  const search = async (e: FormEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (q.trim().length < 2) return
    setState('busy')
    try {
      setHits(await findCities(q.trim()))
      setState('idle')
    } catch {
      setHits(null)
      setState('error')
    }
  }
  return (
    <div className="flex flex-col gap-3">
      {value.name && (
        <p className="m-0 flex flex-wrap items-center gap-2 text-sm">
          <span>
            Cidade do clima: <b>{value.name}</b>
            {value.region && <span className="text-muted"> · {value.region}</span>}
          </span>
          <button type="button" className="link-btn text-sm" onClick={() => save(NO_CITY)}>
            Tirar
          </button>
        </p>
      )}
      <form className="wx-search is-plain" onSubmit={search}>
        <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome da cidade ou do bairro" aria-label="Nome da cidade ou do bairro" />
        <Button type="submit" variant="secondary" disabled={state === 'busy'}>
          {state === 'busy' ? 'Procurando…' : 'Procurar'}
        </Button>
      </form>
      {state === 'error' && (
        <p role="alert" className="m-0 text-sm">
          Não consegui procurar agora. Veja a internet e tente de novo.
        </p>
      )}
      {hits && !hits.length && <p className="m-0 text-sm text-muted">Não achei esse nome. Se for um bairro, tente o nome da cidade.</p>}
      {!!hits?.length && (
        <ul className="wx-hits" aria-label="Cidades encontradas">
          {hits.map((h) => (
            <li key={h.id}>
              <button
                type="button"
                onClick={() => {
                  // duas casas bastam para o clima e não apontam para um endereço
                  save({ name: h.name, region: h.region, lat: Math.round(h.lat * 100) / 100, lon: Math.round(h.lon * 100) / 100 })
                  setHits(null)
                  setQ('')
                  onPicked?.()
                }}
              >
                <b>{h.name}</b> <span className="text-muted">{h.region}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="m-0 text-xs text-muted">A previsão vem do Open-Meteo e o céu de agora, da estação do aeroporto mais perto, grátis e sem conta. Só a cidade é enviada; o app não usa a localização do aparelho.</p>
    </div>
  )
}

/** Tocar no clima: as próximas horas, os próximos dias e a troca da cidade. */
export function WeatherDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { weather, corrected, correct, city, hasCity, failed, retry } = useWeather()
  const [changing, setChanging] = useState(false)
  const today = todayISO()
  const now = `${String(hourInBrasilia()).padStart(2, '0')}:00`
  const days = (weather?.days ?? []).filter((d) => d.date >= today).slice(0, 10)
  const hours = [...(days[0]?.hours ?? []).filter((h) => h.time >= now), ...(days[1]?.hours ?? [])].slice(0, 12)
  const top = Math.max(...days.map((d) => d.max))
  const low = Math.min(...days.map((d) => d.min))
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={city.name ?? 'Clima'} eyebrow="Clima">
      {!hasCity || changing ? (
        <CityPicker onPicked={() => setChanging(false)} />
      ) : !weather ? (
        <div className="flex flex-col items-start gap-2">
          <p className="m-0 text-sm text-muted">{failed ? 'Não consegui ver o clima agora.' : 'Vendo o clima…'}</p>
          {failed && (
            <Button size="sm" variant="secondary" onClick={retry}>
              Tentar de novo
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Como está agora</span>
            <PillGroup active={skyKind(weather.code)} className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Como está o céu agora">
              {(['sol', 'nuvens', 'nublado', 'chuva', 'temporal', 'neblina'] as const).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={skyKind(weather.code) === k} className="chip" onClick={() => correct(k)}>
                  {skyLabel(KIND_CODE[k], !weather.isDay)}
                </button>
              ))}
            </PillGroup>
            <small className="text-muted">
              {!corrected && weather.seen && `Visto às ${formatTime(new Date(weather.seen.at))} pela estação do aeroporto, a ${weather.seen.km} km. `}
              {corrected ? 'Você corrigiu. Vale por 3 horas e muda a paisagem também. ' : 'Se não for isso que você vê na janela, toque no certo.'}
              {corrected && (
                <button type="button" className="link-btn text-xs" onClick={() => correct(null)}>
                  Voltar para a previsão
                </button>
              )}
            </small>
          </div>
          <ul className="wx-hours" aria-label="Próximas horas">
            {hours.map((h, i) => (
              <li key={i}>
                <span>{Number(h.time.slice(0, 2))}h</span>
                <SkyIcon code={h.code} night={Number(h.time.slice(0, 2)) >= 19 || Number(h.time.slice(0, 2)) < 5} className="h-5 w-5" />
                <b>{Math.round(h.temp)}°</b>
                <small>{h.rain >= 20 ? `${Math.round(h.rain)}%` : ' '}</small>
              </li>
            ))}
          </ul>
          <ul className="wx-days" aria-label="Próximos dias">
            {days.map((d) => (
              <li key={d.date}>
                <span className="wx-days-d">
                  {wd(d.date, today)} <small>{Number(d.date.slice(8))}</small>
                </span>
                <SkyIcon code={d.code} className="h-5 w-5" />
                <span className="wx-days-l">
                  {SKY_LABELS[skyKind(d.code)]}
                  {d.note && <small>, {d.note}</small>}
                  {d.rain >= 20 && <small> · {Math.round(d.rain)}% de chuva</small>}
                </span>
                <small>{d.min}°</small>
                <i className="wx-range" aria-hidden>
                  <s style={{ left: `${((d.min - low) / Math.max(1, top - low)) * 100}%`, right: `${((top - d.max) / Math.max(1, top - low)) * 100}%` }} />
                </i>
                <b>{d.max}°</b>
              </li>
            ))}
          </ul>
          <button type="button" className="text-add self-start" onClick={() => setChanging(true)}>
            Trocar a cidade
          </button>
        </div>
      )}
    </Dialog>
  )
}
