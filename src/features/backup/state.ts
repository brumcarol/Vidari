import { newId } from '@/lib/id'
import { addDaysISO, localDayOf } from '@/lib/format'

export interface CopyPrefs extends Record<string, unknown> { last: string | null; remind: boolean }
export const COPY_PREFS: CopyPrefs = { last: null, remind: true }
/** Já faz um mês? (sem cópia nenhuma também conta) */
export const copyDue = (p: CopyPrefs, today: string) => p.remind && (!p.last || localDayOf(p.last) <= addDaysISO(today, -30))
/** O número do lembrete daquele mês, igual em todos os aparelhos dela: nunca aparece dois, nem volta se ela apagar. */
export async function reminderId(user: string, month: string): Promise<string> {
  if (!crypto.subtle) return newId()
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`copia:${user}:${month}`)))].slice(0, 16)
  h[6] = (h[6]! & 0x0f) | 0x50
  h[8] = (h[8]! & 0x3f) | 0x80
  const s = h.map((b) => b.toString(16).padStart(2, '0')).join('')
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`
}
