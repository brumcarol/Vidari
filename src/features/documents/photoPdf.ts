import { fromB64, toB64 } from '../vault/crypto'
import { VAULT_FILE_MAX, type VaultFile } from '../vault/files'

/** A foto vira JPG de até 2000 px (dá para ler tudo e cabe no Cofre). PDF entra como está. */
export async function readDocFile(file: File): Promise<VaultFile> {
  const name = file.name.slice(0, 120) || 'foto'
  if (file.type === 'application/pdf') {
    if (file.size > VAULT_FILE_MAX) throw new Error('O PDF passa de 4 MB. Tente uma versão menor.')
    return { name, type: 'application/pdf', data: toB64(new Uint8Array(await file.arrayBuffer())) }
  }
  let bmp: ImageBitmap
  try {
    bmp = await createImageBitmap(file)
  } catch {
    throw new Error('Este aparelho não abre este tipo de foto. Mande em JPG ou PNG.')
  }
  const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  const ctx = canvas.getContext('2d')!
  // PNG transparente não pode ficar preto
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.88))
  if (!blob || blob.size > VAULT_FILE_MAX) throw new Error('Não deu para ler esta foto. Tente outra.')
  return { name, type: 'image/jpeg', data: toB64(new Uint8Array(await blob.arrayBuffer())) }
}

/** Junta as fotos num PDF, uma por página A4 (deitada quando a foto é deitada). Tudo no aparelho. */
export async function photosToPdf(title: string, files: VaultFile[]): Promise<Uint8Array> {
  const { PDFDocument } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  doc.setTitle(title)
  doc.setCreator('VIDARI')
  for (const f of files) {
    if (f.type === 'application/pdf') {
      const src = await PDFDocument.load(fromB64(f.data))
      for (const p of await doc.copyPages(src, src.getPageIndices())) doc.addPage(p)
      continue
    }
    const img = await doc.embedJpg(fromB64(f.data))
    const [w, h] = img.width > img.height ? [842, 595] : [595, 842]
    const k = Math.min((w - 48) / img.width, (h - 48) / img.height)
    doc.addPage([w, h]).drawImage(img, { x: (w - img.width * k) / 2, y: (h - img.height * k) / 2, width: img.width * k, height: img.height * k })
  }
  return doc.save()
}
