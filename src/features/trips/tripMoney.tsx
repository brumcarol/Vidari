import { useState } from 'react'
import { useCollection } from '@/data/hooks'
import type { Trip } from '@/domain/entities'
import { guessTripCat, OTHER_COST, sortTrips, tripOn } from '@/domain/central'
import { catsOf } from '@/domain/finance'
import { fold } from '@/lib/search'
import { addDaysISO, todayISO } from '@/lib/format'
import { PillSelect } from '../common/Toolbar'
import { useFinSettings } from '../finance/useFinance'

const EMPTY: never[] = []
/** O gasto de viagem é o mesmo gasto de Finanças, com a viagem anotada nele. Sem categoria, usa “Viagem” (e cria, se não houver). */
export function useTripMoney() {
  const trips = useCollection('trips').data ?? EMPTY
  const { settings, saveCats } = useFinSettings()
  const today = todayISO()
  const list = sortTrips(trips, today).filter((t) => !t.endsOn || t.endsOn >= addDaysISO(today, -90))
  const cats = catsOf(settings, 'variavel')
  const have = cats.find((c) => fold(c.name).startsWith('viage'))
  const travel = have ?? { id: 'viagem', name: 'Viagem', color: '#3f6c96', icon: 'plane' }
  /** As categorias de Finanças com “Viagem” garantida (ela só é criada de verdade no primeiro gasto). */
  const withTravel = have ? cats : [...cats, travel]
  const ensure = (category: string | null | undefined) => {
    if (!have && category === travel.id) saveCats('variavel', withTravel)
  }
  /** A viagem que o texto cita pelo nome, a que está acontecendo no dia, ou a mais perto quando ela escreve “viagem”. */
  const guess = (text: string, day: string): Trip | null => {
    const f = fold(text)
    const named = list.find((t) => f.includes(fold(t.name)) || (t.place && fold(t.place).length > 3 && f.includes(fold(t.place))))
    if (named) return named
    const near = tripOn(list, day)
    if (near && day >= near.startsOn! && day <= (near.endsOn ?? near.startsOn!)) return near
    return /\bviagem\b/.test(f) ? (near ?? list[0] ?? null) : null
  }
  return { trips: list, guess, travel, withTravel, ensure }
}
/** A viagem de um gasto que está sendo escrito: a adivinhada, ou a que ela escolheu. */
export function useTripChoice(text: string, day: string) {
  const m = useTripMoney()
  const [picked, setPicked] = useState<string | null>(null)
  const [part, setPart] = useState<string | null>(null)
  const trip = picked === null ? (text.trim() ? m.guess(text, day) : null) : (m.trips.find((t) => t.id === picked) ?? null)
  const cat = part ?? (trip ? guessTripCat(text, trip.costs) : '')
  return { ...m, trip, fields: trip ? { tripId: trip.id, tripCat: cat } : {}, pills: <TripPills trips={m.trips} trip={trip} cat={cat} onTrip={(id) => (setPicked(id), setPart(null))} onCat={setPart} /> }
}
/** A escolha da viagem nos formulários de gasto. Sem viagem nenhuma, nem aparece. */
export function TripPills({ trips, trip, cat, onTrip, onCat }: { trips: Trip[]; trip: Trip | null; cat: string; onTrip: (id: string) => void; onCat: (c: string) => void }) {
  if (!trips.length) return null
  return (
    <span className="flex flex-wrap gap-1.5">
      <PillSelect label="Viagem" value={trip?.id ?? ''} neutral="" onChange={onTrip} options={[{ value: '', label: 'nenhuma' }, ...trips.map((t) => ({ value: t.id, label: t.name }))]} />
      {trip && <PillSelect label="Parte da viagem" value={cat} onChange={onCat} options={[...trip.costs.map((c) => ({ value: c.id, label: c.name })), ...(trip.costs.some((c) => c.id === OTHER_COST) ? [] : [{ value: OTHER_COST, label: 'Outros' }])]} />}
    </span>
  )
}
