import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Copy, ExternalLink, Eye, EyeOff, KeyRound, Lock, LockOpen, Pencil, Plus, Settings2, ShieldCheck, Trash2, Wand2 } from 'lucide-react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { matchesQuery } from '@/lib/search'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'
import { SearchBox } from '../common/SearchBox'
import { createVault, openJSON, recover, sealJSON, strongPassword, unlock, unlockSecrets, type OpenKeys, type VaultKeysRecord } from './crypto'
import { getVaultStore, verifyAccountPassword, type VaultItemRow } from './store'

/**
 * Cofre (21/12): os acessos guardados com criptografia feita no aparelho (ver crypto.ts e D240).
 * Mora só dentro de Sistema; não aparece no menu, na busca, nos blocos, nas notificações nem na Lixeira.
 * Fecha sozinho: ao sair da página, ao trocar de aba e depois de 5 minutos parado.
 * Mostrar ou copiar uma senha pede a senha de novo (conferida no Supabase e na criptografia).
 */

type Meta = { name: string; url: string; login: string; notes: string; cat: string; icon: string }
type Item = { id: string; meta: Meta; row: VaultItemRow }
type Phase = 'loading' | 'setup' | 'locked' | 'recovery' | 'open' | 'error'

const IDLE_MS = 5 * 60_000
const SECRET_GRACE_MS = 2 * 60_000
const REVEAL_MS = 20_000
const CLIPBOARD_MS = 30_000
const metaAad = (id: string) => `vidari-cofre-v1:item:${id}:dados`
const secretAad = (id: string) => `vidari-cofre-v1:item:${id}:senha`
const CATS_AAD = 'vidari-cofre-v1:categorias'
const TINTS = ['#8a3f5c', '#5e4597', '#2f6f8f', '#2f7a55', '#9a5b1f', '#7a4f2f', '#3f5f9a', '#8f3a3a']
const tintOf = (s: string) => TINTS[[...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length]
const safeUrl = (u: string) => {
  const v = u.trim()
  if (!v) return ''
  const full = /^[a-z]+:\/\//i.test(v) ? v : `https://${v}`
  try {
    const x = new URL(full)
    return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : ''
  } catch {
    return ''
  }
}
const shortUrl = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/$/, '')
const isLocal = () => getVaultStore().kind === 'local'

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export function VaultContent() {
  const store = useMemo(() => getVaultStore(), [])
  const [phase, setPhase] = useState<Phase>('loading')
  const [record, setRecord] = useState<VaultKeysRecord | null>(null)
  const [keys, setKeys] = useState<OpenKeys | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [cats, setCats] = useState<string[]>([])
  const [recovery, setRecovery] = useState<string | null>(null)
  const secret = useRef<{ key: CryptoKey; until: number } | null>(null)
  const [revealed, setRevealed] = useState<{ id: string; value: string } | null>(null)
  const [auth, setAuth] = useState<{ what: string; run: (k: CryptoKey) => Promise<void> | void } | null>(null)

  const lock = useCallback(() => {
    secret.current = null
    setKeys(null)
    setItems([])
    setCats([])
    setRevealed(null)
    setAuth(null)
    setRecovery(null)
    setPhase((p) => (p === 'open' ? 'locked' : p))
  }, [])

  // carrega o registro (só coisas cifradas)
  useEffect(() => {
    let alive = true
    store
      .getKeys()
      .then((r) => {
        if (!alive) return
        setRecord(r)
        setPhase(r ? 'locked' : 'setup')
      })
      .catch(() => alive && setPhase('error'))
    return () => {
      alive = false
    }
  }, [store])

  // fecha ao trocar de aba/janela e depois de 5 minutos parado; ao sair da página o componente some e leva tudo junto
  useEffect(() => {
    if (phase !== 'open') return
    let t = window.setTimeout(lock, IDLE_MS)
    const bump = () => {
      window.clearTimeout(t)
      t = window.setTimeout(lock, IDLE_MS)
    }
    const vis = () => document.visibilityState === 'hidden' && lock()
    const evs = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    for (const e of evs) window.addEventListener(e, bump, { passive: true })
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('pagehide', lock)
    return () => {
      window.clearTimeout(t)
      for (const e of evs) window.removeEventListener(e, bump)
      document.removeEventListener('visibilitychange', vis)
      window.removeEventListener('pagehide', lock)
    }
  }, [phase, lock])

  // a senha mostrada some sozinha
  useEffect(() => {
    if (!revealed) return
    const t = window.setTimeout(() => setRevealed(null), REVEAL_MS)
    return () => window.clearTimeout(t)
  }, [revealed])

  const load = useCallback(
    async (rec: VaultKeysRecord, k: OpenKeys) => {
      const rows = await store.listItems()
      const out: Item[] = []
      for (const row of rows) {
        try {
          out.push({ id: row.id, row, meta: await openJSON<Meta>(k.data, { iv: row.meta_iv, ct: row.meta_ct }, metaAad(row.id)) })
        } catch {
          // linha que não abre (alterada fora do app): fica de fora, sem mostrar nada dela
        }
      }
      setItems(out)
      setCats(rec.cats_iv && rec.cats_ct ? await openJSON<string[]>(k.data, { iv: rec.cats_iv, ct: rec.cats_ct }, CATS_AAD).catch(() => []) : [])
    },
    [store],
  )

  const opened = async (rec: VaultKeysRecord, k: OpenKeys) => {
    setRecord(rec)
    setKeys(k)
    await load(rec, k)
    setPhase('open')
  }

  /** Garante a chave de senhas (pede a senha se precisar) e roda a ação. */
  const withSecret = (what: string, run: (k: CryptoKey) => Promise<void> | void) => {
    const s = secret.current
    if (s && s.until > Date.now()) return void run(s.key)
    secret.current = null
    setAuth({ what, run })
  }

  const saveCats = async (next: string[]) => {
    if (!record || !keys) return
    const s = await sealJSON(keys.data, next, CATS_AAD)
    const rec = { ...record, cats_iv: s.iv, cats_ct: s.ct }
    await store.saveKeys(rec, false)
    setRecord(rec)
    setCats(next)
  }

  const saveMeta = async (it: Item, meta: Meta) => {
    if (!keys) return
    const m = await sealJSON(keys.data, meta, metaAad(it.id))
    const row = { ...it.row, meta_iv: m.iv, meta_ct: m.ct }
    await store.saveItem({ id: row.id, meta_iv: row.meta_iv, meta_ct: row.meta_ct, secret_iv: row.secret_iv, secret_ct: row.secret_ct }, false)
    setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, meta, row } : x)))
  }

  return (
    <div className="vault" aria-label="Cofre">
      {phase === 'loading' && <p className="text-muted">Abrindo…</p>}
      {phase === 'error' && <p className="text-muted">Não foi possível abrir o Cofre agora. Verifique a conexão e tente de novo.</p>}
      {phase === 'setup' && <SetupPanel store={store} onDone={async (rec, k, code) => { setRecovery(code); await opened(rec, k) }} />}
      {phase === 'locked' && record && <LockedPanel record={record} onOpen={(k) => void opened(record, k)} onForgot={() => setPhase('recovery')} />}
      {phase === 'recovery' && record && (
        <RecoveryPanel
          record={record}
          onCancel={() => setPhase('locked')}
          onDone={async (rec, k) => {
            await store.saveKeys(rec, false)
            await opened(rec, k)
            toast({ message: 'Cofre aberto com a chave de recuperação e trancado com a senha nova.' })
          }}
        />
      )}
      {phase === 'open' && keys && record && (
        <>
          {recovery && <RecoveryCode code={recovery} onDone={() => setRecovery(null)} />}
          <OpenVault
            items={items}
            cats={cats}
            revealed={revealed}
            onLock={lock}
            onSaveCats={saveCats}
            onSaveMeta={saveMeta}
            withSecret={withSecret}
            dataKey={keys.data}
            store={store}
            setItems={setItems}
            setRevealed={setRevealed}
          />
        </>
      )}
      {auth && record && (
        <AuthDialog
          record={record}
          what={auth.what}
          onCancel={() => setAuth(null)}
          onOk={async (k) => {
            secret.current = { key: k, until: Date.now() + SECRET_GRACE_MS }
            const run = auth.run
            setAuth(null)
            await run(k)
          }}
        />
      )}
    </div>
  )
}

