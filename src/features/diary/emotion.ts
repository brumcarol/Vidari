import type { TherapyEntry } from '@/domain/entities'
import { localDayOf } from '@/lib/format'

/** Cores e emoção do dia, num arquivo leve: o Diário e outras páginas (Calendário) usam sem carregar o Diário todo. */
const listOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/** A cor de cada emoção (as de base têm cor própria; as que ela criou ganham uma cor fixa pelo nome). */
const EMOTION_COLORS: Record<string, string> = {
  Alegria: '#e39a86',
  Tristeza: '#7fa3c9',
  Ansiedade: '#a58ad0',
  Medo: '#7f8dbd',
  Raiva: '#d07a7a',
  Frustração: '#cf8d78',
  Calma: '#9cc9b8',
  Tranquilidade: '#8cc4c0',
  Solidão: '#9aa6ba',
  Entusiasmo: '#e8a07a',
  Insegurança: '#b79fd0',
  Gratidão: '#d98aa8',
  Culpa: '#b3988a',
  Vergonha: '#cf93a6',
  Confusão: '#a9a9c0',
  Cansaço: '#b8a29a',
  Esperança: '#7fb8b0',
  Alívio: '#8bbfda',
}
const EXTRA_COLORS = ['#b99ad6', '#86b4d0', '#9fc08a', '#dd9ab4', '#d9a48c', '#86bfaa', '#9aa6dc', '#d98f8f']
export function emotionColor(name: string): string {
  if (EMOTION_COLORS[name]) return EMOTION_COLORS[name]
  let h = 0
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return EXTRA_COLORS[h % EXTRA_COLORS.length]!
}

/** A emoção mais forte de cada dia: a do registro de maior intensidade (sem intensidade, o último do dia). */
export function strongestByDay(entries: TherapyEntry[]): Map<string, { emotion: string; intensity: number }> {
  const out = new Map<string, { emotion: string; intensity: number }>()
  for (const e of entries) {
    if (e.kind !== 'emocao') continue
    const emotion = listOf(e.data?.emotions)[0]
    if (!emotion) continue
    const day = localDayOf(e.at)
    const intensity = Number(e.data?.intensity) || 0
    const cur = out.get(day)
    if (!cur || intensity >= cur.intensity) out.set(day, { emotion, intensity })
  }
  return out
}

