import type { TherapyEntry } from '@/domain/entities'
import { localDayOf } from '@/lib/format'

/** Cores e emoção do dia, num arquivo leve: o Diário e outras páginas (Calendário) usam sem carregar o Diário todo. */
const listOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/** A cor de cada emoção (as de base têm cor própria; as que ela criou ganham uma cor fixa pelo nome). */
const EMOTION_COLORS: Record<string, string> = {
  Alegria: '#d9a21f',
  Tristeza: '#4a7fb8',
  Ansiedade: '#d0874a',
  Medo: '#7a6bb8',
  Raiva: '#c74848',
  Frustração: '#c4664a',
  Calma: '#4f9e86',
  Tranquilidade: '#5aa9a0',
  Solidão: '#6b7a99',
  Entusiasmo: '#e07a3a',
  Insegurança: '#9a7ab8',
  Gratidão: '#c2547f',
  Culpa: '#8a6b55',
  Vergonha: '#b0607a',
  Confusão: '#8a8aa0',
  Cansaço: '#8a8f6e',
  Esperança: '#7fa14a',
  Alívio: '#4f9ec4',
}
const EXTRA_COLORS = ['#a26fc4', '#4a8fb8', '#7fa14a', '#d0668f', '#c9a43a', '#4f9e86', '#6f7fd0', '#c45656']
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

