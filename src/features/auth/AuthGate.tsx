import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { storedSession, supabase } from '@/data/supabase-client'
import { clearCopies } from '@/data/local-copy'
import { resetSync } from '@/data/sync'
import { Button, TextField } from '@/design-system/components'
import { Constellation, Pentagram } from '@/design-system/icons/ornaments'
import { purgeOldTrash } from '@/data/trash'

/**
 * Exige login quando o Supabase está conectado. No modo local temporário,
 * libera o app diretamente (não há dados na nuvem para proteger).
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)

  useEffect(() => {
    if (!supabase) return
    // sem internet, a entrada não consegue se renovar: quem já entrou neste aparelho continua dentro, com a cópia daqui (31/12)
    const off = () => (navigator.onLine === false ? storedSession() : null)
    if (off()) setSession(off())
    void supabase.auth.getSession().then(({ data }) => setSession(data.session ?? off()))
    const { data } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === 'SIGNED_OUT') void (resetSync(), clearCopies())
      setSession(s ?? (e === 'SIGNED_OUT' ? null : off()))
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session) void purgeOldTrash()
  }, [session])

  if (!supabase) return <>{children}</>
  if (session === undefined) return <div className="grid min-h-dvh place-items-center text-muted">Carregando…</div>
  if (!session) return <LoginScreen />
  return <>{children}</>
}

function LoginScreen() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <div className="relative grid min-h-dvh place-items-center px-4">
      <Constellation className="pointer-events-none absolute inset-0 h-full w-full opacity-60" stars={80} />
      <form
        className="card relative w-full max-w-sm"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          setError(null)
          const { error: err } = await supabase!.auth.signInWithPassword({ email, password })
          if (err) setError('E-mail ou senha incorretos.')
          setBusy(false)
        }}
      >
        <div className="mb-4 flex flex-col items-center gap-2">
          <Pentagram className="h-12 w-12" />
          <h1 className="m-0 text-3xl font-bold tracking-[0.14em]">VIDARI</h1>
        </div>
        <div className="flex flex-col gap-3">
          <TextField label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextField label="Senha" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <p className="m-0 text-sm text-[color:var(--v-status-atrasado)]">{error}</p>}
          <Button type="submit" disabled={busy}>
            {busy ? 'Entrando…' : 'Entrar'}
          </Button>
        </div>
      </form>
    </div>
  )
}
