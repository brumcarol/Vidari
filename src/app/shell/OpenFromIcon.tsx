import { lazy, Suspense, useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Button, Dialog } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useInsert } from '@/data/hooks'
import { todayISO } from '@/lib/format'
import { askDock } from '@/features/common/useOneDock'
import { useCloseDay } from '@/features/dashboard/closeDayState'

const CloseDay = lazy(() => import('@/features/dashboard/CloseDay'))

/** O que veio no endereço ao abrir pelo ícone ou pelo “Compartilhar” do celular (28/12). Lido antes de o app trocar de página. */
const asked = (() => {
  const q = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search)
  // o celular troca o endereço pelos campos compartilhados: a presença deles é o que diz que é um compartilhamento
  const shared = window.location.pathname === '/' && ['titulo', 'texto', 'link'].some((k) => q.get(k))
  const open = q.get('abrir') ?? (shared ? 'compartilhar' : null)
  if (!open) return null
  // o link pode vir no campo de texto, dependendo do app de onde ela compartilha
  const text = q.get('texto') ?? ''
  const url = [q.get('link') ?? '', text, q.get('titulo') ?? ''].map((x) => x.match(/https?:\/\/\S+/)?.[0]).find(Boolean) ?? null
  const title = (q.get('titulo') || text.replace(/https?:\/\/\S+/g, '')).replace(/\s+/g, ' ').trim().slice(0, 120)
  return { open, url, title }
})()

export function OpenFromIcon() {
  const navigate = useNavigate()
  const day = useCloseDay((s) => s.day)
  const [share, setShare] = useState(asked?.open === 'compartilhar' ? asked : null)
  useEffect(() => {
    if (!asked) return
    if (asked.open === 'gasto') askDock('gasto')
    if (asked.open === 'anotar') askDock('escrever')
    if (asked.open === 'fechar') useCloseDay.getState().open(todayISO())
    if (asked.open === 'humor') useCloseDay.getState().open(todayISO(), 'humor')
    void navigate({ to: '/', search: {}, replace: true } as never)
    // só ao abrir o app
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <>
      {day && (
        <Suspense fallback={null}>
          <CloseDay />
        </Suspense>
      )}
      <Dialog open={!!share} onOpenChange={(o) => !o && setShare(null)} title="Guardar no Vidari" eyebrow="Compartilhado">
        {share && <Share title={share.title} url={share.url} onDone={() => setShare(null)} />}
      </Dialog>
    </>
  )
}

const siteOf = (url: string | null) => {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, '') : ''
  } catch {
    return ''
  }
}
function Share({ title, url, onDone }: { title: string; url: string | null; onDone: () => void }) {
  const inspiration = useInsert('inspirations')
  const track = useInsert('music_tracks')
  const playlist = useInsert('music_links')
  const watch = useInsert('titles')
  const task = useInsert('tasks')
  const navigate = useNavigate()
  const site = siteOf(url)
  const [name, setName] = useState(title || (site ? `Link de ${site}` : ''))
  const n = name.trim().slice(0, 120)
  const done = (where: string, to: string) => {
    toast({ message: `Guardado em ${where}.`, action: { label: 'Abrir', onClick: () => void navigate({ to } as never) } })
    onDone()
  }
  const net = (['instagram', 'tiktok', 'pinterest', 'youtube'] as const).find((k) => site.includes(k === 'youtube' ? 'youtu' : k === 'pinterest' ? 'pin' : k))
  const music = /spotify|deezer|music\.|soundcloud/.test(site)
  const acts: [string, () => void][] = [
    ['Inspirações', () => (inspiration.mutate({ name: n, parentId: null, pillar: null, area: null, description: null, favorite: false, position: Date.now(), links: url ? (net ? { [net]: { url } } : { outros: [{ id: 'l1', label: site.slice(0, 80), url }] }) : {} } as never), done('Inspirações', '/inspiracoes'))],
    ['Ouvir: música', () => (track.mutate({ title: n, url, genreIds: [], favorite: false, position: Date.now() } as never), done('Ouvir', '/ouvir/musica'))],
    ['Ouvir: playlist', () => (playlist.mutate({ name: n, url, trackIds: [], moods: [], favorite: false, position: Date.now() } as never), done('Ouvir', '/ouvir/musica'))],
    ['Assistir: filme', () => (watch.mutate(newTitle(n, 'filme', url) as never), done('Assistir', '/assistir/filmes'))],
    ['Assistir: série', () => (watch.mutate(newTitle(n, 'serie', url) as never), done('Assistir', '/assistir/series'))],
    ['Caixa de entrada', () => (task.mutate({ title: n, notes: url, area: 'inbox', status: 'pendente', position: Date.now() }), done('Caixa de entrada', '/caixa-de-entrada'))],
  ]
  if (music) acts.unshift(...acts.splice(1, 2))
  return (
    <div className="flex flex-col gap-3">
      <label className="field">
        <span className="field-label">Nome</span>
        <input className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
      </label>
      {site && <p className="m-0 text-sm text-muted">Link de {site}</p>}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Onde guardar">
        {acts.map(([label, act], i) => (
          <Button key={label} size="sm" variant={i ? 'secondary' : 'primary'} disabled={!n} onClick={act}>
            {label}
          </Button>
        ))}
      </div>
    </div>
  )
}
const newTitle = (title: string, kind: 'filme' | 'serie', url: string | null) => ({ title, kind, status: 'quero', genreIds: [], seasons: [], notes: url })
