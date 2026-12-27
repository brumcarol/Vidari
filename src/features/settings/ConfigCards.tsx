import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { CalendarCheck, CalendarDays, CircleCheck, Clock, CloudSun, Download, HardDrive, LogOut, Smartphone, Trash2, type LucideIcon } from 'lucide-react'
import { getAdapter } from '@/data'
import { stopWatchingAll } from '@/data/hooks'
import { supabase } from '@/data/supabase-client'
import { hasUnsavedChanges, resetWriteQueue, useWriteQueue } from '@/data/write-queue'
import { dateShort, DEFAULT_REGION, formatCurrency, formatLongDate, formatTime, todayISO, type RegionPrefs } from '@/lib/format'
import { SPEED_SECONDS } from '@/lib/speedcheck'
import { usePreference } from '../prefs/usePreference'
import { CityPicker } from '../weather/WeatherParts'
import { useCity } from '../weather/useWeather'
import { clearTemporary, countItems, downloadCopy, formatBytes, mediaSize, pingDatabase } from './dataTools'
import { canUseDemo, clearDemo, hasDemo, loadDemo } from './demo-data'
import { SpeedCheck } from './SpeedCheck'

const G = '#3f7a5c'
const B = '#3f6799'
const V = '#6b4a9a'

function CfgCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="vi-card cfg-card" aria-label={title}>
      <h2>{title}</h2>
      {children}
    </section>
  )
}

function Row({ icon: I, c, title, sub, children }: { icon: LucideIcon; c: string; title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <li className="fin-line cfg-row" style={{ '--c': c } as CSSProperties}>
      <i className="fin-dot" aria-hidden>
        <I />
      </i>
      <span>
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      {children}
    </li>
  )
}

const cloud = () => getAdapter().kind === 'supabase'
const installed = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const NO_ANSWER = 'Não deu agora. Veja a internet e tente de novo.'

export function ConfigCards() {
  return (
    <div className="cfg">
      <AccountCard />
      <DataCard />
      <RegionCard />
      <AboutCard />
      <DemoCard />
    </div>
  )
}

function AccountCard() {
  const qc = useQueryClient()
  const { queue, failed, offline, lastSavedAt } = useWriteQueue()
  const [email, setEmail] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    void supabase?.auth.getSession().then(({ data }) => alive && setEmail(data.session?.user.email ?? null))
    return () => {
      alive = false
    }
  }, [])
  const title = !cloud() ? 'Guardado só neste navegador' : failed.length ? 'Algo não foi salvo' : queue.length ? (offline ? 'Sem internet' : 'Salvando…') : 'Tudo salvo na nuvem'
  const sub = !cloud()
    ? 'modo local temporário, sem conta'
    : failed.length
      ? `${failed.length === 1 ? '1 mudança' : `${failed.length} mudanças`}: toque no selo do alto para tentar de novo`
      : queue.length
        ? `${queue.length === 1 ? '1 mudança' : `${queue.length} mudanças`} na fila`
        : lastSavedAt
          ? `última vez às ${formatTime(new Date(lastSavedAt))}`
          : 'nada esperando para salvar'
  return (
    <CfgCard title="Conta e sincronização">
      <ul className="fin-lines">
        <Row icon={CircleCheck} c={G} title={title} sub={sub} />
        <Row icon={Smartphone} c={B} title="Neste aparelho" sub={installed() ? 'instalado como aplicativo' : 'aberto no navegador; dá para instalar pelo menu dele'} />
        {cloud() && (
          <Row icon={LogOut} c={V} title="Sessão" sub={email ?? 'conectada'}>
            <Button
              size="sm"
              variant="secondary"
              aria-label="Sair da conta neste aparelho"
              onClick={async () => {
                if (hasUnsavedChanges() && !window.confirm('Há alterações ainda não salvas. Sair mesmo assim?')) return
                resetWriteQueue()
                stopWatchingAll()
                qc.clear()
                await supabase?.auth.signOut()
              }}
            >
              Sair
            </Button>
          </Row>
        )}
      </ul>
    </CfgCard>
  )
}

