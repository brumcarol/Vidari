/**
 * Baixar cadernos e fichas em PDF ou Word (.docx), feito no próprio aparelho: nada é enviado para fora.
 * Este arquivo só é carregado quando ela pede o arquivo.
 */
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import speN from '@fontsource/spectral/files/spectral-latin-400-normal.woff?url'
import speI from '@fontsource/spectral/files/spectral-latin-400-italic.woff?url'
import latN from '@fontsource/lato/files/lato-latin-400-normal.woff?url'
import latB from '@fontsource/lato/files/lato-latin-700-normal.woff?url'
import type { NoteBlock } from '@/domain/entities'
import { flatBlocks } from '@/domain/studies'
import { safeText, wrap } from '../poems/pdf'

export type ExportPage = { title: string | null; blocks: NoteBlock[] }
/** Um tópico (ficha) com as páginas do caderno; `chapter` é a divisória (área › idioma › nível…). */
export type ExportSection = { chapter?: string; title: string; status?: string; pages: ExportPage[] }
export type ExportDoc = { title: string; sub?: string; sections: ExportSection[] }
export type ExportFormat = 'pdf' | 'docx'

/** O que tem algo para mostrar no arquivo (imagens enviadas e links de página ficam de fora). */
const shown = (b: NoteBlock) => {
  if (b.type === 'page' || b.type === 'image' || b.type === 'gallery' || b.type === 'video' || b.type === 'sheet') return false
  if (b.type === 'divider') return true
  if (b.type === 'table') return (b.rows ?? []).some((r) => r.some((c) => c.trim()))
  if (b.type === 'link') return !!(b.url || b.text.trim())
  return !!(b.text.trim() || b.body?.trim())
}

/* =================== PDF =================== */

const W = 595
const H = 842
const MX = 64
const MTOP = 70
const MBOTTOM = 70
const INK = rgb(0.16, 0.13, 0.22)
const MUTED = rgb(0.42, 0.38, 0.48)
const ACCENT = rgb(0.24, 0.37, 0.68)
const LINE = rgb(0.85, 0.83, 0.9)

const load = async (doc: PDFDocument, url: string) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error('fonte')
  return doc.embedFont(await res.arrayBuffer(), { subset: true })
}

