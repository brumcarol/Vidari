import { COLLECTION_TABLES, getAdapter, type CollectionName } from '@/data'
import type { NewRecord } from '@/data/collections'
import { supabase } from '@/data/supabase-client'
import { MEDIA_PREFIX } from '@/data/media'
import { inBatches } from '../settings/dataTools'
import { TRASHABLE } from '../settings/trash'
import type { VaultKeysRecord } from '../vault/crypto'
import { allVaultFiles, putVaultRow, type VaultFileRow } from '../vault/files'
import { getVaultStore, type VaultItemRow } from '../vault/store'
import { readZip, ZipWriter, type ZipEntry } from './zip'

const NAMES = Object.keys(COLLECTION_TABLES) as CollectionName[]
type Row = Record<string, unknown> & { id: string }
export type CopyData = { aplicativo: string; copiaDe: string; itens: number; dados: Partial<Record<CollectionName, Row[]>> }
type VaultCopy = { chaves: VaultKeysRecord | null; acessos: VaultItemRow[]; fotos: VaultFileRow[] }
export type Say = (what: string) => void
const enc = new TextEncoder()
const bytes = (o: unknown) => enc.encode(JSON.stringify(o)) as Uint8Array<ArrayBuffer>
const userId = async () => (await supabase?.auth.getSession())?.data.session?.user.id ?? null

/** Todos os arquivos dela no armazenamento, sem a pasta da conta no começo. */
async function mediaPaths(user: string): Promise<string[]> {
  const out: string[] = []
  const walk = async (path: string, depth: number): Promise<void> => {
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await supabase!.storage.from('midia').list(path, { limit: 100, offset })
      if (error) throw error
      for (const f of data) {
        if (f.id) out.push(`${path}/${f.name}`.slice(user.length + 1))
        else if (depth < 4) await walk(`${path}/${f.name}`, depth + 1)
      }
      if (data.length < 100) return
    }
  }
  await walk(user, 0)
  return out
}

/** A cópia inteira: registros, fotos e o Cofre como está guardado (embaralhado, ilegível sem a senha dele). */
export async function makeCopy(say: Say): Promise<{ file: Blob; records: number; photos: number; lost: number }> {
  const zip = new ZipWriter()
  say('Juntando os registros…')
  const data = await inBatches(NAMES, async (c) => [c, await getAdapter().list(c)] as const)
  const records = data.reduce((n, [, rows]) => n + rows.length, 0)
  zip.add('dados.json', bytes({ aplicativo: 'VIDARI', copiaDe: new Date().toISOString(), itens: records, dados: Object.fromEntries(data.filter(([, rows]) => rows.length)) }))
  say('Guardando o Cofre, ainda trancado…')
  const store = getVaultStore()
  const chaves = await store.getKeys()
  if (chaves) zip.add('cofre.json', bytes({ chaves, acessos: await store.listItems(), fotos: await allVaultFiles() } satisfies VaultCopy))
  const user = await userId()
  let photos = 0
  let lost = 0
  if (supabase && user) {
    const paths = await mediaPaths(user)
    for (let i = 0; i < paths.length; i += 4) {
      say(`Fotos: ${Math.min(i + 4, paths.length)} de ${paths.length}…`)
      const got = await Promise.all(
        paths.slice(i, i + 4).map(async (p) => {
          const { data: blob } = await supabase!.storage.from('midia').download(`${user}/${p}`)
          return { p, b: blob ? new Uint8Array(await blob.arrayBuffer()) : null }
        }),
      )
      for (const { p, b } of got) {
        if (!b) lost++
        else {
          zip.add(`fotos/${p}`, b)
          photos++
        }
      }
    }
  }
  return { file: zip.finish(), records, photos, lost }
}

