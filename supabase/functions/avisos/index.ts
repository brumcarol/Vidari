/**
 * VIDARI: entrega dos avisos no celular (28/12). Função do Supabase, num arquivo só e sem nada de fora.
 *  - {"acao":"chave"}  → a chave pública de envio (na primeira vez, cria o par e guarda em push_keys).
 *  - {"acao":"tocar"}  → manda o que já passou da hora (chamada a cada 5 minutos pelo agendamento).
 *  - {"acao":"teste"}  → manda um aviso de teste para os aparelhos de quem está com a sessão aberta.
 * As chaves do servidor vêm do próprio Supabase (variáveis internas). Nenhuma senha mora aqui.
 */
declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response>): void } | undefined

type Bytes = Uint8Array<ArrayBuffer>
const enc = new TextEncoder()
export const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const unb64u = (s: string): Bytes => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const join = (...xs: Uint8Array[]): Bytes => {
  const out = new Uint8Array(xs.reduce((n, x) => n + x.length, 0))
  let at = 0
  for (const x of xs) {
    out.set(x, at)
    at += x.length
  }
  return out
}
async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, bits: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bits))
}
const EC = { name: 'ECDH', namedCurve: 'P-256' }

/** Cifra o aviso para um aparelho (RFC 8291, aes128gcm): só ele consegue ler. `fixed` existe para o teste com o exemplo da norma. */
export async function encryptPush(text: string, p256dh: string, auth: string, fixed?: { pair: CryptoKeyPair; salt: Bytes }): Promise<Bytes> {
  const them = unb64u(p256dh)
  const pair = fixed?.pair ?? ((await crypto.subtle.generateKey(EC, true, ['deriveBits'])) as CryptoKeyPair)
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16))
  const me = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', them, EC, false, []) }, pair.privateKey, 256))
  const ikm = await hkdf(unb64u(auth), shared, join(enc.encode('WebPush: info\0'), them, me), 256)
  const cek = await hkdf(salt, ikm, join(enc.encode('Content-Encoding: aes128gcm\0')), 128)
  const nonce = await hkdf(salt, ikm, join(enc.encode('Content-Encoding: nonce\0')), 96)
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, join(enc.encode(text), new Uint8Array([2]))))
  // cabeçalho: sal, tamanho do bloco (4096), tamanho da chave (65) e a chave pública desta mensagem
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), me, ct)
}

/** O “crachá” do Vidari para o serviço de avisos do navegador (VAPID, RFC 8292). */
export async function vapid(endpoint: string, publicKey: string, privateJwk: JsonWebKey, subject: string, now = Date.now()): Promise<string> {
  const part = (o: object) => b64u(enc.encode(JSON.stringify(o)))
  const body = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })}`
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: privateJwk.x, y: privateJwk.y, d: privateJwk.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(body)))
  return `vapid t=${body}.${b64u(sig)}, k=${publicKey}`
}

interface Keys { public_key: string; private_jwk: JsonWebKey }
interface Sub { id: string; user_id: string; endpoint: string; p256dh: string; auth: string }
interface Due { user_id: string; key: string; title: string; body: string | null; url: string | null }
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (o: object, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
// só os serviços de aviso dos navegadores: a função nunca faz pedidos para outro endereço
const PUSH_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)\//

export function makeHandler(base: string, service: string, fetcher: typeof fetch = fetch) {
  const db = async (path: string, init: RequestInit = {}) => {
    const r = await fetcher(`${base}/rest/v1/${path}`, { ...init, headers: { apikey: service, Authorization: `Bearer ${service}`, 'Content-Type': 'application/json', ...(init.headers as Record<string, string>) } })
    if (!r.ok) throw new Error(`banco ${r.status}`)
    const t = await r.text()
    return (t ? JSON.parse(t) : []) as unknown
  }
  const keys = async (): Promise<Keys> => {
    const read = async () => ((await db('push_keys?id=eq.1&select=public_key,private_jwk')) as Keys[])[0]
    const have = await read()
    if (have) return have
    const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
    const row = { id: 1, public_key: b64u(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))), private_jwk: await crypto.subtle.exportKey('jwk', pair.privateKey) }
    // dois aparelhos ao mesmo tempo: fica o primeiro par, e os dois usam o mesmo
    await db('push_keys?on_conflict=id', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'resolution=ignore-duplicates' } })
    return (await read())!
  }
  const send = async (k: Keys, s: Sub, d: Pick<Due, 'key' | 'title' | 'body' | 'url'>): Promise<boolean> => {
    if (!PUSH_HOSTS.test(s.endpoint)) return false
    try {
      const r = await fetcher(s.endpoint, {
        method: 'POST',
        headers: { TTL: '7200', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: await vapid(s.endpoint, k.public_key, k.private_jwk, 'https://vidari-sigma.vercel.app') },
        body: await encryptPush(JSON.stringify({ title: d.title, body: d.body ?? '', url: d.url ?? '/', key: d.key }), s.p256dh, s.auth),
      })
      // o aparelho desligou os avisos ou tirou o app: esquece o endereço
      if (r.status === 404 || r.status === 410) await db(`push_subscriptions?id=eq.${s.id}`, { method: 'DELETE' })
      return r.ok
    } catch {
      return false
    }
  }
  const subs = async (user: string) => (await db(`push_subscriptions?user_id=eq.${user}&select=id,user_id,endpoint,p256dh,auth`)) as Sub[]

  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
    try {
      const { acao } = (await req.json().catch(() => ({}))) as { acao?: string }
      if (acao === 'chave') return json({ chave: (await keys()).public_key })
      if (acao === 'teste') {
        const who = await fetcher(`${base}/auth/v1/user`, { headers: { apikey: service, Authorization: req.headers.get('Authorization') ?? '' } })
        if (!who.ok) return json({ erro: 'sem sessão' }, 401)
        const { id } = (await who.json()) as { id: string }
        const k = await keys()
        const sent = await Promise.all((await subs(id)).map((s) => send(k, s, { key: 'teste', title: 'Vidari', body: 'Os avisos estão funcionando neste aparelho.', url: '/' })))
        return json({ enviados: sent.filter(Boolean).length })
      }
      if (acao === 'tocar') {
        const now = Date.now()
        // marca e pega de uma vez só: duas chamadas juntas nunca mandam o mesmo aviso duas vezes
        const due = (await db(`push_queue?sent_at=is.null&at=lte.${new Date(now).toISOString()}&at=gte.${new Date(now - 2 * 3_600_000).toISOString()}`, { method: 'PATCH', body: JSON.stringify({ sent_at: new Date(now).toISOString() }), headers: { Prefer: 'return=representation' } })) as Due[]
        if (!due.length) return json({ enviados: 0 })
        const k = await keys()
        let n = 0
        for (const user of new Set(due.map((d) => d.user_id))) {
          const list = await subs(user)
          const sent = await Promise.all(due.filter((d) => d.user_id === user).flatMap((d) => list.map((s) => send(k, s, d))))
          n += sent.filter(Boolean).length
        }
        return json({ enviados: n })
      }
      return json({ erro: 'ação desconhecida' }, 400)
    } catch {
      return json({ erro: 'não deu certo' }, 500)
    }
  }
}

if (typeof Deno !== 'undefined') Deno.serve(makeHandler(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''))
