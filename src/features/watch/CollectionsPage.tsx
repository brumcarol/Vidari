import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection } from '@/data/hooks'
import { Button } from '@/design-system/components'
import { matchesQuery } from '@/lib/search'
import { FavFilter } from '../common/FavFilter'
import { PageHeader } from '../common/PageHeader'
import { SearchBox } from '../common/SearchBox'
import { ToolbarTop } from '../common/Toolbar'
import { usePeek } from '../item/peek'
import { CollectionCards, CollectionDialog, filmsOf } from './Collections'
import { FranchisePage } from './FranchisePage'

/** Assistir › Coleções (27/12): as sagas de filmes, como as sagas dos Livros. Com ?f= abre a página da coleção. */
export function CollectionsPage() {
  const page = pageByKey('assistir-colecoes')!
  const navigate = useNavigate()
  const search = useSearch({ strict: false }) as { f?: string }
  const q = useCollection('franchises')
  const titles = useCollection('titles').data ?? []
  const peek = usePeek((s) => s.open)
  const [find, setFind] = useState('')
  const [fav, setFav] = useState(false)
  const [creating, setCreating] = useState(false)
  const all = [...(q.data ?? [])].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || a.name.localeCompare(b.name, 'pt-BR'))
  const go = (f?: string) => void navigate({ to: page.path, search: f ? { f } : {} } as never)
  const open = all.find((f) => f.id === search.f)
  if (open) return <FranchisePage franchise={open} onBack={() => go()} onOpen={(t) => peek({ tipo: 'titulo', id: t.id })} />
  const list = all.filter((f) => (!fav || f.favorite) && (!find.trim() || matchesQuery(`${f.name} ${filmsOf(f, titles).map((t) => t.title).join(' ')}`, find)))
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <ToolbarTop tabs={<p className="m-0 text-muted">{all.length === 1 ? '1 coleção' : `${all.length} coleções`}</p>}>
          {all.length > 0 && <FavFilter on={fav} onChange={setFav} label="Só as coleções favoritas" />}
          {all.length > 0 && <SearchBox label="Buscar em Coleções" value={find} onChange={setFind} />}
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus /> Nova coleção
          </Button>
        </ToolbarTop>
        {list.length ? <CollectionCards list={list} titles={titles} onOpen={go} /> : <p className="card item-empty">{all.length ? 'Nenhuma coleção com essa busca.' : 'Junte aqui os filmes que andam juntos, como uma trilogia. Toque em Nova coleção e escolha os filmes.'}</p>}
      </div>
      {creating && <CollectionDialog onClose={() => setCreating(false)} onCreated={go} />}
    </>
  )
}
