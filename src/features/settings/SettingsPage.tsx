import { lazy, Suspense, type ReactNode } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { pageByKey, PAGES } from '@/config/navigation'
import { useCollection } from '@/data/hooks'
import { PageHeader } from '../common/PageHeader'
import { AppearanceEditor } from './AppearanceEditor'
import { ManualPaletteEditor, type ManualTarget } from './ManualPalette'
import { ConfigCards } from './ConfigCards'
import { TrashSection } from './TrashSection'

/** O Cofre só carrega quando a subpágina é aberta. */
const VaultContent = lazy(() => import('../vault/VaultPage').then((m) => ({ default: m.VaultContent })))

/** Sistema (22/12): só uma categoria do menu; Aparência, Configurações, Lixeira e Cofre são páginas comuns. */
function SystemSub({ pageKey, children }: { pageKey: string; children: ReactNode }) {
  const page = pageByKey(pageKey)!
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto max-w-[1240px] px-4 pt-6 pb-48 tablet:px-8 tablet:pb-36">{children}</div>
    </>
  )
}

export const validateAppearanceSearch = (s: Record<string, unknown>): { pagina?: string; paleta?: string } => ({
  ...(typeof s.pagina === 'string' && PAGES.some((p) => p.key === s.pagina) ? { pagina: s.pagina } : {}),
  ...(typeof s.paleta === 'string' && /^[\w-]{1,40}$/.test(s.paleta) ? { paleta: s.paleta } : {}),
})

/** Aparência; com `?paleta=nova` (ou o id de uma paleta dela) abre a página de criar a paleta, sem perder o que estava sendo mudado. */
export function AppearancePage() {
  const search = useSearch({ strict: false }) as { pagina?: string; paleta?: string }
  const navigate = useNavigate()
  const mine = useCollection('palettes')
  const go = (paleta?: string) => void navigate({ to: '/sistema/aparencia', search: { pagina: search.pagina, paleta } as never })
  const editing = mine.data?.find((p) => p.id === search.paleta)
  const target: ManualTarget | null = search.paleta === 'nova' ? { mode: 'new' } : editing ? { mode: 'edit', id: editing.id, name: editing.name, tokens: editing.tokens } : null
  const page = pageByKey('aparencia')!
  return (
    <>
      {target && (
        <>
          <PageHeader page={{ ...page, key: 'aparencia-paleta', parent: 'aparencia', label: editing ? `Editar ${editing.name}` : 'Criar minha paleta', summary: 'Cada cor mostra onde aparece.' }} />
          <div className="mx-auto max-w-[1240px] px-4 pt-6 pb-48 tablet:px-8 tablet:pb-36">
            <ManualPaletteEditor key={search.paleta} target={target} onClose={() => go()} />
          </div>
        </>
      )}
      <div hidden={!!target}>
        <SystemSub pageKey="aparencia">
          <AppearanceEditor initialPage={search.pagina ?? null} onManual={go} />
        </SystemSub>
      </div>
    </>
  )
}

export function TrashPage() {
  return (
    <SystemSub pageKey="lixeira">
      <TrashSection />
    </SystemSub>
  )
}

export function VaultSystemPage() {
  return (
    <SystemSub pageKey="cofre">
      <Suspense fallback={<p className="text-muted">Abrindo…</p>}>
        <VaultContent />
      </Suspense>
    </SystemSub>
  )
}

/** Configurações (27/12): conta e sincronização, os dados dela, horário e clima, e as informações do aplicativo. */
export function ConfigPage() {
  return (
    <SystemSub pageKey="configuracoes">
      <ConfigCards />
    </SystemSub>
  )
}
