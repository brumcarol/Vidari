import { useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useCollection } from '@/data/hooks'
import { dateShort } from '@/lib/format'
import { Photo } from '../explore/PhotoField'

const EMPTY: never[] = []
interface Shot { src: string; day: string; what: string }

/** As fotos do mês numa parede só (28/12): visitas, o que provou, leituras, hobbies e registros espirituais. Fotos do corpo e de saúde ficam de fora. */
export function MonthPhotos({ ym }: { ym: string }) {
  const places = useCollection('places').data ?? EMPTY
  const items = useCollection('place_items').data ?? EMPTY
  const readings = useCollection('reading_entries').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  const hobbies = useCollection('hobbies').data ?? EMPTY
  const spirit = useCollection('spirit_records').data ?? EMPTY
  const navigate = useNavigate()
  const list = useMemo(() => {
    const out: Shot[] = []
    const add = (srcs: (string | null | undefined)[], day: string | null | undefined, what: string) => {
      if (day?.startsWith(ym)) for (const src of srcs) if (src && !out.some((x) => x.src === src)) out.push({ src, day, what })
    }
    for (const p of places) if (!p.deletedAt) for (const v of p.visits ?? []) add(v.photos ?? [], v.date, p.name)
    for (const i of items) if (!i.deletedAt && i.status === 'experimentei') add([i.photo, ...i.photos], i.triedOn, i.name)
    for (const r of readings) if (!r.deletedAt) add(r.photos, r.date, books.find((b) => b.id === r.bookId)?.title ?? 'Leitura')
    for (const h of hobbies) if (!h.deletedAt) for (const f of h.photos) add([f.ref], f.date, h.name)
    for (const r of spirit) if (!r.deletedAt) add(r.photos, r.date, r.title || 'Espiritualidade')
    return out.sort((a, b) => a.day.localeCompare(b.day))
  }, [ym, places, items, readings, books, hobbies, spirit])
  if (!list.length) return null
  return (
    <section aria-label="Fotos do mês" className="flex flex-col gap-3">
      <h3 className="jn-h3">Fotos do mês</h3>
      <ul className="photo-wall">
        {list.map((x) => (
          <li key={x.src}>
            <button type="button" onClick={() => void navigate({ to: '/palavras/meu-diario/dia' as never, search: { d: x.day } as never })} aria-label={`${x.what}, ${dateShort(x.day)}: abrir o dia`}>
              <Photo src={x.src} alt="" />
              <span>
                {x.what}
                <small>{dateShort(x.day)}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