export async function notesPdf(d: ExportDoc): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  doc.setTitle(d.title)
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
  const lines = (font: PDFFont, size: number, text: string, color = INK, lh = 1.45, indent = 0, bar = false) => {
    for (const para of text.split('\n')) {
      const ls = para.trim() ? wrap(font, size, safeText(font, para), maxW - indent) : ['']
      for (const l of ls) {
        ensure(size * lh)
        y -= size * lh
        if (bar) page.drawLine({ start: { x: MX + 2, y: y - size * 0.35 }, end: { x: MX + 2, y: y + size * 1.05 }, thickness: 2, color: LINE })
        if (l) page.drawText(l, { x: MX + indent, y, size, font, color })
      }
    }
  }
  const table = (rows: string[][]) => {
    const cols = Math.max(...rows.map((r) => r.length))
    if (!cols) return
    const cw = maxW / cols
    const size = 9
    const lh = size * 1.35
    rows.forEach((r, i) => {
      const font = i === 0 ? sansB : sans
      const cells = Array.from({ length: cols }, (_, j) => (r[j] ?? '').split('\n').flatMap((p) => (p.trim() ? wrap(font, size, safeText(font, p), cw - 8) : [''])))
      const h = Math.max(...cells.map((c) => c.length)) * lh + 6
      ensure(h)
      const top = y
      cells.forEach((c, j) => c.forEach((l, k) => l && page.drawText(l, { x: MX + j * cw + 4, y: top - 3 - (k + 1) * lh + 3, size, font, color: INK })))
      y -= h
      page.drawLine({ start: { x: MX, y }, end: { x: W - MX, y }, thickness: i === 0 ? 0.9 : 0.4, color: LINE })
    })
    y -= 6
  }
  const blocks = (bs: NoteBlock[]) => {
    let n = 0
    for (const b of flatBlocks(bs).filter(shown)) {
      n = b.type === 'ol' ? n + 1 : 0
      const ind = (b.indent ?? 0) * 14
      switch (b.type) {
        case 'h1':
          y -= 6
          lines(serif, 16, b.text, INK, 1.35)
          break
        case 'h2':
          y -= 4
          lines(serif, 13.5, b.text, INK, 1.35)
          break
        case 'h3':
        case 'h4':
          y -= 2
          lines(sansB, 11, b.text, INK, 1.45)
          break
        case 'ul':
          lines(serif, 11, `•  ${b.text}`, INK, 1.5, ind + 8)
          break
        case 'ol':
          lines(serif, 11, `${n}.  ${b.text}`, INK, 1.5, ind + 8)
          break
        case 'todo':
          lines(serif, 11, `${b.checked ? '[x]' : '[  ]'}  ${b.text}`, INK, 1.5, ind + 8)
          break
        case 'quote':
        case 'callout':
          lines(serifI, 11, b.text, b.type === 'quote' ? MUTED : INK, 1.5, 12, true)
          break
        case 'toggle':
          lines(sansB, 10.5, b.text, INK, 1.5)
          if (b.body) lines(serif, 11, b.body, INK, 1.5, 12)
          break
        case 'link':
          lines(serif, 11, b.text || b.url || '', ACCENT, 1.5)
          if (b.url && b.text) lines(sans, 8.5, b.url, MUTED, 1.4)
          break
        case 'divider':
          ensure(14)
          y -= 7
          page.drawLine({ start: { x: MX, y }, end: { x: W - MX, y }, thickness: 0.5, color: LINE })
          y -= 7
          break
        case 'table':
          y -= 4
          table(b.rows ?? [])
          break
        default:
          lines(serif, 11, b.text, INK, 1.5)
      }
      y -= 3
    }
  }

  lines(serif, 24, d.title, ACCENT, 1.3)
  const when = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  lines(sans, 9.5, `${d.sub ? `${d.sub} · ` : ''}baixado em ${when}`, MUTED)
  y -= 14
  let chapter: string | undefined
  d.sections.forEach((s, i) => {
    if (s.chapter && s.chapter !== chapter) {
      chapter = s.chapter
      ensure(60)
      y -= 10
      lines(sansB, 8.5, s.chapter.toUpperCase(), ACCENT, 1.6)
    }
    if (i > 0 || d.sections.length > 1) {
      ensure(70)
      page.drawLine({ start: { x: MX, y }, end: { x: W - MX, y }, thickness: 0.6, color: LINE })
      y -= 6
    }
    if (!(d.sections.length === 1 && d.title.startsWith(s.title))) lines(serif, 17, s.title, INK, 1.35)
    if (s.status) lines(sans, 8.5, s.status, MUTED, 1.5)
    y -= 4
    for (const p of s.pages) {
      if (p.title) {
        ensure(40)
        y -= 6
        lines(sansB, 9, p.title.toUpperCase(), MUTED, 1.6)
      }
      blocks(p.blocks)
    }
    y -= 14
  })
  const pages = doc.getPages()
  pages.forEach((p, i) => p.drawText(`${i + 1} / ${pages.length}`, { x: W / 2 - 12, y: 36, size: 8.5, font: sans, color: MUTED }))
  return doc.save()
}

/* =================== Word (.docx) =================== */

/** Tira os caracteres de controle (o Word não abre o arquivo com eles) e escapa o XML. */
const esc = (s: string) =>
  [...s]
    .filter((ch) => {
      const c = ch.codePointAt(0)!
      return c >= 32 || c === 9 || c === 10 || c === 13
    })
    .join('')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
