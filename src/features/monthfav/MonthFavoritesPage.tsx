import { useEffect, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { useMonthFavorites } from './data'
import { Detail } from './Detail'
import { MonthEdition } from './Edition'
import { Archive, Compare, Numbers } from './Past'
import { SettingsTab } from './SettingsTab'
import { Pills } from './ui'
import './monthfav.css'

const TABS = [['edicao', 'Edição do mês'], ['arquivo', 'Arquivo'], ['comparar', 'Comparar'], ['numeros', 'Números'], ['ajustes', 'Categorias e perguntas']] as const
type Tab = (typeof TABS)[number][0]
type Search = { m?: string; f?: string; parte?: string }

/** Favoritos do Mês (28/12): uma edição por mês, com o que ela mais gostou, ligado aos registros do app. */
export function MonthFavoritesPage() {
  const search = useSearch({ strict: false }) as Search
  const navigate = useNavigate()
  const favs = useMonthFavorites()
  const [editing, setEditing] = useState(false)
  const month = search.m ?? todayISO().slice(0, 7)
  const tab = (TABS.some(([k]) => k === search.parte) ? search.parte : 'edicao') as Tab
  const item = tab === 'edicao' && search.f ? favs.items.find((i) => i.id === search.f) : undefined
  const go = (s: Search) => void navigate({ to: '/palavras/favoritos-do-mes', search: s } as never)
  const open = (m: string, f?: string) => (setEditing(false), go({ m, ...(f ? { f } : {}) }))
  // trocar de tela começa do alto
  useEffect(() => void window.scrollTo({ top: 0, behavior: 'instant' }), [search.f, search.parte])
  return (
    <>
      <PageHeader page={pageByKey('favoritos-do-mes')!} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36 fm-page">
        <Pills label="Partes dos Favoritos do Mês" tabs value={tab} options={TABS} onChange={(k) => go({ ...(search.m ? { m: search.m } : {}), ...(k === 'edicao' ? {} : { parte: k }) })} />
        {favs.failed ? (
          <p className="fm-none">Não deu para carregar os favoritos agora. Confira a internet e recarregue a página.</p>
        ) : !favs.ready ? (
          <p className="fm-none">Carregando…</p>
        ) : tab === 'arquivo' ? (
          <Archive favs={favs} onOpen={open} />
        ) : tab === 'comparar' ? (
          <Compare favs={favs} month={month} onOpen={open} />
        ) : tab === 'numeros' ? (
          <Numbers favs={favs} month={month} onOpen={open} />
        ) : tab === 'ajustes' ? (
          <SettingsTab favs={favs} />
        ) : item ? (
          <Detail key={item.id} favs={favs} item={item} editing={editing} onEditing={setEditing} onBack={() => open(item.month)} onMonth={open} />
        ) : (
          <MonthEdition key={month} favs={favs} month={month} onMonth={(m) => open(m)} onOpen={(f) => open(month, f)} />
        )}
      </div>
    </>
  )
}