/* ---------- Trazer de volta: só acrescenta ---------- */
export interface Plan {
  when: string
  missing: Partial<Record<CollectionName, Row[]>>
  total: number
  /** já existem (ficam como estão) */
  have: number
  /** estão na Lixeira dela (também ficam como estão) */
  trashed: number
  photos: ZipEntry[]
  vault: { keys: VaultKeysRecord | null; items: VaultItemRow[]; files: VaultFileRow[]; count: number } | null
  /** o Cofre do arquivo foi feito com outra chave: não dá para misturar */
  otherVault: boolean
}
const LABEL = new Map(TRASHABLE.map((t) => [t.c, t.label]))
export const planLines = (p: Plan): [string, number][] => {
  const by = new Map<string, number>()
  for (const [c, rows] of Object.entries(p.missing)) {
    const l = LABEL.get(c as CollectionName) ?? 'Marcações e outros registros'
    by.set(l, (by.get(l) ?? 0) + rows.length)
  }
  return [...by].sort((a, b) => b[1] - a[1])
}
/** As fotos apontam para a pasta da conta: se a cópia veio de outra conta, aponta para a de agora. */
export const moveMedia = (text: string, user: string | null) => (user ? text.replace(/midia:[0-9a-f-]{36}\//g, `${MEDIA_PREFIX}${user}/`) : text)

export async function readCopy(file: File, say: Say): Promise<Plan> {
  say('Lendo o arquivo…')
  const user = await userId()
  const text = async (e: ZipEntry) => new TextDecoder().decode(await e.read())
  const entries = file.name.toLowerCase().endsWith('.json') ? null : await readZip(file)
  const main = entries?.find((e) => e.name === 'dados.json')
  let copy: CopyData
  try {
    copy = JSON.parse(moveMedia(main ? await text(main) : entries ? '' : await file.text(), user)) as CopyData
  } catch {
    copy = {} as CopyData
  }
  if (copy.aplicativo !== 'VIDARI' || !copy.dados) throw new Error('Este arquivo não é uma cópia do Vidari ou está estragado.')
  say('Vendo o que falta…')
  const plan: Plan = { when: copy.copiaDe, missing: {}, total: 0, have: 0, trashed: 0, photos: [], vault: null, otherVault: false }
  await inBatches(NAMES.filter((c) => copy.dados[c]?.length), async (c) => {
    const [now, gone] = await Promise.all([getAdapter().list(c), getAdapter().listDeleted(c)])
    const have = new Set(now.map((r) => (r as unknown as Row).id))
    const bin = new Set(gone.map((r) => (r as unknown as Row).id))
    const keys = new Set(c === 'preferences' ? now.map((r) => (r as unknown as { key: string }).key) : [])
    const rows = copy.dados[c]!.filter((r) => {
      if (!r?.id) return false
      if (bin.has(r.id)) return void plan.trashed++
      if (have.has(r.id) || (c === 'preferences' && keys.has(String(r.key)))) return void plan.have++
      return true
    })
    if (rows.length) plan.missing[c] = rows
    plan.total += rows.length
  })
  if (supabase && user && entries) {
    const have = new Set(await mediaPaths(user))
    plan.photos = entries.filter((e) => /^fotos\/[\w./ -]+$/.test(e.name) && !e.name.includes('..') && !have.has(e.name.slice(6)))
  }
  const sealed = entries?.find((e) => e.name === 'cofre.json')
  if (sealed) {
    const v = JSON.parse(await text(sealed)) as VaultCopy
    const store = getVaultStore()
    const mine = await store.getKeys()
    // a parte da chave de recuperação só muda quando o Cofre é outro (ou foi refeito)
    if (mine && v.chaves && mine.rec_ct !== v.chaves.rec_ct) plan.otherVault = true
    else if (v.chaves) {
      const items = new Set((await store.listItems()).map((x) => x.id))
      const files = new Set((await allVaultFiles()).map((x) => x.id))
      const add = { keys: mine ? null : v.chaves, items: v.acessos.filter((x) => !items.has(x.id)), files: (v.fotos ?? []).filter((x) => !files.has(x.id)) }
      const count = add.items.length + add.files.length + (add.keys ? 1 : 0)
      if (count) plan.vault = { ...add, count }
    }
  }
  return plan
}

/** Acrescenta um punhado; se um deles não couber (por exemplo, uma marcação que já existe com outro número), deixa só ele de fora. */
async function addRows(c: CollectionName, rows: Row[], out: Row[]): Promise<void> {
  try {
    await getAdapter().insertMissing(c, rows as unknown as NewRecord<typeof c>[])
  } catch (e) {
    if ((e as { kind?: string }).kind === 'network') throw e
    if (rows.length === 1) return void out.push(rows[0]!)
    const half = Math.ceil(rows.length / 2)
    await addRows(c, rows.slice(0, half), out)
    await addRows(c, rows.slice(half), out)
  }
}
export async function bringBack(p: Plan, withVault: boolean, say: Say): Promise<{ added: number; photos: number; left: number }> {
  const user = await userId()
  let photos = 0
  for (let i = 0; user && i < p.photos.length; i += 4) {
    say(`Fotos: ${Math.min(i + 4, p.photos.length)} de ${p.photos.length}…`)
    const done = await Promise.all(
      p.photos.slice(i, i + 4).map(async (e) => {
        const ext = e.name.split('.').pop()!.toLowerCase()
        const type = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', pdf: 'application/pdf', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', wav: 'audio/wav' }[ext]
        if (!type) return false
        // upsert desligado: nunca troca uma foto que já existe
        const { error } = await supabase!.storage.from('midia').upload(`${user}/${e.name.slice(6)}`, new Blob([await e.read()], { type }), { contentType: type, upsert: false })
        return !error
      }),
    )
    photos += done.filter(Boolean).length
  }
  // uma coisa pode depender de outra (o gasto e a viagem dele): as que não couberam tentam de novo depois das outras
  let todo = Object.entries(p.missing).map(([c, rows]) => [c as CollectionName, rows!.map(({ userId: _u, deletedAt: _d, ...r }) => r as Row)] as const)
  let left = p.total
  for (let round = 0; round < 4 && todo.length; round++) {
    const next: (readonly [CollectionName, Row[]])[] = []
    for (const [c, rows] of todo) {
      say(`Trazendo os registros… faltam ${left}`)
      const out: Row[] = []
      await addRows(c, rows, out)
      left -= rows.length - out.length
      if (out.length) next.push([c, out])
    }
    const same = next.reduce((n, [, r]) => n + r.length, 0) === todo.reduce((n, [, r]) => n + r.length, 0)
    todo = next
    if (same) break
  }
  let vault = 0
  if (withVault && p.vault) {
    say('Devolvendo o Cofre, ainda trancado…')
    const store = getVaultStore()
    if (p.vault.keys) await store.saveKeys(p.vault.keys, true)
    for (const x of p.vault.items) {
      await store.saveItem(x, true)
      vault++
    }
    for (const f of p.vault.files) await putVaultRow(f).then(() => vault++).catch(() => left++)
  }
  return { added: p.total - left + vault, photos, left }
}
