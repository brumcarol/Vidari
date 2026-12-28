import { Link } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { BOOKS } from '@/domain/spirit-catalog'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { BookCover } from './BookPage'
import { useSpirit } from './data'
import { SpiritPanel } from './SpiritPanel'
import { Heading, WRAP } from './ui'

/** A estante: os quatro livros, cada um com a sua capa. */
export function Shelf({ area }: { area?: 'bruxaria' | 'pombagira' }) {
  const data = useSpirit()
  return (
    <ul className="sp-shelf" aria-label="Livros">
      {BOOKS.filter((b) => !area || b.area === area).map((b) => {
        const node = data.of('livro', b.book)[0]
        return (
          <li key={b.book}>
            <Link to={b.path as never} aria-label={area ? `Abrir ${b.short}` : `Abrir ${node?.title ?? b.name}`}>
              <BookCover info={b} node={node} />
              {area && <span className="btn btn-primary btn-sm">Abrir {b.short}</span>}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function SpiritHome() {
  return (
    <>
      <PageHeader page={pageByKey('espiritualidade')!} />
      <div className={WRAP}>
        <section aria-label="Os quatro livros">
          <Heading title="Meus livros" />
          <Shelf />
        </section>
        <SubpageHub parent="espiritualidade" label="Partes de Espiritualidade" />
        <SpiritPanel />
      </div>
    </>
  )
}