const runs = (text: string, rpr = '') =>
  text
    .split('\n')
    .map((l, i) => `${i ? '<w:r><w:br/></w:r>' : ''}<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(l)}</w:t></w:r>`)
    .join('')
const para = (text: string, style?: string, opts: { ind?: number; rpr?: string } = {}) => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${opts.ind ? `<w:ind w:left="${opts.ind}"/>` : ''}</w:pPr>${runs(text, opts.rpr)}</w:p>`

function docxBody(d: ExportDoc): string {
  const out: string[] = [para(d.title, 'Title')]
  const when = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  out.push(para(`${d.sub ? `${d.sub} · ` : ''}baixado em ${when}`, 'Subtitle'))
  let chapter: string | undefined
  for (const s of d.sections) {
    if (s.chapter && s.chapter !== chapter) {
      chapter = s.chapter
      out.push(para(s.chapter, 'Chapter'))
    }
    if (!(d.sections.length === 1 && d.title.startsWith(s.title))) out.push(para(s.title, 'Heading1'))
    if (s.status) out.push(para(s.status, 'Subtitle'))
    for (const p of s.pages) {
      if (p.title) out.push(para(p.title, 'Heading2'))
      let n = 0
      for (const b of flatBlocks(p.blocks).filter(shown)) {
        n = b.type === 'ol' ? n + 1 : 0
        const ind = 360 + (b.indent ?? 0) * 360
        switch (b.type) {
          case 'h1':
            out.push(para(b.text, 'Heading2'))
            break
          case 'h2':
            out.push(para(b.text, 'Heading3'))
            break
          case 'h3':
          case 'h4':
            out.push(para(b.text, undefined, { rpr: '<w:b/>' }))
            break
          case 'ul':
            out.push(para(`•  ${b.text}`, undefined, { ind }))
            break
          case 'ol':
            out.push(para(`${n}.  ${b.text}`, undefined, { ind }))
            break
          case 'todo':
            out.push(para(`${b.checked ? '☑' : '☐'}  ${b.text}`, undefined, { ind }))
            break
          case 'quote':
          case 'callout':
            out.push(para(b.text, 'Quote'))
            break
          case 'toggle':
            out.push(para(b.text, undefined, { rpr: '<w:b/>' }))
            if (b.body) out.push(para(b.body, undefined, { ind: 360 }))
            break
          case 'link':
            out.push(para(b.text && b.url ? `${b.text} (${b.url})` : b.text || b.url || ''))
            break
          case 'divider':
            out.push('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="D9D6E8"/></w:pBdr></w:pPr></w:p>')
            break
          case 'table': {
            const rows = b.rows ?? []
            const cols = Math.max(...rows.map((r) => r.length))
            const tr = rows
              .map(
                (r, i) =>
                  `<w:tr>${Array.from({ length: cols }, (_, j) => `<w:tc><w:tcPr><w:tcW w:w="${Math.floor(9000 / cols)}" w:type="dxa"/></w:tcPr>${para(r[j] ?? '', undefined, { rpr: i === 0 ? '<w:b/>' : '' })}</w:tc>`).join('')}</w:tr>`,
              )
              .join('')
            out.push(`<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="D9D6E8"/><w:left w:val="single" w:sz="4" w:color="D9D6E8"/><w:bottom w:val="single" w:sz="4" w:color="D9D6E8"/><w:right w:val="single" w:sz="4" w:color="D9D6E8"/><w:insideH w:val="single" w:sz="4" w:color="D9D6E8"/><w:insideV w:val="single" w:sz="4" w:color="D9D6E8"/></w:tblBorders></w:tblPr>${tr}</w:tbl>`, para(''))
            break
          }
          default:
            out.push(para(b.text))
        }
      }
    }
  }
  return out.join('')
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia" w:cs="Georgia"/><w:sz w:val="22"/><w:color w:val="2A2540"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="60"/></w:pPr><w:rPr><w:sz w:val="48"/><w:color w:val="3D5FAE"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="18"/><w:color w:val="6B6680"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Chapter"><w:name w:val="Divisória"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="360"/></w:pPr><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:b/><w:caps/><w:sz w:val="18"/><w:color w:val="3D5FAE"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="320" w:after="80"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:sz w:val="34"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="60"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:sz w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="40"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:sz w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="360"/><w:pBdr><w:left w:val="single" w:sz="12" w:space="8" w:color="D9D6E8"/></w:pBdr></w:pPr><w:rPr><w:i/><w:color w:val="5B5670"/></w:rPr></w:style>
</w:styles>`