/* ---------------------------------------------------------------- senha */

/** O campo da senha (da conta ou, no modo local, do cofre) e o aviso de erro. */
export function PasswordForm({ label, submit, busy, error, children, after, onSubmit, extra }: { /** depois da senha (ex.: repetir) */ after?: ReactNode; label: string; submit: string; busy: boolean; error: string | null; children?: ReactNode; onSubmit: (pw: string) => void; extra?: ReactNode }) {
  const [pw, setPw] = useState('')
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        if (pw) onSubmit(pw)
        setPw('')
      }}
    >
      {children}
      <TextField label={label} type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
      {after}
      {error && (
        <p className="m-0 text-sm text-[color:var(--v-status-atrasado)]" role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {extra}
        <Button type="submit" disabled={busy}>
          {busy ? 'Conferindo…' : submit}
        </Button>
      </div>
    </form>
  )
}

export const accountLabel = () => (isLocal() ? 'Senha do cofre' : 'Senha do VIDARI')

/** Tentativas: depois de 5 erros seguidos, espera 30 s. */
export function useAttempts() {
  const fails = useRef(0)
  const [waitUntil, setWaitUntil] = useState(0)
  return {
    blocked: () => (waitUntil > Date.now() ? `Muitas tentativas. Espere ${Math.ceil((waitUntil - Date.now()) / 1000)} s e tente de novo.` : null),
    fail: () => {
      fails.current += 1
      if (fails.current >= 5) {
        fails.current = 0
        setWaitUntil(Date.now() + 30_000)
      }
    },
    ok: () => (fails.current = 0),
  }
}

