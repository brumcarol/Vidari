import { useMonthFavorites } from '../monthfav/data'
import { MonthEdition } from '../monthfav/Edition'
import { usePlanNav } from './data'
import '../monthfav/monthfav.css'

/** A mesma edição da página Favoritos do Mês (o mês que termina): nada é criado à parte. */
export function FavStep({ month }: { month: string }) {
  const favs = useMonthFavorites()
  const nav = usePlanNav()
  if (favs.failed) return <p className="pl-none">Não deu para carregar os favoritos agora.</p>
  if (!favs.ready) return <p className="pl-sm">Carregando…</p>
  return (
    <div className="fm-page pl-fav">
      <MonthEdition favs={favs} month={month} embedded onOpen={(f) => nav.page('/palavras/favoritos-do-mes', { m: month, f })} />
    </div>
  )
}
