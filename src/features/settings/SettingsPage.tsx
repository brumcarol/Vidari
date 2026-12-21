import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { childrenOf, pageByKey, PAGES } from '@/config/navigation'
import { LOCALE } from '@/config/locale'
import { Button, Card } from '@/design-system/components'
import { SelectField } from '@/design-system/components/Field'
import { getAdapter } from '@/data'
import { DEFAULT_REGION, formatCurrency, formatLongDate, formatTime, dateShort, todayISO, type RegionPrefs } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { AppearanceEditor } from './AppearanceEditor'
import { canUseDemo, clearDemo, hasDemo, loadDemo } from './demo-data'
import { TrashSection } from './TrashSection'
import { SpeedCheckCard } from './SpeedCheck'
import { GUIDE_AREAS, GuideContent, type GuideArea } from '../guide/GuidePage'
import { supabase } from '@/data/supabase-client'
import { hasUnsavedChanges, resetWriteQueue, useWriteQueue } from '@/data/write-queue'
import { stopWatchingAll } from '@/data/hooks'

/** O Cofre só carrega quando a subpágina é aberta. */
const VaultContent = lazy(() => import('../vault/VaultPage').then((m) => ({ default: m.VaultContent })))

/**
 * Sistema (21/12): a página é o resumo com os cartões das cinco subpáginas (Aparência, Configurações,
 * Lixeira, Guia e Cofre), como a Casa e os pilares; cada subpágina tem endereço próprio (/sistema/…).
 */
export function SystemHome() {
  const page = pageByKey('sistema')!
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-6 px-4 pt-6 pb-48 tablet:px-8 tablet:pb-36">
        <SubpageHub parent="sistema" label="Partes do Sistema" info={Object.fromEntries(childrenOf('sistema').map((c) => [c.key, c.summary]))} />
      </div>
    </>
  )
}

function SystemSub({ pageKey, children }: { pageKey: string; children: ReactNode }) {
  const page = pageByKey(pageKey)!
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto max-w-[1240px] px-4 pt-6 pb-48 tablet:px-8 tablet:pb-36">{children}</div>
    </>
  )
}

export const validateAppearanceSearch = (s: Record<string, unknown>): { pagina?: string } => (typeof s.pagina === 'string' && PAGES.some((p) => p.key === s.pagina) ? { pagina: s.pagina } : {})
export function AppearancePage() {
  const search = useSearch({ strict: false }) as { pagina?: string }
  return (
    <SystemSub pageKey="aparencia">
      <AppearanceEditor initialPage={search.pagina ?? null} />
    </SystemSub>
  )
}

export function TrashPage() {
  return (
    <SystemSub pageKey="lixeira">
      <TrashSection />
    </SystemSub>
  )
}