export function notesDocx(d: ExportDoc): Uint8Array {
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${docxBody(d)}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1300" w:right="1300" w:bottom="1300" w:left="1300" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`
  const files: [string, string][] = [
    [
      '[Content_Types].xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
    ],
    [
      '_rels/.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    ],
    [
      'word/_rels/document.xml.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ],
    ['word/styles.xml', STYLES],
    ['word/document.xml', document],
  ]
  return zip(files.map(([n, s]) => [n, new TextEncoder().encode(s)]))
}

/* ---------- zip sem compressão (o .docx é um zip) ---------- */

let CRC: Uint32Array | null = null
function crc32(b: Uint8Array) {
  if (!CRC) {
    CRC = new Uint32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      CRC[n] = c >>> 0
    }
  }
  let c = 0xffffffff
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]!) & 0xff]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

export function zip(files: [string, Uint8Array][]): Uint8Array {
  const enc = new TextEncoder()
  const chunks: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  for (const [name, data] of files) {
    const nm = enc.encode(name)
    const crc = crc32(data)
    const local = new Uint8Array(30 + nm.length)
    const v = new DataView(local.buffer)
    v.setUint32(0, 0x04034b50, true)
    v.setUint16(4, 20, true)
    v.setUint16(6, 0x0800, true)
    v.setUint16(8, 0, true)
    v.setUint16(10, 0, true)
    v.setUint16(12, 0x21, true)
    v.setUint32(14, crc, true)
    v.setUint32(18, data.length, true)
    v.setUint32(22, data.length, true)
    v.setUint16(26, nm.length, true)
    local.set(nm, 30)
    const cd = new Uint8Array(46 + nm.length)
    const c = new DataView(cd.buffer)
    c.setUint32(0, 0x02014b50, true)
    c.setUint16(4, 20, true)
    c.setUint16(6, 20, true)
    c.setUint16(8, 0x0800, true)
    c.setUint16(14, 0x21, true)
    c.setUint32(16, crc, true)
    c.setUint32(20, data.length, true)
    c.setUint32(24, data.length, true)
    c.setUint16(28, nm.length, true)
    c.setUint32(42, offset, true)
    cd.set(nm, 46)
    chunks.push(local, data)
    central.push(cd)
    offset += local.length + data.length
  }
  const cdSize = central.reduce((s, x) => s + x.length, 0)
  const end = new Uint8Array(22)
  const e = new DataView(end.buffer)
  e.setUint32(0, 0x06054b50, true)
  e.setUint16(8, files.length, true)
  e.setUint16(10, files.length, true)
  e.setUint32(12, cdSize, true)
  e.setUint32(16, offset, true)
  const all = [...chunks, ...central, end]
  const out = new Uint8Array(all.reduce((s, x) => s + x.length, 0))
  let p = 0
  for (const x of all) {
    out.set(x, p)
    p += x.length
  }
  return out
}

/* ---------- baixar ---------- */

export function fileName(name: string) {
  return (
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .toLowerCase()
      .slice(0, 60) || 'caderno'
  )
}

export async function downloadNotes(d: ExportDoc, fmt: ExportFormat) {
  const bytes = fmt === 'pdf' ? await notesPdf(d) : notesDocx(d)
  const type = fmt === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${fileName(d.title)}.${fmt}`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
