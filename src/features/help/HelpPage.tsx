import { Link } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { Card } from '@/design-system/components'
import { PageHeader } from '../common/PageHeader'

const FAQ = [
  { q: 'Meus dados estão salvos na nuvem?', a: 'Ainda não. Até o Supabase ser conectado, o VIDARI funciona no modo local temporário e os dados ficam só neste navegador. A conexão será feita numa próxima etapa, com orientação passo a passo.' },
  { q: 'Como mudo as cores ou a fonte?', a: 'Em Configurações › Aparência. Você pode aplicar no app inteiro ou só em algumas páginas.' },
  { q: 'Posso mudar as cores dos pilares?', a: 'Sim, no grupo “Cores dos pilares”. Elas não mudam sozinhas quando você troca a paleta geral.' },
  { q: 'Como instalo no celular?', a: 'Veja o tópico “Instalar o VIDARI no celular” no Guia.' },
]

export function HelpPage() {
  return (
    <>
      <PageHeader page={pageByKey('ajuda')!} />
      <div className="mx-auto max-w-3xl px-4 pt-8 pb-48 tablet:px-8 tablet:pb-36">
        <Card title="Perguntas frequentes">
          {FAQ.map((f) => (
            <details key={f.q} className="border-t border-line py-3 first:border-0">
              <summary className="cursor-pointer font-semibold">{f.q}</summary>
              <p className="mb-0 mt-2 text-sm text-muted">{f.a}</p>
            </details>
          ))}
        </Card>
        <p className="mt-4 text-sm text-muted">
          Para entender cada página em detalhe, consulte o{' '}
          <Link to="/guia" className="font-semibold text-brand">
            Guia
          </Link>
          .
        </p>
      </div>
    </>
  )
}
