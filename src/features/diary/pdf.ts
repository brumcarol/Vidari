/**
 * PDF do Diário (pdf-lib, feito no próprio aparelho: nada é enviado para fora).
 * Os registros escolhidos no Arquivo pessoal, um depois do outro, em folha A4, com texto que dá para selecionar.
 * Este arquivo só é carregado quando ela pede o PDF.
 */
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import speN from '@fontsource/spectral/files/spectral-latin-400-normal.woff?url'
import speI from '@fontsource/spectral/files/spectral-latin-400-italic.woff?url'
import latN from '@fontsource/lato/files/lato-latin-400-normal.woff?url'
import latB from '@fontsource/lato/files/lato-latin-700-normal.woff?url'
import { safeText, wrap } from '../poems/pdf'
import type { ArchiveRecord } from './archive'

const W = 595
const H = 842
const MX = 64
const MTOP = 70
const MBOTTOM = 70
const INK = rgb(0.16, 0.13, 0.22)
const MUTED = rgb(0.42, 0.38, 0.48)
const ACCENT = rgb(0.42, 0.3, 0.6)

const load = async (doc: PDFDocument, url: string) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error('fonte')
  return doc.embedFont(await res.arrayBuffer(), { subset: true })
}

export async function diaryPdf(records: ArchiveRecord[], heading = 'Diário terapêutico'): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  doc.setTitle(heading)
  doc.setCreator('VIDARI')
  const [serif, serifI, sans, sansB] = await Promise.all([load(doc, speN), load(doc, speI), load(doc, latN), load(doc, latB)])
  let page: PDFPage = doc.addPage([W, H])
  let y = H - MTOP
  const maxW = W - MX * 2
  const ensure = (h: number) => {
    if (y - h < MBOTTOM) {
      page = doc.addPage([W, H])
      y = H - MTOP
    }
  }
  const lines = (font: PDFFont, size: number, text: string, color = INK, lh = 1.45, indent = 0) => {
    for (const para of text.split('\n')) {
      const ls = para.trim() ? wrap(font, size, safeText(font, para), maxW - indent) : ['']
      for (const l of ls) {
        ensure(size * lh)
        y -= size * lh
        if (l) page.drawText(l, { x: MX + indent, y, size, font, color })
      }
    }
  }
  // capa simples
  lines(serif, 22, heading, ACCENT, 1.3)
  const now = new Date()
  lines(sans, 9.5, `Exportado em ${now.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })} · ${records.length} ${records.length === 1 ? 'registro' : 'registros'} · documento pessoal`, MUTED)
  y -= 18
  for (const r of records) {
    ensure(70)
    page.drawLine({ start: { x: MX, y }, end: { x: W - MX, y }, thickness: 0.6, color: rgb(0.86, 0.82, 0.9) })
    y -= 6
    const when = new Date(r.at).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
    lines(sansB, 8.5, `${r.typeLabel.toUpperCase()} · ${when}`, ACCENT, 1.6)
    if (r.title) lines(serif, 14, r.title, INK, 1.35)
    if (r.sub) lines(serifI, 10, r.sub, MUTED, 1.4)
    y -= 4
    for (const b of r.blocks) {
      if (b.label) lines(sansB, 9.5, b.label, MUTED, 1.5)
      lines(serif, 11, b.text, INK, 1.5)
      y -= 6
    }
    y -= 14
  }
  // números das páginas
  const pages = doc.getPages()
  pages.forEach((p, i) => p.drawText(`${i + 1} / ${pages.length}`, { x: W / 2 - 12, y: 36, size: 8.5, font: sans, color: MUTED }))
  return doc.save()
}