/** Confere de verdade: o Supabase diz se a senha da conta está certa e a criptografia só abre com ela. */
export async function checkPassword(record: VaultKeysRecord, pw: string) {
  const account = await verifyAccountPassword(pw)
  if (!account) return { error: 'Senha incorreta.' }
  const key = await unlockSecrets(record, pw)
  // no modo local não há conta: quem confere é só a criptografia
  if (!key && isLocal()) return { error: 'Senha incorreta.' }
  if (!key) return { error: 'A senha está certa, mas o cofre foi trancado com uma senha antiga. Use “Esqueci / mudei a senha” com a chave de recuperação.' }
  return { key }
}

function AuthDialog({ record, what, onOk, onCancel }: { record: VaultKeysRecord; what: string; onOk: (k: CryptoKey) => void; onCancel: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const tries = useAttempts()
  return (
    <Dialog open onOpenChange={(o) => !o && onCancel()} title="Confirme que é você" description={`Digite a ${isLocal() ? 'senha do cofre' : 'senha da sua conta do VIDARI'} para ${what}.`}>
      <PasswordForm
        label={accountLabel()}
        submit="Confirmar"
        busy={busy}
        error={error}
        extra={
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancelar
          </Button>
        }
        onSubmit={async (pw) => {
          const b = tries.blocked()
          if (b) return setError(b)
          setBusy(true)
          setError(null)
          const r = await checkPassword(record, pw)
          setBusy(false)
          if ('key' in r && r.key) {
            tries.ok()
            onOk(r.key)
          } else {
            tries.fail()
            setError(r.error ?? 'Senha incorreta.')
          }
        }}
      />
    </Dialog>
  )
}

/* ---------------------------------------------------------------- telas trancadas */

function Panel({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="vault-panel card mx-auto flex w-full max-w-md flex-col gap-3">
      <div className="vault-panel-ic" aria-hidden>
        {icon}
      </div>
      <h2 className="m-0 text-center text-3xl font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function LockedPanel({ record, onOpen, onForgot }: { record: VaultKeysRecord; onOpen: (k: OpenKeys) => void; onForgot: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const tries = useAttempts()
  return (
    <Panel icon={<Lock />} title="Cofre fechado">
      <p className="m-0 text-center text-sm text-muted">Para abrir, digite a {isLocal() ? 'senha do cofre' : 'senha da sua conta do VIDARI'}. Ele fecha sozinho depois de 5 minutos parado, ao sair da página ou ao trocar de aba.</p>
      <PasswordForm
        label={accountLabel()}
        submit="Abrir o cofre"
        busy={busy}
        error={error}
        extra={
          <Button type="button" variant="ghost" onClick={onForgot}>
            Esqueci / mudei a senha
          </Button>
        }
        onSubmit={async (pw) => {
          const b = tries.blocked()
          if (b) return setError(b)
          setBusy(true)
          setError(null)
          const r = await checkPassword(record, pw)
          const k = 'key' in r && r.key ? await unlock(record, pw) : null
          setBusy(false)
          if (k) {
            tries.ok()
            onOpen(k)
          } else {
            tries.fail()
            setError(('error' in r && r.error) || 'Senha incorreta.')
          }
        }}
      />
    </Panel>
  )
}

function SetupPanel({ store, onDone }: { store: ReturnType<typeof getVaultStore>; onDone: (rec: VaultKeysRecord, k: OpenKeys, recovery: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pw2, setPw2] = useState('')
  const local = isLocal()
  return (
    <Panel icon={<ShieldCheck />} title="Criar o seu cofre">
      <p className="m-0 text-center text-sm text-muted">
        {local
          ? 'Modo local temporário: crie uma senha só para o cofre (mínimo 8 caracteres). Quando o Supabase estiver ligado, o cofre usa a senha da conta.'
          : 'O cofre vai ser trancado com a senha da sua conta do VIDARI. A criptografia é feita aqui no aparelho: nem o servidor consegue ler o que você guardar.'}
      </p>
      <PasswordForm
        label={accountLabel()}
        submit="Criar o cofre"
        busy={busy}
        error={error}
        onSubmit={async (pw) => {
          setError(null)
          if (local && (pw.length < 8 || pw !== pw2)) return setError(pw.length < 8 ? 'Use pelo menos 8 caracteres.' : 'As duas senhas não são iguais.')
          setBusy(true)
          try {
            if (!(await verifyAccountPassword(pw))) return setError('Senha incorreta.')
            const { record, recovery, keys } = await createVault(pw)
            await store.saveKeys(record, true)
            onDone(record, keys, recovery)
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Não foi possível criar o cofre.')
          } finally {
            setBusy(false)
          }
        }}
        after={local && <TextField label="Repita a senha do cofre" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />}
      />
    </Panel>
  )
}

function RecoveryPanel({ record, onDone, onCancel }: { record: VaultKeysRecord; onDone: (rec: VaultKeysRecord, k: OpenKeys) => Promise<void>; onCancel: () => void }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const tries = useAttempts()
  return (
    <Panel icon={<KeyRound />} title="Abrir com a chave de recuperação">
      <p className="m-0 text-center text-sm text-muted">Use a chave que você anotou quando criou o cofre. Depois ele passa a abrir com a {isLocal() ? 'senha nova do cofre' : 'senha atual da sua conta do VIDARI'}.</p>
      <PasswordForm
        label={isLocal() ? 'Senha nova do cofre' : 'Senha atual do VIDARI'}
        submit="Abrir e trancar de novo"
        busy={busy}
        error={error}
        extra={
          <Button type="button" variant="ghost" onClick={onCancel}>
            Voltar
          </Button>
        }
        onSubmit={async (pw) => {
          const b = tries.blocked()
          if (b) return setError(b)
          setError(null)
          if (isLocal() && pw.length < 8) return setError('Use pelo menos 8 caracteres.')
          setBusy(true)
          try {
            if (!(await verifyAccountPassword(pw))) {
              tries.fail()
              return setError('Senha incorreta.')
            }
            const r = await recover(record, code, pw)
            if (!r) {
              tries.fail()
              return setError('Essa chave de recuperação não abre o cofre. Confira as letras e os números.')
            }
            await onDone(r.record, r.keys)
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Não foi possível abrir o cofre.')
          } finally {
            setBusy(false)
          }
        }}
      >
        <TextField label="Chave de recuperação" autoComplete="off" spellCheck={false} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" value={code} onChange={(e) => setCode(e.target.value)} />
      </PasswordForm>
    </Panel>
  )
}

/** Mostrada uma vez só, logo depois de criar o cofre. */
function RecoveryCode({ code, onDone }: { code: string; onDone: () => void }) {
  const [ok, setOk] = useState(false)
  return (
    <Dialog open onOpenChange={() => undefined} title="Anote a sua chave de recuperação" description="Ela é o único jeito de abrir o cofre se você esquecer ou trocar a senha pelo “esqueci a senha”. Ninguém mais tem essa chave (nem o VIDARI). Anote no papel e guarde num lugar seguro: ela não aparece de novo.">
      <div className="flex flex-col gap-4">
        <p className="vault-recovery m-0" aria-label="Chave de recuperação">
          {code}
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> Anotei a chave num lugar seguro
        </label>
        <div className="flex justify-end">
          <Button disabled={!ok} onClick={onDone}>
            Pronto
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

/* ---------------------------------------------------------------- cofre aberto */

type OpenProps = {
  items: Item[]
  cats: string[]
  revealed: { id: string; value: string } | null
  onLock: () => void
  onSaveCats: (c: string[]) => Promise<void>
  onSaveMeta: (it: Item, m: Meta) => Promise<void>
  withSecret: (what: string, run: (k: CryptoKey) => Promise<void> | void) => void
  dataKey: CryptoKey
  store: ReturnType<typeof getVaultStore>
  setItems: (f: (xs: Item[]) => Item[]) => void
  setRevealed: (r: { id: string; value: string } | null) => void
}

function OpenVault({ items, cats, revealed, onLock, onSaveCats, onSaveMeta, withSecret, dataKey, store, setItems, setRevealed }: OpenProps) {
  const [cat, setCat] = useState<string>('')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Item | 'new' | null>(null)
  const [catsDlg, setCatsDlg] = useState(false)
  const shown = items
    .filter((it) => (!cat ? true : cat === '—' ? !it.meta.cat : it.meta.cat === cat) && (!q.trim() || matchesQuery(`${it.meta.name} ${it.meta.url} ${it.meta.login} ${it.meta.cat}`, q)))
    .sort((a, b) => a.meta.name.localeCompare(b.meta.name, 'pt-BR'))
  const count = (c: string) => items.filter((it) => (c === '—' ? !it.meta.cat : it.meta.cat === c)).length

  const decrypt = async (k: CryptoKey, it: Item) => openJSON<string>(k, { iv: it.row.secret_iv, ct: it.row.secret_ct }, secretAad(it.id))
  const reveal = (it: Item) =>
    withSecret('mostrar a senha', async (k) => {
      try {
        setRevealed({ id: it.id, value: await decrypt(k, it) })
      } catch {
        toast({ message: 'Não foi possível abrir esta senha.', tone: 'error' })
      }
    })
  const copySecret = (it: Item) =>
    withSecret('copiar a senha', async (k) => {
      let ok = false
      try {
        ok = await copyText(await decrypt(k, it))
      } catch {
        ok = false
      }
      if (!ok) return void toast({ message: 'Não foi possível copiar. Tente de novo.', tone: 'error' })
      toast({ message: 'Senha copiada. A cópia é apagada em 30 segundos.' })
      window.setTimeout(() => void copyText(''), CLIPBOARD_MS)
    })

  return (
    <div className="flex flex-col gap-5">
      <div className="vault-bar card">
        <LockOpen className="h-5 w-5 shrink-0 text-[color:var(--v-status-concluido,#2f7a55)]" aria-hidden />
        <p className="m-0 min-w-0 flex-1 text-sm">
          <b>Cofre aberto.</b> <span className="text-muted">Fecha sozinho depois de 5 minutos parado, ao sair da página ou ao trocar de aba.</span>
        </p>
        <Button variant="secondary" size="sm" onClick={onLock}>
          <Lock /> Fechar o cofre
        </Button>
      </div>

      <div className="vault-layout">
        <nav className="vault-cats card" aria-label="Categorias do cofre">
          <span className="vault-cats-title">Categorias</span>
          {[{ v: '', l: 'Todas', n: items.length }, ...cats.map((c) => ({ v: c, l: c, n: count(c) })), ...(count('—') ? [{ v: '—', l: 'Sem categoria', n: count('—') }] : [])].map((c) => (
            <button key={c.v || 'todas'} type="button" className={cn('vault-cat', cat === c.v && 'is-on')} aria-pressed={cat === c.v} onClick={() => setCat(c.v)}>
              <span className="truncate">{c.l}</span>
              <span>{c.n}</span>
            </button>
          ))}
          <button type="button" className="vault-cat is-edit" onClick={() => setCatsDlg(true)}>
            <Settings2 className="h-4 w-4" aria-hidden /> Editar categorias
          </button>
        </nav>

        <div className="flex min-w-0 flex-col gap-3">
          <div className="filter-bar toolbar-row" role="group" aria-label="Busca do cofre">
            <SearchBox value={q} onChange={setQ} label="Buscar no cofre" />
            <Button onClick={() => setEdit('new')}>
              <Plus /> Acesso
            </Button>
          </div>
          {!items.length ? (
            <p className="item-empty">Nenhum acesso ainda. Clique em “+ Acesso” para guardar o primeiro (nome, link, login e senha).</p>
          ) : !shown.length ? (
            <p className="item-empty">Nada encontrado.</p>
          ) : (
            <ul className="vault-list card" aria-label="Acessos guardados">
              {shown.map((it) => {
                const open = revealed?.id === it.id
                const url = safeUrl(it.meta.url)
                return (
                  <li key={it.id} className="vault-row">
                    <span className="vault-ic" style={{ background: it.meta.icon ? undefined : tintOf(it.meta.name) }} aria-hidden>
                      {it.meta.icon || it.meta.name.trim().charAt(0).toUpperCase() || '•'}
                    </span>
                    <span className="vault-col is-name">
                      <b className="block truncate">{it.meta.name}</b>
                      {url ? (
                        <a href={url} target="_blank" rel="noreferrer noopener" className="vault-link" aria-label={`Abrir ${it.meta.name}`}>
                          {shortUrl(url)} <ExternalLink className="h-3 w-3" aria-hidden />
                        </a>
                      ) : (
                        <small className="text-muted">sem link</small>
                      )}
                    </span>
                    <span className="vault-col">
                      <small className="vault-label">Login</small>
                      <span className="flex min-w-0 items-center gap-1">
                        <span className="truncate">{it.meta.login || '—'}</span>
                        {it.meta.login && (
                          <button
                            type="button"
                            className="icon-btn icon-btn-sm"
                            aria-label={`Copiar o login de ${it.meta.name}`}
                            onClick={async () => toast(await copyText(it.meta.login) ? { message: 'Login copiado.' } : { message: 'Não foi possível copiar.', tone: 'error' })}
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                        )}
                      </span>
                    </span>
                    <span className="vault-col">
                      <small className="vault-label">Senha</small>
                      <span className="flex min-w-0 items-center gap-1">
                        <span className={cn('vault-secret truncate', open && 'is-open')} aria-label={open ? `Senha de ${it.meta.name}` : 'Senha escondida'}>
                          {open ? revealed.value : '••••••••••'}
                        </span>
                        <button type="button" className="icon-btn icon-btn-sm" aria-label={open ? `Esconder a senha de ${it.meta.name}` : `Mostrar a senha de ${it.meta.name}`} onClick={() => (open ? setRevealed(null) : reveal(it))}>
                          {open ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                        <button type="button" className="icon-btn icon-btn-sm" aria-label={`Copiar a senha de ${it.meta.name}`} onClick={() => copySecret(it)}>
                          <Copy className="h-4 w-4" />
                        </button>
                      </span>
                    </span>
                    {it.meta.cat && <span className="vault-tag">{it.meta.cat}</span>}
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar ${it.meta.name}`} onClick={() => setEdit(it)}>
                      <Pencil className="h-4 w-4" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="m-0 text-xs text-muted">“Copiar a senha” não mostra a senha: copia direto e apaga a cópia depois de 30 segundos. Uma senha mostrada se esconde sozinha em 20 segundos.</p>
        </div>
      </div>

      {edit && (
        <ItemDialog
          item={edit === 'new' ? null : edit}
          cats={cats}
          defaultCat={cat && cat !== '—' ? cat : ''}
          onClose={() => setEdit(null)}
          onSave={async (meta, password, it) => {
            const id = it?.id ?? newId()
            const m = await sealJSON(dataKey, meta, metaAad(id))
            const finish = async (s: { iv: string; ct: string } | null) => {
              const row = { id, meta_iv: m.iv, meta_ct: m.ct, secret_iv: s?.iv ?? it!.row.secret_iv, secret_ct: s?.ct ?? it!.row.secret_ct }
              await store.saveItem(row, !it)
              const now = new Date().toISOString()
              const full: VaultItemRow = { ...row, created_at: it?.row.created_at ?? now, updated_at: now }
              setItems((xs) => (it ? xs.map((x) => (x.id === id ? { id, meta, row: full } : x)) : [...xs, { id, meta, row: full }]))
              if (revealed?.id === id) setRevealed(null)
              setEdit(null)
              toast({ message: it ? 'Acesso atualizado.' : 'Acesso guardado no cofre.' })
            }
            if (password === null) return finish(null)
            withSecret('guardar a senha', async (k) => {
              try {
                await finish(await sealJSON(k, password, secretAad(id)))
              } catch (e) {
                toast({ message: e instanceof Error ? e.message : 'Não foi possível salvar.', tone: 'error' })
              }
            })
          }}
          onDelete={async (it) => {
            await store.deleteItem(it.id)
            setItems((xs) => xs.filter((x) => x.id !== it.id))
            if (revealed?.id === it.id) setRevealed(null)
            setEdit(null)
            toast({ message: 'Acesso excluído de vez.' })
          }}
        />
      )}
      {catsDlg && (
        <CatsDialog
          cats={cats}
          onClose={() => setCatsDlg(false)}
          onSave={async (next, renames) => {
            await onSaveCats(next)
            // categoria renomeada ou apagada: atualiza os acessos que estavam nela
            for (const it of items) {
              if (!it.meta.cat) continue
              const to = renames.has(it.meta.cat) ? renames.get(it.meta.cat)! : next.includes(it.meta.cat) ? it.meta.cat : ''
              if (to !== it.meta.cat) await onSaveMeta(it, { ...it.meta, cat: to })
            }
            if (cat && cat !== '—' && !next.includes(cat)) setCat(renames.get(cat) ?? '')
            setCatsDlg(false)
          }}
        />
      )}
    </div>
  )
}

function ItemDialog({
  item,
  cats,
  defaultCat,
  onClose,
  onSave,
  onDelete,
}: {
  item: Item | null
  cats: string[]
  defaultCat: string
  onClose: () => void
  onSave: (meta: Meta, password: string | null, it: Item | null) => Promise<void>
  onDelete: (it: Item) => Promise<void>
}) {
  const [m, setM] = useState<Meta>(item?.meta ?? { name: '', url: '', login: '', notes: '', cat: defaultCat, icon: '' })
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof Meta) => (e: { target: { value: string } }) => setM((x) => ({ ...x, [k]: e.target.value }))
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={item ? `Editar ${item.meta.name}` : 'Novo acesso'} description="Tudo aqui é cifrado no seu aparelho antes de ser guardado.">
      <form
        className="flex flex-col gap-3"
        autoComplete="off"
        onSubmit={async (e) => {
          e.preventDefault()
          setError(null)
          if (!m.name.trim()) return setError('Dê um nome (ex.: o nome da plataforma).')
          if (!item && !pw) return setError('Digite a senha (ou use “Gerar senha forte”).')
          if (m.url.trim() && !safeUrl(m.url)) return setError('O link não parece um endereço de site.')
          setBusy(true)
          try {
            await onSave({ ...m, name: m.name.trim().slice(0, 120), url: m.url.trim().slice(0, 500), login: m.login.trim().slice(0, 200), notes: m.notes.slice(0, 4000), icon: [...m.icon.trim()].slice(0, 2).join('') }, pw ? pw.slice(0, 500) : null, item)
          } catch (er) {
            setError(er instanceof Error ? er.message : 'Não foi possível salvar.')
          } finally {
            setBusy(false)
          }
        }}
      >
        <TextField label="Nome da plataforma ou serviço" required value={m.name} onChange={set('name')} placeholder="Ex.: Gmail, Instagram, banco" />
        <TextField label="Link de acesso" value={m.url} onChange={set('url')} placeholder="Ex.: mail.google.com" inputMode="url" />
        <TextField label="Login, e-mail ou usuário" value={m.login} onChange={set('login')} autoComplete="off" spellCheck={false} />
        <div className="flex flex-col gap-1">
          <TextField
            label={item ? 'Senha nova (deixe vazio para manter a atual)' : 'Senha'}
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            spellCheck={false}
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => setShow((v) => !v)} aria-pressed={show}>
              {show ? <EyeOff /> : <Eye />} {show ? 'Esconder o que digitei' : 'Ver o que digitei'}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setPw(strongPassword())}>
              <Wand2 /> Gerar senha forte
            </Button>
          </div>
        </div>
        <SelectField label="Categoria" value={m.cat} onChange={set('cat')} options={[{ value: '', label: 'Sem categoria' }, ...cats.map((c) => ({ value: c, label: c }))]} />
        <TextField label="Ícone (um emoji, opcional)" value={m.icon} onChange={set('icon')} placeholder="Ex.: 📧" />
        <TextArea label="Observações (opcional)" value={m.notes} onChange={set('notes')} rows={3} />
        {error && (
          <p className="m-0 text-sm text-[color:var(--v-status-atrasado)]" role="alert">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {item ? (
            <Button
              type="button"
              variant="danger"
              onClick={async () => {
                if (!window.confirm(`Excluir “${item.meta.name}” de vez? Não dá para desfazer (o Cofre não usa a Lixeira).`)) return
                setBusy(true)
                try {
                  await onDelete(item)
                } catch (er) {
                  setError(er instanceof Error ? er.message : 'Não foi possível excluir.')
                } finally {
                  setBusy(false)
                }
              }}
            >
              <Trash2 /> Excluir
            </Button>
          ) : (
            <span />
          )}
          <span className="flex gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Salvando…' : 'Salvar'}
            </Button>
          </span>
        </div>
      </form>
    </Dialog>
  )
}

function CatsDialog({ cats, onClose, onSave }: { cats: string[]; onClose: () => void; onSave: (next: string[], renames: Map<string, string>) => Promise<void> }) {
  const [rows, setRows] = useState(cats.map((c) => ({ from: c, name: c })))
  const [fresh, setFresh] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Categorias do cofre" description="Crie, renomeie ou apague. Apagar uma categoria não apaga os acessos: eles ficam “Sem categoria”.">
      <div className="flex flex-col gap-3">
        <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Categorias">
          {rows.map((r, i) => (
            <li key={i} className="flex items-end gap-2">
              <TextField className="flex-1" label={`Categoria ${i + 1}`} value={r.name} onChange={(e) => setRows((xs) => xs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <button type="button" className="icon-btn" aria-label={`Apagar a categoria ${r.name}`} onClick={() => setRows((xs) => xs.filter((_, j) => j !== i))}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const n = fresh.trim().slice(0, 40)
            if (n && !rows.some((r) => r.name.trim().toLowerCase() === n.toLowerCase())) setRows((xs) => [...xs, { from: '', name: n }])
            setFresh('')
          }}
        >
          <TextField className="flex-1" label="Nova categoria" value={fresh} onChange={(e) => setFresh(e.target.value)} placeholder="Ex.: Redes sociais" />
          <Button type="submit" variant="secondary">
            <Plus /> Incluir
          </Button>
        </form>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              const seen = new Set<string>()
              const next: string[] = []
              const renames = new Map<string, string>()
              for (const r of rows) {
                const n = r.name.trim().slice(0, 40)
                if (!n || seen.has(n.toLowerCase())) continue
                seen.add(n.toLowerCase())
                next.push(n)
                if (r.from && r.from !== n) renames.set(r.from, n)
              }
              try {
                await onSave(next, renames)
              } catch (e) {
                toast({ message: e instanceof Error ? e.message : 'Não foi possível salvar.', tone: 'error' })
                setBusy(false)
              }
            }}
          >
            Salvar
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