export const validateGuideSearch = (s: Record<string, unknown>): { topico?: GuideArea; q?: string } => ({
  ...(GUIDE_AREAS.some((a) => a.key === s.topico) ? { topico: s.topico as GuideArea } : {}),
  ...(typeof s.q === 'string' && s.q ? { q: s.q.slice(0, 80) } : {}),
})
export function GuideSystemPage() {
  const search = useSearch({ strict: false }) as { topico?: GuideArea; q?: string }
  const navigate = useNavigate()
  const [q, setQ] = useState(search.q ?? '')
  return (
    <SystemSub pageKey="guia">
      <GuideContent
        area={search.topico ?? 'comeco'}
        q={q}
        onChange={(n) => {
          if (n.q !== undefined) setQ(n.q)
          const topico = n.area ?? search.topico
          void navigate({ to: '/sistema/guia', search: { ...(topico ? { topico } : {}), ...(n.q ? { q: n.q } : {}) } as never, replace: !n.area })
        }}
      />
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

/** Configurações: idioma e região (com as três escolhas), conta e sessão, conexão, lentidão, exemplos e sobre. */
export function ConfigPage() {
  return (
    <SystemSub pageKey="configuracoes">
      <div className="config-grid">
        <RegionCard />
        <div className="flex flex-col gap-4">
          <AccountCard />
          <SyncCard />
        </div>
        <SpeedCheckCard />
        <DemoCard />
        <Card title="Sobre o VIDARI">
          <p className="m-0 text-sm">Versão {__APP_VERSION__}.</p>
        </Card>
      </div>
    </SystemSub>
  )
}

function RegionCard() {
  const { value, save } = usePreference<RegionPrefs>('regiao', DEFAULT_REGION)
  const now = new Date()
  const today = todayISO()
  return (
    <Card title="Idioma e região">
      <dl className="config-list">
        <dt>Idioma</dt>
        <dd>
          Português (Brasil) <small>· o app é só em português</small>
        </dd>
        <dt>País e região</dt>
        <dd>Brasil</dd>
        <dt>Fuso horário</dt>
        <dd>
          Brasília <small>({LOCALE.timeZone})</small>
        </dd>
        <dt>Moeda</dt>
        <dd>Real · {formatCurrency(1234.5)}</dd>
      </dl>
      <p className="mb-3 mt-2 text-xs text-muted">Idioma, fuso e moeda ficam fixos: o VIDARI todo foi feito assim, e trocar mexeria nas contas de Finanças e nos horários.</p>
      <div className="grid gap-3">
        <SelectField
          label="Formato de horário"
          value={value.hour12 ? '12' : '24'}
          onChange={(e) => save({ hour12: e.target.value === '12' })}
          options={[
            { value: '24', label: '24 horas (14:30)' },
            { value: '12', label: '12 horas (2:30 pm)' },
          ]}
        />
        <SelectField
          label="Primeiro dia da semana"
          value={String(value.weekStart)}
          onChange={(e) => save({ weekStart: e.target.value === '1' ? 1 : 0 })}
          options={[
            { value: '0', label: 'Domingo' },
            { value: '1', label: 'Segunda-feira' },
          ]}
        />
        <SelectField
          label="Formato de data"
          value={value.dateStyle}
          onChange={(e) => save({ dateStyle: e.target.value === 'texto' ? 'texto' : 'numero' })}
          options={[
            { value: 'numero', label: 'Com números (21/12)' },
            { value: 'texto', label: 'Com o mês escrito (21 dez)' },
          ]}
        />
      </div>
      <p className="mb-0 mt-3 text-sm" role="status">
        Agora: <b>{formatTime(now)}</b> · <span className="first-letter:uppercase">{formatLongDate(now)}</span> · {dateShort(today)}
      </p>
    </Card>
  )
}

function AccountCard() {
  const qc = useQueryClient()
  const [email, setEmail] = useState<string | null>(null)
  const [since, setSince] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    void supabase?.auth.getSession().then(({ data }) => {
      if (!alive) return
      setEmail(data.session?.user.email ?? null)
      setSince(data.session?.user.last_sign_in_at ?? null)
    })
    return () => {
      alive = false
    }
  }, [])
  if (getAdapter().kind !== 'supabase')
    return (
      <Card title="Conta e sessão">
        <p className="m-0 text-sm text-muted">Sem conta neste modo: os dados ficam só neste navegador.</p>
      </Card>
    )
  return (
    <Card title="Conta e sessão">
      <dl className="config-list mb-3">
        <dt>Conta</dt>
        <dd className="break-all">{email ?? '…'}</dd>
        {since && (
          <>
            <dt>Entrou em</dt>
            <dd>{dateShort(since.slice(0, 10))}</dd>
          </>
        )}
      </dl>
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
    </Card>
  )
}

function SyncCard() {
  const kind = getAdapter().kind
  const { queue, failed, offline, lastSavedAt } = useWriteQueue()
  const state = failed.length
    ? `${failed.length === 1 ? '1 alteração não foi salva' : `${failed.length} alterações não foram salvas`} (o selo no alto tem “Tentar de novo”)`
    : offline && queue.length
      ? `Sem internet · ${queue.length === 1 ? '1 mudança esperando' : `${queue.length} mudanças esperando`} a conexão`
      : queue.length
        ? 'Salvando…'
        : 'Tudo salvo ✓'
  return (
    <Card title="Conexão e sincronização">
      {kind === 'supabase' ? (
        <dl className="config-list">
          <dt>Banco</dt>
          <dd>Supabase · conectado ✓</dd>
          <dt>Situação</dt>
          <dd>{state}</dd>
          {lastSavedAt && (
            <>
              <dt>Último salvamento</dt>
              <dd>{formatTime(new Date(lastSavedAt))}</dd>
            </>
          )}
        </dl>
      ) : (
        <p className="m-0 text-sm">
          <strong>Modo local temporário.</strong> O Supabase não está conectado neste endereço, então os dados ficam somente neste navegador.
        </p>
      )}
      <p className="mb-0 mt-3 text-xs text-muted">Nenhuma chave ou senha aparece aqui, e nada técnico muda sozinho.</p>
    </Card>
  )
}

function DemoCard() {
  const qc = useQueryClient()
  const [demo, setDemo] = useState(hasDemo())
  const [busy, setBusy] = useState(false)
  if (!canUseDemo()) return null
  return (
    <Card title="Exemplos de demonstração">
      <p className="mt-0 text-sm text-muted">
        Carrega alguns itens fictícios (marcados como “exemplo”) para ver o Dashboard funcionando: marcar tarefas e hábitos, atrasos e resumo dos pilares. Só existem neste
        navegador e podem ser apagados quando quiser.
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
  )
}
