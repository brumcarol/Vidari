import type { CSSProperties } from 'react'
import { Activity, Banknote, BookOpen, CakeSlice, Clapperboard, Dumbbell, Feather, GraduationCap, HeartHandshake, MapPin, MoonStar, NotebookPen, Package, Palette, ReceiptText, Ruler, Shirt, ShoppingBasket, Sparkles, Stethoscope, Syringe, Tv, Utensils, Wallet, type LucideIcon } from 'lucide-react'
import { MARKS, type DayMark, type MarkKind } from '@/domain/day-marks'
import { useDayMarks, useOpenMark } from './useDayMarks'

const ICONS: Record<MarkKind, LucideIcon> = {
  consulta: Stethoscope, mercado: ShoppingBasket, look: Shirt, diario: NotebookPen, terapeutico: HeartHandshake, leitura: BookOpen, filme: Clapperboard, serie: Tv, hobby: Palette, treino: Dumbbell, lugar: MapPin, provei: CakeSlice,
  estudo: GraduationCap, poema: Feather, espiritual: MoonStar, beleza: Sparkles, refeicao: Utensils, encomenda: Package, conta: ReceiptText, entrada: Banknote, gasto: Wallet, saude: Activity, vacina: Syringe, medidas: Ruler,
}
const tint = (k: MarkKind) => ({ '--mk': MARKS[k].color }) as CSSProperties

/** Os iconezinhos de tudo o que o dia tem. Tocar no dia abre a mini página, com cada coisa. */
export function DayMarkIcons({ marks, max }: { marks: DayMark[]; max: number }) {
  if (!marks.length) return null
  const shown = marks.length > max ? marks.slice(0, max - 1) : marks
  return (
    <span className="day-marks" role="img" aria-label={`Também neste dia: ${marks.map((m) => MARKS[m.kind].label).join(', ')}`}>
      {shown.map((m) => {
        const I = ICONS[m.kind]
        return (
          <i key={m.kind} style={tint(m.kind)} title={`${MARKS[m.kind].label}: ${m.items.map((x) => x.title).join(', ')}`}>
            <I aria-hidden />
          </i>
        )
      })}
      {marks.length > shown.length && <small>+{marks.length - shown.length}</small>}
    </span>
  )
}

/** A lista do dia: cada coisa com o ícone, o nome e o detalhe; tocar abre. */
/** `listed`: o que a tela já mostra em outro lugar não se repete aqui. */
export function DayMarkList({ date, title = 'Também neste dia', card, listed = [] }: { date: string; title?: string; card?: boolean; listed?: MarkKind[] }) {
  const marks = useDayMarks()(date)
    .filter((m) => !listed.includes(m.kind))
    .map((m) => ({ ...m, items: m.items.filter((x) => x.open?.tipo !== 'compromisso') }))
    .filter((m) => m.items.length)
  const open = useOpenMark()
  if (!marks.length) return null
  return (
    <section className={card ? 'card' : undefined} aria-label={title}>
      {card ? <h2 className="card-title mb-2">{title}</h2> : <h3 className="mb-1 mt-0 text-[0.8125rem] font-semibold text-muted">{title}</h3>}
      <ul className="mark-list">
        {marks.flatMap((m) =>
          m.items.map((x, i) => {
            const I = ICONS[m.kind]
            return (
              <li key={`${m.kind}${i}`} style={tint(m.kind)}>
                <button type="button" onClick={() => open(x, date)}>
                  <i>
                    <I aria-hidden />
                  </i>
                  <span>
                    <b>{x.title}</b>
                    <small>{[MARKS[m.kind].label, x.note].filter(Boolean).join(' · ')}</small>
                  </span>
                </button>
              </li>
            )
          }),
        )}
      </ul>
    </section>
  )
}
