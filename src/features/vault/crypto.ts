/**
 * Criptografia do Cofre (21/12). Tudo acontece no aparelho, com a Web Crypto do navegador
 * (padrões abertos, sem algoritmo inventado):
 *  - PBKDF2-SHA256 (600 mil rodadas, sal aleatório) transforma a senha numa chave que só tranca/destranca;
 *  - AES-GCM 256 (criptografia autenticada: detecta qualquer alteração) cifra as chaves e os dados;
 *  - HKDF-SHA256 transforma a chave de recuperação (160 bits aleatórios) na outra chave que tranca.
 * O cofre tem DUAS chaves aleatórias: a de “dados” (nome, link, login, observações) e a de “senhas”.
 * Abrir o cofre guarda só a de dados na memória; a de senhas só é destrancada quando você confirma
 * a senha de novo (para mostrar ou copiar), e é esquecida logo depois.
 * O servidor só recebe textos embaralhados (base64). Nada daqui vai para logs.
 */

const enc = new TextEncoder()
const dec = new TextDecoder()
export const ITERATIONS = 600_000
const WRAP_AAD = enc.encode('vidari-cofre-v1:chaves')

const subtle = () => {
  const s = globalThis.crypto?.subtle
  if (!s) throw new Error('Este navegador não tem a criptografia necessária para o Cofre.')
  return s
}
const rand = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n))

export const toB64 = (b: Uint8Array) => {
  let s = ''
  for (const x of b) s += String.fromCharCode(x)
  return btoa(s)
}
export const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

/** O que fica guardado (no Supabase ou, no modo local, no navegador): só coisas cifradas. */
export type VaultKeysRecord = {
  version: number
  kdf: 'PBKDF2-SHA256'
  iterations: number
  salt: string
  wrap_iv: string
  wrap_ct: string
  rec_salt: string
  rec_iv: string
  rec_ct: string
  cats_iv: string | null
  cats_ct: string | null
}
export type Sealed = { iv: string; ct: string }

async function passwordKek(password: string, salt: Uint8Array, iterations: number) {
  const base = await subtle().importKey('raw', enc.encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey'])
  return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

async function recoveryKek(code: Uint8Array, salt: Uint8Array) {
  const base = await subtle().importKey('raw', code as BufferSource, 'HKDF', false, ['deriveKey'])
  return subtle().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: salt as BufferSource, info: enc.encode('vidari-cofre-v1:recuperacao') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

const aesKey = (raw: Uint8Array) => subtle().importKey('raw', raw as BufferSource, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])

async function seal(key: CryptoKey, data: Uint8Array, aad: Uint8Array): Promise<Sealed> {
  const iv = rand(12)
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad as BufferSource }, key, data as BufferSource))
  return { iv: toB64(iv), ct: toB64(ct) }
}
async function open(key: CryptoKey, s: Sealed, aad: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(s.iv) as BufferSource, additionalData: aad as BufferSource }, key, fromB64(s.ct) as BufferSource))
}

