/** ZIP sem compressão (as fotos já são comprimidas): qualquer celular ou computador abre. Sem dependência nenhuma. */
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
export function crc32(b: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]!) & 255]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const enc = new TextEncoder()
const MAX = 0xffffffff
/** Junta os arquivos conforme chegam: as fotos não precisam ficar todas abertas ao mesmo tempo. */
export class ZipWriter {
  private parts: BlobPart[] = []
  private dir: Uint8Array<ArrayBuffer>[] = []
  private at = 0
  add(name: string, data: Uint8Array<ArrayBuffer>) {
    const n = enc.encode(name)
    const crc = crc32(data)
    const head = new Uint8Array(30 + n.length)
    const v = new DataView(head.buffer)
    v.setUint32(0, 0x04034b50, true)
    v.setUint16(4, 20, true)
    v.setUint16(6, 0x0800, true) // nomes em UTF-8
    v.setUint16(12, 0x21, true) // 01/01/1980: a data de verdade está nos registros
    v.setUint32(14, crc, true)
    v.setUint32(18, data.length, true)
    v.setUint32(22, data.length, true)
    v.setUint16(26, n.length, true)
    head.set(n, 30)
    const c = new Uint8Array(46 + n.length)
    const w = new DataView(c.buffer)
    w.setUint32(0, 0x02014b50, true)
    w.setUint16(4, 20, true)
    c.set(head.subarray(4, 30), 6)
    w.setUint32(42, this.at, true)
    c.set(n, 46)
    this.dir.push(c)
    // guardado como Blob, o navegador pode tirar da memória
    this.parts.push(head, new Blob([data]))
    this.at += head.length + data.length
    if (this.at > MAX || this.dir.length > 65_000) throw new Error('A cópia ficou grande demais para um arquivo só.')
  }
  finish(): Blob {
    const size = this.dir.reduce((n, d) => n + d.length, 0)
    const end = new Uint8Array(22)
    const v = new DataView(end.buffer)
    v.setUint32(0, 0x06054b50, true)
    v.setUint16(8, this.dir.length, true)
    v.setUint16(10, this.dir.length, true)
    v.setUint32(12, size, true)
    v.setUint32(16, this.at, true)
    return new Blob([...this.parts, ...this.dir, end], { type: 'application/zip' })
  }
}
export interface ZipEntry { name: string; read: () => Promise<Uint8Array<ArrayBuffer>> }
/** Lê a lista de arquivos; cada um só é aberto quando pedido, e conferido (CRC). */
export async function readZip(file: Blob): Promise<ZipEntry[]> {
  const bad = () => new Error('Este arquivo não é uma cópia do Vidari ou está estragado.')
  const slice = async (a: number, b: number) => new Uint8Array(await file.slice(a, b).arrayBuffer())
  const tail = await slice(Math.max(0, file.size - 65_557), file.size)
  const tv = new DataView(tail.buffer)
  let e = tail.length - 22
  while (e >= 0 && tv.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) throw bad()
  const count = tv.getUint16(e + 10, true)
  const start = tv.getUint32(e + 16, true)
  const dir = await slice(start, start + tv.getUint32(e + 12, true))
  const v = new DataView(dir.buffer)
  const out: ZipEntry[] = []
  for (let i = 0, at = 0; i < count; i++) {
    if (at + 46 > dir.length || v.getUint32(at, true) !== 0x02014b50 || v.getUint16(at + 10, true) !== 0) throw bad()
    const crc = v.getUint32(at + 16, true)
    const size = v.getUint32(at + 24, true)
    const n = v.getUint16(at + 28, true)
    const pos = v.getUint32(at + 42, true)
    const name = new TextDecoder().decode(dir.subarray(at + 46, at + 46 + n))
    out.push({
      name,
      read: async () => {
        const h = new DataView((await slice(pos, pos + 30)).buffer)
        const from = pos + 30 + h.getUint16(26, true) + h.getUint16(28, true)
        const data = await slice(from, from + size)
        if (data.length !== size || crc32(data) !== crc) throw bad()
        return data
      },
    })
    at += 46 + n + v.getUint16(at + 30, true) + v.getUint16(at + 32, true)
  }
  return out
}