function DataCard() {
  const navigate = useNavigate()
  const [busy, setBusy] = useState<'copia' | 'fotos' | null>(null)
  const [space, setSpace] = useState<string | null>(null)
  const run = async (what: 'copia' | 'fotos', fn: () => Promise<void>) => {
    setBusy(what)
    try {
      await fn()
    } catch {
      toast({ message: NO_ANSWER })
    }
    setBusy(null)
  }
  return (
    <CfgCard title="Seus dados">
      <ul className="fin-lines">
        <Row icon={Download} c={G} title="Baixar uma cópia de tudo" sub="um arquivo para você guardar; as fotos não vão junto">
          <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => run('copia', async () => void toast({ message: `Cópia baixada: ${await downloadCopy()} registros.` }))}>
            {busy === 'copia' ? 'Juntando…' : 'Baixar'}
          </Button>
        </Row>
        <Row icon={HardDrive} c={B} title="Espaço das fotos" sub={space ?? (cloud() ? 'quanto já foi usado' : 'só com a nuvem ligada')}>
          {cloud() && (
            <Button
              size="sm"
              variant="secondary"
              disabled={!!busy}
              onClick={() =>
                run('fotos', async () => {
                  const m = await mediaSize()
                  setSpace(m ? `${formatBytes(m.bytes)} em ${m.files === 1 ? '1 arquivo' : `${m.files} arquivos`}` : 'sem conta')
                })
              }
            >
              {busy === 'fotos' ? 'Somando…' : 'Ver'}
            </Button>
          )}
        </Row>
        <Row icon={Trash2} c={V} title="Lixeira" sub="o que você apagou">
          <Button size="sm" variant="secondary" aria-label="Abrir a Lixeira" onClick={() => navigate({ to: '/sistema/lixeira' })}>
            Abrir
          </Button>
        </Row>
      </ul>
    </CfgCard>
  )
}

function RegionCard() {
  const { value, save } = usePreference<RegionPrefs>('regiao', DEFAULT_REGION)
  const city = useCity().value
  const [open, setOpen] = useState(false)
  const now = new Date()
  return (
    <CfgCard title="Idioma, horário e clima">
      <ul className="fin-lines">
        <Row icon={Clock} c={B} title="Horário" sub="de Brasília">
          <select className="input cfg-pick" aria-label="Formato de horário" value={value.hour12 ? '12' : '24'} onChange={(e) => save({ hour12: e.target.value === '12' })}>
            <option value="24">24 horas</option>
            <option value="12">12 horas</option>
          </select>
        </Row>
        <Row icon={CalendarDays} c={B} title="A semana começa" sub="no calendário e nas rotinas">
          <select className="input cfg-pick" aria-label="Primeiro dia da semana" value={String(value.weekStart)} onChange={(e) => save({ weekStart: e.target.value === '1' ? 1 : 0 })}>
            <option value="0">no domingo</option>
            <option value="1">na segunda</option>
          </select>
        </Row>
        <Row icon={CalendarCheck} c={B} title="Data" sub={formatLongDate(now)}>
          <select className="input cfg-pick" aria-label="Formato de data" value={value.dateStyle} onChange={(e) => save({ dateStyle: e.target.value === 'texto' ? 'texto' : 'numero' })}>
            <option value="numero">21/12</option>
            <option value="texto">21 dez</option>
          </select>
        </Row>
        <Row icon={CloudSun} c={B} title="Cidade do clima" sub={city.name || 'nenhuma escolhida'}>
          <Button size="sm" variant="secondary" aria-expanded={open} onClick={() => setOpen((x) => !x)}>
            {open ? 'Fechar' : 'Escolher'}
          </Button>
        </Row>
      </ul>
      {open && <CityPicker onPicked={() => setOpen(false)} />}
      <p className="cfg-fixed" role="status">
        Português do Brasil · {formatCurrency(1234.5)} · Agora: {formatTime(now)}, {dateShort(todayISO())}
      </p>
    </CfgCard>
  )
}