// Chave de recuperação: 20 bytes aleatórios em base32 (sem letras que confundem), em grupos de 4.
const B32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function formatRecovery(b: Uint8Array) {
  let bits = 0
  let val = 0
  let out = ''
  for (const x of b) {
    val = (val << 8) | x
    bits += 8
    while (bits >= 5) {
      out += B32[(val >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31]
  return out.match(/.{1,4}/g)!.join('-')
}
export function parseRecovery(code: string): Uint8Array | null {
  const s = code.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (s.length !== 32) return null
  let bits = 0
  let val = 0
  const out: number[] = []
  for (const ch of s) {
    const i = B32.indexOf(ch)
    if (i < 0) return null
    val = ((val << 5) | i) & 0xffff
    bits += 5
    if (bits >= 8) {
      out.push((val >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return new Uint8Array(out.slice(0, 20))
}

/** Chaves destrancadas (em memória, nunca guardadas): a de dados e, só quando confirmado, a de senhas. */
export type OpenKeys = { data: CryptoKey }

async function wrapBoth(password: string, both: Uint8Array) {
  const salt = rand(16)
  const s = await seal(await passwordKek(password, salt, ITERATIONS), both, WRAP_AAD)
  return { iterations: ITERATIONS, salt: toB64(salt), wrap_iv: s.iv, wrap_ct: s.ct }
}

/** Cria um cofre novo: as duas chaves aleatórias, trancadas com a senha e com a chave de recuperação. */
export async function createVault(password: string): Promise<{ record: VaultKeysRecord; recovery: string; keys: OpenKeys }> {
  const both = rand(64)
  const code = rand(20)
  const recSalt = rand(16)
  const rec = await seal(await recoveryKek(code, recSalt), both, WRAP_AAD)
  const record: VaultKeysRecord = { version: 1, kdf: 'PBKDF2-SHA256', ...(await wrapBoth(password, both)), rec_salt: toB64(recSalt), rec_iv: rec.iv, rec_ct: rec.ct, cats_iv: null, cats_ct: null }
  const keys = { data: await aesKey(both.slice(0, 32)) }
  both.fill(0)
  const recovery = formatRecovery(code)
  code.fill(0)
  return { record, recovery, keys }
}

async function unwrapWithPassword(record: VaultKeysRecord, password: string): Promise<Uint8Array | null> {
  try {
    return await open(await passwordKek(password, fromB64(record.salt), record.iterations), { iv: record.wrap_iv, ct: record.wrap_ct }, WRAP_AAD)
  } catch {
    return null
  }
}

/** Abre o cofre com a senha. Devolve só a chave de dados (a de senhas fica trancada). null = senha não confere. */
export async function unlock(record: VaultKeysRecord, password: string): Promise<OpenKeys | null> {
  const both = await unwrapWithPassword(record, password)
  if (!both) return null
  const keys = { data: await aesKey(both.slice(0, 32)) }
  both.fill(0)
  return keys
}

/** Destranca a chave de senhas (para mostrar, copiar ou gravar uma senha). null = senha não confere. */
export async function unlockSecrets(record: VaultKeysRecord, password: string): Promise<CryptoKey | null> {
  const both = await unwrapWithPassword(record, password)
  if (!both) return null
  const key = await aesKey(both.slice(32))
  both.fill(0)
  return key
}

/** Esqueceu a senha (ou ela mudou): abre com a chave de recuperação e tranca de novo com a senha nova. */
export async function recover(record: VaultKeysRecord, code: string, newPassword: string): Promise<{ record: VaultKeysRecord; keys: OpenKeys } | null> {
  const raw = parseRecovery(code)
  if (!raw) return null
  let both: Uint8Array
  try {
    both = await open(await recoveryKek(raw, fromB64(record.rec_salt)), { iv: record.rec_iv, ct: record.rec_ct }, WRAP_AAD)
  } catch {
    return null
  } finally {
    raw.fill(0)
  }
  const next = { ...record, ...(await wrapBoth(newPassword, both)) }
  const keys = { data: await aesKey(both.slice(0, 32)) }
  both.fill(0)
  return { record: next, keys }
}

/** Cifra um objeto. `aad` amarra o texto ao seu lugar (ex.: o id do acesso), para não dar para trocar de linha. */
export async function sealJSON(key: CryptoKey, value: unknown, aad: string): Promise<Sealed> {
  return seal(key, enc.encode(JSON.stringify(value)), enc.encode(aad))
}
export async function openJSON<T>(key: CryptoKey, s: Sealed, aad: string): Promise<T> {
  return JSON.parse(dec.decode(await open(key, s, enc.encode(aad)))) as T
}

/** Senha forte aleatória (sem caracteres que confundem). */
export function strongPassword(len = 20) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*-_=+?'
  const out: string[] = []
  // descarta valores que dariam viés (rejeição)
  const limit = 256 - (256 % chars.length)
  while (out.length < len) for (const x of rand(len * 2)) if (x < limit && out.length < len) out.push(chars[x % chars.length]!)
  return out.join('')
}
