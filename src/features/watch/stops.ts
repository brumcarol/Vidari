import { usePreference } from '@/features/prefs/usePreference'

/** Onde parei num filme ou num episódio, em minutos. Fica nas preferências (sem tabela nova), em todos os aparelhos. */
type Stops = { at: Record<string, { min: number; ep: string | null }> } & Record<string, unknown>

/** 72 → "1h 12min"; 18 → "18 min". */
export const minutesLabel = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}min` : ''}` : `${m} min`)

export function useWatchStops() {
  const { value, save } = usePreference<Stops>('onde-parei', { at: {} })
  /** o minuto em que parou (na série, só se for o episódio que vem agora) */
  const stopOf = (titleId: string, ep?: string | null) => {
    const s = value.at[titleId]
    return s && (s.ep ?? null) === (ep ?? null) ? s.min : null
  }
  const setStop = (titleId: string, min: number | null, ep?: string | null) => {
    const at = { ...value.at }
    if (min) at[titleId] = { min, ep: ep ?? null }
    else delete at[titleId]
    save({ at })
  }
  return { stopOf, setStop }
}
