import { lazy, Suspense, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { pageByKey } from '@/config/navigation'
import { LOCALE } from '@/config/locale'
import { Button, Card, PillGroup } from '@/design-system/components'
import { getAdapter } from '@/data'
import { formatCurrency, formatLongDate, formatTime } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { AppearanceEditor } from './AppearanceEditor'
import { canUseDemo, clearDemo, hasDemo, loadDemo } from './demo-data'
import { TrashSection } from './TrashSection'

/** O Cofre só carrega quando a aba é aberta. */
const VaultContent = lazy(() => import('../vault/VaultPage').then((m) => ({ default: m.VaultContent })))
import { SpeedCheckCard } from './SpeedCheck'
import { BookMarked, KeyRound, MessageCircleQuestion, Palette, Settings, Trash2 } from 'lucide-react'
import { GuideContent } from '../guide/GuidePage'
import { HelpContent } from '../help/HelpPage'
import { supabase } from '@/data/supabase-client'
import { hasUnsavedChanges, resetWriteQueue } from '@/data/write-queue'
import { stopWatchingAll } from '@/data/hooks'

export type SystemTab = 'aparencia' | 'configuracoes' | 'lixeira' | 'guia' | 'ajuda' | 'cofre'
export type SettingsSection = 'regiao' | 'dados' | 'sobre'
export const SYSTEM_TABS: { key: SystemTab; label: string; icon: typeof Palette }[] = [
  { key: 'aparencia', label: 'Aparência', icon: Palette },
  { key: 'configuracoes', label: 'Configurações', icon: Settings },
  { key: 'lixeira', label: 'Lixeira', icon: Trash2 },
  { key: 'guia', label: 'Guia', icon: BookMarked },
  { key: 'ajuda', label: 'Ajuda', icon: MessageCircleQuestion },
  { key: 'cofre', label: 'Cofre', icon: KeyRound },
]
export const SETTINGS_SECTIONS: { key: SettingsSection; label: string }[] = [
  { key: 'regiao', label: 'Idioma e região' },
  { key: 'dados', label: 'Dados e conta' },
  { key: 'sobre', label: 'Sobre' },
]
export type SystemSearch = { aba?: SystemTab; secao?: SettingsSection; pagina?: string }

/** Sistema: Aparência, Configurações, Lixeira, Guia e Ajuda numa página só, em abas (nenhuma aparece no menu). */
export function SettingsPage() {
  const search = useSearch({ from: '/sistema' })
  const navigate = useNavigate({ from: '/sistema' })
  const tab: SystemTab = search.aba ?? (search.secao ? 'configuracoes' : 'aparencia')
  const section = search.secao ?? 'regiao'
  const page = pageByKey('sistema')!

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto max-w-[1240px] px-4 pt-6 pb-48 tablet:px-8 tablet:pb-36">
        <PillGroup active={tab} className="system-tabs mb-5" role="tablist" aria-label="Partes do Sistema">
          {SYSTEM_TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => void navigate({ search: { aba: t.key } })}>
              <t.icon aria-hidden />
              {t.label}
            </button>
          ))}
        </PillGroup>
        {tab === 'aparencia' && <AppearanceEditor initialPage={search.pagina ?? null} />}
        {tab === 'configuracoes' && (
          <>
            <div className="system-subtabs mb-5" role="tablist" aria-label="Seções de Configurações">
              {SETTINGS_SECTIONS.map((s) => (
                <button key={s.key} type="button" role="tab" aria-selected={section === s.key} onClick={() => void navigate({ search: { aba: 'configuracoes', secao: s.key } })}>
                  {s.label}
                </button>
              ))}
            </div>
            {section === 'regiao' && <RegionSection />}
            {section === 'dados' && <DataSection />}
            {section === 'sobre' && <AboutSection />}
          </>
        )}
        {tab === 'lixeira' && <TrashSection />}
        {tab === 'guia' && <GuideContent />}
        {tab === 'ajuda' && <HelpContent />}
        {tab === 'cofre' && (
          <Suspense fallback={<p className="text-muted">Abrindo…</p>}>
            <VaultContent />
          </Suspense>
        )}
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
                stopWatchingAll()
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
      <SpeedCheckCard />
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
