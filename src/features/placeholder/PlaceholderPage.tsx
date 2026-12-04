import { Link } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { Card } from '@/design-system/components'
import { Divider, Sprig } from '@/design-system/icons/ornaments'
import { PageHeader } from '../common/PageHeader'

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
      <div className="mx-auto max-w-[1240px] px-4 pt-8 pb-48 tablet:px-8 tablet:pb-36">
        <Card className="mx-auto max-w-xl text-center">
          <Sprig className="mx-auto h-14 w-32" />
          <h2 className="mb-2 mt-2 text-2xl font-semibold">Em construção</h2>
          <p className="mx-auto max-w-md text-sm text-muted">
            A estrutura de <strong className="text-ink">{page.label}</strong> já está pronta: rota, menu, cabeçalho e personalização de aparência por página. As
            funcionalidades serão desenvolvidas quando esta página for especificada.
          </p>
          <Divider className="my-4" />
          <Link to="/configuracoes" search={{ secao: 'aparencia', pagina: page.key }} className="text-sm font-semibold text-brand">
            Personalizar a aparência desta página
          </Link>
        </Card>
      </div>
    </>
  )
}
