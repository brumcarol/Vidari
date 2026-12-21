import { Link } from '@tanstack/react-router'
import { childrenOf, pageByKey } from '@/config/navigation'
import { Card } from '@/design-system/components'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { SpiritPanel } from '../spirit/SpiritPanel'

/**
 * Página provisória. A rota, o menu, o cabeçalho e a personalização já
 * funcionam; o conteúdo será construído quando a página for especificada.
 */
export function PlaceholderPage({ pageKey }: { pageKey: string }) {
  const page = pageByKey(pageKey)
  if (!page) return null
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-6 px-4 pt-6 pb-48 tablet:px-8 tablet:pb-36">
        <SubpageHub parent={page.key} label={`Partes de ${page.label}`} info={Object.fromEntries(childrenOf(page.key).map((c) => [c.key, c.stage === 'ready' ? null : 'em construção']))} />
        {page.key === 'espiritualidade' ? (
          <SpiritPanel />
        ) : (
        <Card className="mx-auto max-w-xl text-center">
          <h2 className="mb-2 mt-2 text-2xl font-semibold">Em construção</h2>
          <p className="mx-auto max-w-md text-sm text-muted">
            A estrutura de <strong className="text-ink">{page.label}</strong> já está pronta: rota, menu, cabeçalho e personalização de aparência por página. As
            funcionalidades serão desenvolvidas quando esta página for especificada.
          </p>
          <div className="my-4" />
          <Link to="/sistema/aparencia" search={{ pagina: page.key } as never} className="text-sm font-semibold text-brand">
            Personalizar a aparência desta página
          </Link>
        </Card>
        )}
      </div>
    </>
  )
}
