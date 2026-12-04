import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { pageByKey } from '@/config/navigation'
import { LOCALE } from '@/config/locale'
import { Button, Card } from '@/design-system/components'
import { getAdapter } from '@/data'
import { formatCurrency, formatLongDate, formatTime } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { AppearanceEditor } from './AppearanceEditor'
import { canUseDemo, clearDemo, hasDemo, loadDemo } from './demo-data'
import { TrashSection } from './TrashSection'
import { supabase } from '@/data/supabase-client'
import { hasUnsavedChanges, resetWriteQueue } from '@/data/write-queue'

export type SettingsSection = 'aparencia' | 'regiao' | 'dados' | 'lixeira' | 'sobre'
const SECTIONS: { key: SettingsSection; label: string }[] = [
  { key: 'aparencia', label: 'Aparência' },
  { key: 'regiao', label: 'Idioma e região' },
  { key: 'dados', label: 'Dados e conta' },
  { key: 'lixeira', label: 'Lixeira' },
  { key: 'sobre', label: 'Sobre' },
]

export function SettingsPage() {
  const search = useSearch({ from: '/configuracoes' })
  const navigate = useNavigate({ from: '/configuracoes' })
  const section = search.secao ?? 'aparencia'
  const page = pageByKey('configuracoes')!

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto max-w-[1240px] px-4 pt-6 pb-48 tablet:px-8 tablet:pb-36">
        <div className="segmented mb-6" role="tablist" aria-label="Seções">
          {SECTIONS.map((s) => (
            <button key={s.key} role="tab" aria-checked={section === s.key} onClick={() => void navigate({ search: { secao: s.key } })}>
              {s.label}
            </button>
          ))}
        </div>
        {section === 'aparencia' && <AppearanceEditor initialPage={search.pagina ?? null} />}
        {section === 'regiao' && <RegionSection />}
        {section === 'dados' && <DataSection />}
        {section === 'lixeira' && <TrashSection />}
        {section === 'sobre' && <AboutSection />}
      </div>
    </>
  )
}

function RegionSection() {
  const now = new Date()
  return (
    <Card title="Idioma e região" className="max-w-xl">
      <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted">Idioma</dt>
        <dd className="m-0">Português (Brasil)</dd>
        <dt className="text-muted">Fuso horário</dt>
        <dd className="m-0">Brasília ({LOCALE.timeZone})</dd>
        <dt className="text-muted">Horário</dt>
        <dd className="m-0">24 horas · agora {formatTime(now)}</dd>
        <dt className="text-muted">Data</dt>
        <dd className="m-0 first-letter:uppercase">{formatLongDate(now)}</dd>
        <dt className="text-muted">Moeda</dt>
        <dd className="m-0">Real · {formatCurrency(1234.5)}</dd>
        <dt className="text-muted">Semana começa</dt>
        <dd className="m-0">Domingo</dd>
      </dl>
    </Card>
  )
}

function DataSection() {
  const kind = getAdapter().kind
  const qc = useQueryClient()
  const [demo, setDemo] = useState(hasDemo())
  const [busy, setBusy] = useState(false)
  return (
    <div className="grid max-w-3xl gap-4">
      <Card title="Conexão">
        {kind === 'supabase' ? (
          <div className="text-sm">
            <p className="mt-0">Conectado ao Supabase. Seus dados ficam guardados na nuvem, são salvos automaticamente e sincronizam entre todos os seus dispositivos.</p>
            <Button
              variant="secondary"
              onClick={async () => {
                if (hasUnsavedChanges() && !window.confirm('Há alterações ainda não salvas. Sair mesmo assim?')) return
                resetWriteQueue()
                qc.clear()
                await supabase?.auth.signOut()
              }}
            >
              Sair da conta neste aparelho
            </Button>
          </div>
        ) : (
          <div className="text-sm">
            <p className="mt-0">
              <strong>Modo local temporário.</strong> O Supabase ainda não foi conectado, então os dados ficam somente neste navegador. Esta não é a solução
              definitiva: na etapa de conexão, você será orientada a criar o projeto no Supabase e o VIDARI passará a guardar tudo na nuvem, com login e
              sincronização entre dispositivos.
            </p>
          </div>
        )}
      </Card>
      {canUseDemo() && (
        <Card title="Exemplos de demonstração">
          <p className="mt-0 text-sm text-muted">
            Carrega alguns itens fictícios (marcados como “exemplo”) para ver o Dashboard funcionando: marcar tarefas e hábitos, atrasos e resumo dos pilares. Só
            existem neste navegador e podem ser apagados quando quiser.
          </p>
          <Button
            variant={demo ? 'secondary' : 'primary'}
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              if (demo) await clearDemo()
              else await loadDemo()
              await qc.invalidateQueries()
              setDemo(!demo)
              setBusy(false)
            }}
          >
            {demo ? 'Apagar exemplos' : 'Carregar exemplos'}
          </Button>
        </Card>
      )}
    </div>
  )
}

function AboutSection() {
  return (
    <Card title="Sobre o VIDARI" className="max-w-xl">
      <p className="m-0 text-sm">Versão {__APP_VERSION__} · fundação (Etapa B).</p>
    </Card>
  )
}
