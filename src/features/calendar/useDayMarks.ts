import { useCallback, useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useCollection } from '@/data/hooks'
import type { CollectionMap, CollectionName } from '@/data/collections'
import { buildDayMarks, marksOn, seenDays, type DayMark, type MarkEntry } from '@/domain/day-marks'
import { usePeek, type PeekKind } from '../item/peek'

const EMPTY: never[] = []
const useList = <K extends CollectionName>(k: K) => (useCollection(k).data ?? EMPTY) as CollectionMap[K][]

/** Tudo o que cada dia teve ou tem, lido das outras páginas. */
export function useDayMarks(): (iso: string) => DayMark[] {
  const events = useList('events')
  const index = useMarkIndex()
  return useCallback((iso: string) => marksOn(index, events, iso), [index, events])
}
/** “Última vez” (28/12): os dias em que uma coisa apareceu, do mais novo para o mais antigo. */
export function useSeenDays(tipo: string, id: string): string[] {
  const index = useMarkIndex()
  return useMemo(() => seenDays(index, tipo, id), [index, tipo, id])
}

function useMarkIndex() {
  const looks = useList('wardrobe_looks')
  const plans = useList('wardrobe_plans')
  const journalDays = useList('journal_days')
  const journalPages = useList('journal_pages')
  const therapy = useList('therapy_entries')
  const sessions = useList('therapy_sessions')
  const titles = useList('titles')
  const books = useList('books')
  const readings = useList('reading_entries')
  const hobbies = useList('hobbies')
  const fitLogs = useList('fit_logs')
  const places = useList('places')
  const placeItems = useList('place_items')
  const shopLists = useList('shop_lists')
  const health = useList('health_items')
  const vaccines = useList('health_vaccines')
  const episodes = useList('health_episodes')
  const situations = useList('health_situations')
  const bills = useList('fin_bills')
  const incomes = useList('fin_incomes')
  const expenses = useList('fin_expenses')
  const poems = useList('poems')
  const uses = useList('beauty_uses')
  const products = useList('beauty_products')
  const meals = useList('food_meals')
  const foodItems = useList('food_items')
  const body = useList('body_checkins')
  const wishes = useList('wishlist_items')
  const spiritual = useList('spiritual_connections')
  return useMemo(
    () => buildDayMarks({ looks, plans, journalDays, journalPages, therapy, sessions, titles, books, readings, hobbies, fitLogs, places, placeItems, shopLists, health, vaccines, episodes, situations, bills, incomes, expenses, poems, uses, products, meals, foodItems, body, wishes, spiritual }),
    [looks, plans, journalDays, journalPages, therapy, sessions, titles, books, readings, hobbies, fitLogs, places, placeItems, shopLists, health, vaccines, episodes, situations, bills, incomes, expenses, poems, uses, products, meals, foodItems, body, wishes, spiritual],
  )
}

/** Tocar numa coisa do dia: a paginazinha dela, ou a página onde ela mora. */
export function useOpenMark() {
  const open = usePeek((s) => s.open)
  const navigate = useNavigate()
  return (e: MarkEntry, date: string) => (e.open ? open({ tipo: e.open.tipo as PeekKind, id: e.open.id, aba: e.open.aba, ...(e.open.tipo === 'compromisso' ? { data: date } : {}) }) : e.to ? void navigate(e.to as never) : undefined)
}
