import type { QueryClient } from '@tanstack/react-query'

/**
 * "Medir lentidão" (Sistema › Configurações › Dados e conta): por 30 segundos, conta o que deixa o app lento
 * enquanto ela usa (rola, abre páginas). Guarda só números e nomes de páginas, nunca o conteúdo dela.
 */
export const SPEED_SECONDS = 30
const KEY = 'vidari:medicao'

type State = { running: boolean; left: number; result: string | null }
let state: State = { running: false, left: 0, result: read() }
const subs = new Set<() => void>()
const emit = (s: Partial<State>) => {
  state = { ...state, ...s }
  subs.forEach((f) => f())
}
export const speedSubscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f))
export const speedState = () => state

function read(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function startSpeedCheck(qc: QueryClient) {
  if (state.running) return
  const t0 = performance.now()
  const long: number[] = []
  const frames: number[] = []
  const pages = new Set<string>([location.pathname])
  const fetches = new Map<string, number>()
  const hosts = new Map<string, number>()
  let maxDom = 0
  let stop = false

  let lt: PerformanceObserver | null = null
  let rs: PerformanceObserver | null = null
  try {
    lt = new PerformanceObserver((l) => l.getEntries().forEach((e) => long.push(e.duration)))
    lt.observe({ type: 'longtask' })
  } catch {
    /* navegador sem esse recurso */
  }
  try {
    rs = new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => {
        const u = new URL(e.name, location.href)
        const kind = u.hostname.endsWith('supabase.co') ? `banco ${u.pathname.split('/').slice(1, 3).join('/')}` : u.hostname === location.hostname ? 'o próprio app' : 'outros sites'
        hosts.set(kind, (hosts.get(kind) ?? 0) + 1)
      }),
    )
    rs.observe({ type: 'resource' })
  } catch {
    /* idem */
  }
  const unsubQ = qc.getQueryCache().subscribe((ev) => {
    if (ev.type === 'updated' && ev.action.type === 'fetch') {
      const k = String(ev.query.queryKey[0])
      fetches.set(k, (fetches.get(k) ?? 0) + 1)
    }
  })
  let last = performance.now()
  const loop = (t: number) => {
    if (stop) return
    frames.push(t - last)
    last = t
    pages.add(location.pathname)
    if (frames.length % 30 === 0) maxDom = Math.max(maxDom, document.getElementsByTagName('*').length)
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)

  emit({ running: true, left: SPEED_SECONDS })
  const tick = setInterval(() => emit({ left: Math.max(0, SPEED_SECONDS - Math.round((performance.now() - t0) / 1000)) }), 1000)
  setTimeout(() => {
    stop = true
    clearInterval(tick)
    lt?.disconnect()
    rs?.disconnect()
    unsubQ()
    const sum = (a: number[]) => Math.round(a.reduce((s, x) => s + x, 0))
    // quadros visíveis só (aba escondida não conta)
    const vis = frames.filter((x) => x < 1000)
    const slow = vis.filter((x) => x > 50)
    const top = (m: Map<string, number>) =>
      [...m.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([k, v]) => `${k} ${v}`)
        .join(', ') || 'nenhum'
    const text = [
      `Medição VIDARI ${__APP_VERSION__} · ${new Date().toLocaleString('pt-BR')}`,
      `Tela ${innerWidth}×${innerHeight} · ${navigator.hardwareConcurrency ?? '?'} núcleos · ${(navigator as { deviceMemory?: number }).deviceMemory ?? '?'} GB`,
      `Navegador: ${navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 120)}`,
      `Páginas: ${[...pages].join(' ')}`,
      `Travadas: ${long.length} (total ${sum(long)} ms, maior ${Math.round(Math.max(0, ...long))} ms)`,
      `Quadros: ${vis.length}, lentos ${slow.length} (pior ${Math.round(Math.max(0, ...vis))} ms)`,
      `Elementos na tela (máx.): ${maxDom}`,
      `Recarregou dados: ${top(fetches)}`,
      `Pedidos: ${top(hosts)}`,
    ].join('\n')
    try {
      localStorage.setItem(KEY, text)
    } catch {
      /* sem espaço: mostra mesmo assim */
    }
    emit({ running: false, left: 0, result: text })
  }, SPEED_SECONDS * 1000)
}
