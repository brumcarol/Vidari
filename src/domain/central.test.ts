import { describe, expect, it } from 'vitest'
import { crc32, readZip, ZipWriter } from '@/features/backup/zip'
import { copyDue, reminderId } from '@/features/backup/state'
import { moveMedia } from '@/features/backup/copy'
import type { Person, PoemFragment, Task } from './entities'
import { birthdayIn, guessTripCat, nextBirthday } from './central'
import { suggestFor } from './inbox-suggest'
import { memoriesOf, memoryOfDay, MEMORY_PREFS } from './memories'
import { buildNotices, NOTICE_PREFS } from './notices'
import { parseQuick } from './quick-write'
import { markParts } from './search-all'
import { DEFAULT_SETTINGS, methodsOf } from './finance'
import { b64u, encryptPush, makeHandler, unb64u, vapid } from '../../supabase/functions/avisos/index'

const today = '2026-12-28'
const ana = { id: 'p1', name: 'Ana', told: [], likes: [], gifts: [], asks: [] } as unknown as Person
const say = (t: string) => suggestFor(t, parseQuick(t, { books: [], habits: [], methods: methodsOf(DEFAULT_SETTINGS), today }), [ana], today)

describe('caixa de entrada: a sugestão', () => {
  it.each([['dentista amanhã 15h', 'calendario'], ['gastei 40 no uber', 'financas'], ['ver o filme do Miyazaki', 'assistir'], ['Ana falou que quer aprender cerâmica', 'pessoas']])('%s → %s', (t, to) => expect(say(t)?.to).toBe(to))
})
describe('pessoas e viagens', () => {
  it('aniversário: o próximo, inclusive 29 de fevereiro', () => {
    const p = (birthday: string) => ({ birthday, noYear: false })
    expect(nextBirthday(p('1990-12-28'), today)).toMatchObject({ date: today, in: 0, age: 36 })
    expect(nextBirthday(p('1990-01-01'), today)?.in).toBe(4)
    expect(birthdayIn('2000-02-29', 2027)).toBe('2027-02-28')
  })
  it('o tipo do gasto da viagem', () => expect(guessTripCat('uber até o hotel', [])).toBeTruthy())
})
describe('busca com destaque', () => {
  it('sem acento e sem maiúscula', () => expect(markParts('A Canção da Maré', 'cancao')).toEqual([{ t: 'A ', hit: false }, { t: 'Canção', hit: true }, { t: ' da Maré', hit: false }]))
  it('sinais não quebram', () => expect(markParts('a (b) c', '(b')[1]).toEqual({ t: '(b', hit: true }))
})
describe('memórias que voltam', () => {
  const tasks = [{ id: 't', title: 'velha', area: 'inbox', status: 'pendente', createdAt: '2026-11-01T12:00:00Z' }, { id: 'n', title: 'nova', area: 'inbox', status: 'pendente', createdAt: '2026-12-27T12:00:00Z' }] as unknown as Task[]
  const days = [{ id: 'd', day: '2026-11-01', freeText: 'íntimo', answers: {} }] as never
  const fragments = [{ id: 'f', text: 'verso', status: 'guardado', createdAt: '2026-10-01T12:00:00Z' }] as unknown as PoemFragment[]
  it('só o antigo; o Diário só com permissão; soltar e guardar valem', () => {
    const keys = (p = {}) => memoriesOf({ tasks, days, fragments }, { ...MEMORY_PREFS, ...p }, today).map((m) => m.key)
    expect(keys()).toEqual(['caixa:t', 'fragmento:f'])
    expect(keys({ diary: true })).toContain('diario:d')
    expect(keys({ dropped: ['caixa:t'], back: { 'fragmento:f': '2027-04-01' } })).toEqual([])
    expect(memoryOfDay([], today)).toBeNull()
  })
})
describe('avisos', () => {
  const now = new Date(2026, 11, 28, 8)
  const base = { now, today, itemsOn: () => [], bills: [], documents: [], people: [], habits: [], closed: false }
  const has = (p: object, s = {}) => buildNotices({ ...NOTICE_PREFS, ...p } as never, { ...base, ...s })
  it('Fechar o dia: hoje só se faltar algo; desligado some', () => {
    expect(has({}).filter((n) => n.url.includes('fechar')).length).toBeGreaterThan(1)
    expect(has({ close: { on: false, time: '21:00' } }).filter((n) => n.url.includes('fechar'))).toHaveLength(0)
    expect(has({}, { closed: true }).some((n) => n.key === 'fechar:2026-12-28')).toBe(false)
  })
  it('aniversário avisa uma semana antes e no dia', () => expect(has({ close: { on: false, time: '21:00' } }, { people: [{ ...ana, birthday: '1990-01-06' }] })).toHaveLength(2))
})
// o Blob do ambiente de teste não sabe virar bytes; o dos navegadores sabe
Blob.prototype.arrayBuffer ??= function (this: Blob) {
  return new Promise((ok) => {
    const r = new FileReader()
    r.onload = () => ok(r.result as ArrayBuffer)
    r.readAsArrayBuffer(this)
  })
}
describe('cópia de segurança', () => {
  it('ZIP: escreve, lê e percebe arquivo estragado', async () => {
    const t = (s: string) => new TextEncoder().encode(s) as Uint8Array<ArrayBuffer>
    expect(crc32(t('123456789'))).toBe(0xcbf43926)
    const z = new ZipWriter()
    z.add('dados.json', t('{"a":"é"}'))
    z.add('fotos/x/ç.webp', new Uint8Array([1, 2, 3]))
    const file = z.finish()
    const list = await readZip(file)
    expect(list.map((e) => e.name)).toEqual(['dados.json', 'fotos/x/ç.webp'])
    expect(new TextDecoder().decode(await list[0]!.read())).toBe('{"a":"é"}')
    await expect(readZip(new Blob(['nada disso']))).rejects.toThrow('não é uma cópia')
  })
  it('lembrete do mês: um só, com o mesmo número em todo aparelho', async () => {
    expect(copyDue({ last: null, remind: true }, today)).toBe(true)
    expect(copyDue({ last: '2026-12-10T12:00:00Z', remind: true }, today)).toBe(false)
    expect(copyDue({ last: null, remind: false }, today)).toBe(false)
    expect(await reminderId('u', '2026-12')).toBe(await reminderId('u', '2026-12'))
    expect(await reminderId('u', '2027-01')).not.toBe(await reminderId('u', '2026-12'))
  })
  it('fotos apontam para a conta de agora', () => expect(moveMedia('"midia:11111111-1111-4111-8111-111111111111/a/b.webp"', 'NOVA')).toBe('"midia:NOVA/a/b.webp"'))
})
describe('entrega dos avisos', () => {
  it('cifra igual ao exemplo da RFC 8291', async () => {
    const pub = unb64u('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8')
    const jwk = { kty: 'EC', crv: 'P-256', x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33)), d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }
    const alg = { name: 'ECDH', namedCurve: 'P-256' }
    const pair = { publicKey: await crypto.subtle.importKey('raw', pub, alg, true, []), privateKey: await crypto.subtle.importKey('jwk', jwk, alg, true, ['deriveBits']) }
    const out = await encryptPush('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', { pair, salt: unb64u('DGv6ra1nlYgDCS1FRnbzlw') })
    expect(b64u(out)).toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN')
  })
  it('o crachá confere com a chave pública e vence em 12 horas', async () => {
    const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
    const h = await vapid('https://fcm.googleapis.com/fcm/send/x', 'PUB', await crypto.subtle.exportKey('jwk', pair.privateKey), 'https://exemplo.test', 0)
    const [a, b, c] = h.slice('vapid t='.length).split(',')[0]!.split('.')
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, unb64u(c!), new TextEncoder().encode(`${a}.${b}`))).toBe(true)
    expect(JSON.parse(atob(b!))).toEqual({ aud: 'https://fcm.googleapis.com', exp: 43200, sub: 'https://exemplo.test' })
  })
  it('manda o vencido, esquece aparelho que saiu e nunca chama endereço estranho', async () => {
    const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
    const pub = b64u(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)))
    const sub = (id: string, endpoint: string) => ({ id, user_id: 'u', endpoint, p256dh: pub, auth: b64u(new Uint8Array(16)) })
    const calls: string[] = []
    const fake = (async (u: string, i: RequestInit = {}) => {
      calls.push(`${i.method ?? 'GET'} ${u}`)
      if (u.includes('push_keys')) return Response.json([{ public_key: pub, private_jwk: await crypto.subtle.exportKey('jwk', pair.privateKey) }])
      if (u.includes('push_queue')) return Response.json([{ user_id: 'u', key: 'k', title: 'T', body: null, url: '/' }])
      if (u.includes('push_subscriptions') && i.method !== 'DELETE') return Response.json([sub('1', 'https://fcm.googleapis.com/a'), sub('2', 'https://web.push.apple.com/b'), sub('3', 'https://ruim.example/c')])
      return new Response(null, { status: u.includes('apple') ? 410 : u.includes('googleapis') ? 201 : 204 })
    }) as typeof fetch
    const r = await makeHandler('https://db.test', 'S', fake)(new Request('https://f.test', { method: 'POST', body: '{"acao":"tocar"}' }))
    expect(await r.json()).toEqual({ enviados: 1 })
    expect(calls.some((c) => c.includes('ruim.example'))).toBe(false)
    expect(calls.filter((c) => c.startsWith('DELETE'))).toEqual(['DELETE https://db.test/rest/v1/push_subscriptions?id=eq.2'])
  })
})
