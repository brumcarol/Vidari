import { Activity, Apple, Baby, Bed, BookOpen, Brush, Church, Droplets, Dumbbell, Footprints, GlassWater, Languages, Leaf, Moon, Music, NotebookPen, PawPrint, Pill, Repeat, ShowerHead, Smile, Sparkles, Sun, Wallet, type LucideIcon, type LucideProps } from 'lucide-react'
import type { Habit } from '@/domain/entities'
import { PILLARS } from '@/domain/pillars'
import { Icon } from '@/design-system/icons/Icon'
import { fold } from '@/lib/search'

/** O desenho do hábito pelo nome dele; sem palavra conhecida, o símbolo do pilar. */
const WORDS: [RegExp, LucideIcon][] = [
  [/agua|hidrat/, GlassWater],
  [/leitura|ler\b|livro/, BookOpen],
  [/medita|respira|yoga|ioga/, Leaf],
  [/academia|treino|muscula|exercicio/, Dumbbell],
  [/caminha|correr|corrida|passos/, Footprints],
  [/along|pilates|danca/, Activity],
  [/ingles|espanhol|frances|idioma|lingua/, Languages],
  [/dormir|sono|cama/, Bed],
  [/acordar|manha|sol\b/, Sun],
  [/noite|lua/, Moon],
  [/dente|fio dental|sorri/, Smile],
  [/banho|cabelo/, ShowerHead],
  [/skincare|pele|spa\b|unha|maqui/, Sparkles],
  [/creme|serum/, Droplets],
  [/remedio|vitamina|suplemento/, Pill],
  [/fruta|comer|alimenta|salada/, Apple],
  [/diario|escrever|escrita|gratidao/, NotebookPen],
  [/rezar|oracao|reza|igreja|missa/, Church],
  [/musica|violao|piano|cantar/, Music],
  [/desenh|pintar|arte/, Brush],
  [/gasto|dinheiro|poupar|guardar/, Wallet],
  [/cachorro|gato|pet\b/, PawPrint],
  [/filh|bebe/, Baby],
]

export function HabitIcon({ habit, ...p }: { habit: Pick<Habit, 'name' | 'pillar'> } & LucideProps) {
  const name = fold(habit.name)
  const Found = WORDS.find(([re]) => re.test(name))?.[1]
  if (Found) return <Found {...p} />
  if (habit.pillar) return <Icon name={PILLARS[habit.pillar].icon} aria-hidden />
  return <Repeat {...p} />
}