/** Informações técnicas: cada quadradinho responde na hora, sem mudar nada sozinho. */
function AboutCard() {
  const [ping, setPing] = useState<string | null>(null)
  const [counts, setCounts] = useState<[string, number][] | null>(null)
  const [memory, setMemory] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const measure = async () => {
    const e = await navigator.storage?.estimate?.().catch(() => null)
    setMemory(e?.usage != null ? `${formatBytes(e.usage)} usados neste aparelho` : 'este navegador não informa')
  }
  useEffect(() => {
    let alive = true
    void navigator.storage?.estimate?.().then((e) => alive && e.usage != null && setMemory(`${formatBytes(e.usage)} usados neste aparelho`), () => {})
    return () => {
      alive = false
    }
  }, [])
  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what)
    try {
      await fn()
    } catch {
      toast({ message: NO_ANSWER })
    }
    setBusy(null)
  }
  const built = new Date(__BUILD_DATE__)
  const version = `${__APP_VERSION__}, de ${built.toLocaleDateString('pt-BR')} às ${formatTime(built)}`
  const total = counts?.reduce((n, [, x]) => n + x, 0)
  return (
    <section className="vi-card cfg-card is-wide" aria-label="Sobre o aplicativo">
      <h2>Sobre o aplicativo</h2>
      <div className="cfg-tec">
        <div>
          <b>Versão</b>
          <small>{version}</small>
        </div>
        <div>
          <b>Banco de dados</b>
          <small>{ping ?? (cloud() ? 'Supabase, conectado' : 'só neste navegador')}</small>
          <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => run('banco', async () => setPing(`respondeu em ${await pingDatabase()} ms`))}>
            Testar
          </Button>
        </div>
        <div>
          <b>Itens guardados</b>
          <small>{total != null ? `${total} no total` : 'quantos em cada parte'}</small>
          <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => run('itens', async () => setCounts(await countItems()))}>
            {busy === 'itens' ? 'Contando…' : 'Contar'}
          </Button>
        </div>
        <div>
          <b>Memória do aparelho</b>
          <small>{memory ?? 'letras e sons já baixados'}</small>
          <Button
            size="sm"
            variant="secondary"
            disabled={!!busy}
            onClick={() =>
              run('memoria', async () => {
                await clearTemporary()
                await measure()
                toast({ message: 'Temporários apagados. Os seus dados continuam iguais.' })
              })
            }
          >
            Limpar temporários
          </Button>
        </div>
        <div>
          <b>Medir lentidão</b>
          <small>toque e use o app por {SPEED_SECONDS} segundos; só guarda números</small>
          <SpeedCheck />
        </div>
        <div>
          <b>Copiar informações</b>
          <small>para mandar se der problema; sem nada pessoal</small>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              run('copiar', async () => {
                const { queue, failed } = useWriteQueue.getState()
                const text = [`VIDARI ${version}`, `Banco: ${cloud() ? 'nuvem' : 'local'}${ping ? `, ${ping}` : ''}`, `Fila: ${queue.length} esperando, ${failed.length} com erro`, `Aparelho: ${installed() ? 'aplicativo' : 'navegador'}, ${window.innerWidth}×${window.innerHeight}`, memory && `Memória: ${memory}`, navigator.userAgent].filter(Boolean).join('\n')
                await navigator.clipboard.writeText(text)
                toast({ message: 'Informações copiadas. É só colar na conversa.' })
              })
            }
          >
            Copiar
          </Button>
        </div>
      </div>
      {counts && (
        <ul className="cfg-counts" aria-label="Itens em cada parte">
          {counts.map(([name, n]) => (
            <li key={name}>
              {name} <b>{n}</b>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function DemoCard() {
  const qc = useQueryClient()
  const [demo, setDemo] = useState(hasDemo())
  const [busy, setBusy] = useState(false)
  if (!canUseDemo()) return null
  return (
    <CfgCard title="Exemplos de demonstração">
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
    </CfgCard>
  )
}
