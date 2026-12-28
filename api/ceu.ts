/**
 * O céu visto pela estação do aeroporto mais perto (28/12). O serviço (Aviation Weather, público e sem chave)
 * não aceita pedidos direto do navegador, então o pedido passa por aqui. Só recebe a posição arredondada da cidade; nada é guardado.
 */
export const config = { runtime: 'edge' }

export default async function handler(req: Request): Promise<Response> {
  const q = new URL(req.url).searchParams
  const lat = Number(q.get('lat')), lon = Number(q.get('lon'))
  const json = (body: unknown, status = 200, keep = 0) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': keep ? `public, s-maxage=${keep}, max-age=120` : 'no-store' } })
  if (!q.get('lat') || !q.get('lon') || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return json({ error: 'posicao' }, 400)
  const r = (n: number) => Math.round(n * 10) / 10
  const box = [r(lat) - 0.8, r(lon) - 0.8, r(lat) + 0.8, r(lon) + 0.8].map((n) => n.toFixed(1)).join(',')
  try {
    const res = await fetch(`https://aviationweather.gov/api/data/metar?bbox=${box}&format=json&hours=2`, { headers: { accept: 'application/json', 'user-agent': 'app-clima/1.0' }, signal: AbortSignal.timeout(6000) })
    if (res.status === 204) return json([], 200, 300)
    if (!res.ok) return json({ error: `estacao ${res.status}` }, 502)
    const list = (await res.json()) as Record<string, unknown>[]
    return json(Array.isArray(list) ? list.map((x) => ({ lat: x.lat, lon: x.lon, at: x.obsTime, wx: x.wxString ?? null, cover: x.cover ?? null, clouds: x.clouds ?? [], raw: x.rawOb ?? null })) : [], 200, 480)
  } catch {
    return json({ error: 'estacao' }, 502)
  }
}
