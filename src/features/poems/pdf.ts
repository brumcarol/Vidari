/**
 * PDF de verdade do Caderno de Poemas (pdf-lib, feito no próprio aparelho: nada sai dele).
 * O texto vai como texto (dá para selecionar e copiar), com a fonte do poema embutida e os espaços
 * e as estrofes exatamente como foram escritos. Folha A5.
 * Este arquivo só é carregado quando ela pede um PDF.
 */
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage, type RGB } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import type { Poem, PoemCollection, PoemCover, PoemStyle } from '@/domain/entities'
import { poemName } from '@/domain/poems'
import { mediaUrl } from '@/data/media'
import { COVER_FONTS, fontById, fullStyle, inkFor, paperById, STANZA_GAPS } from './look'
import corN from '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff?url'
import corI from '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-italic.woff?url'
import speN from '@fontsource/spectral/files/spectral-latin-400-normal.woff?url'
import speI from '@fontsource/spectral/files/spectral-latin-400-italic.woff?url'
import basN from '@fontsource/libre-baskerville/files/libre-baskerville-latin-400-normal.woff?url'
import basI from '@fontsource/libre-baskerville/files/libre-baskerville-latin-400-italic.woff?url'
import carN from '@fontsource/cardo/files/cardo-latin-400-normal.woff?url'
import carI from '@fontsource/cardo/files/cardo-latin-400-italic.woff?url'
import oldN from '@fontsource/old-standard-tt/files/old-standard-tt-latin-400-normal.woff?url'
import oldI from '@fontsource/old-standard-tt/files/old-standard-tt-latin-400-italic.woff?url'
import fellN from '@fontsource/im-fell-english/files/im-fell-english-latin-400-normal.woff?url'
import fellI from '@fontsource/im-fell-english/files/im-fell-english-latin-400-italic.woff?url'
import aliN from '@fontsource/alice/files/alice-latin-400-normal.woff?url'
import latN from '@fontsource/lato/files/lato-latin-400-normal.woff?url'
import latI from '@fontsource/lato/files/lato-latin-400-italic.woff?url'
import gvN from '@fontsource/great-vibes/files/great-vibes-latin-400-normal.woff?url'
import tanN from '@fontsource/tangerine/files/tangerine-latin-400-normal.woff?url'
import cinN from '@fontsource/cinzel/files/cinzel-latin-400-normal.woff?url'

const FILES: Record<string, { n: string; i?: string }> = {
  cormorant: { n: corN, i: corI },
  spectral: { n: speN, i: speI },
  baskerville: { n: basN, i: basI },
  cardo: { n: carN, i: carI },
  oldstandard: { n: oldN, i: oldI },
  imfell: { n: fellN, i: fellI },
  alice: { n: aliN },
  lato: { n: latN, i: latI },
  greatvibes: { n: gvN },
  tangerine: { n: tanN },
  cinzel: { n: cinN },
}

/** Tamanhos da folha (pontos): A4, A5 e livro (14 × 21 cm). */
export const PAGE_SIZES = { a5: { label: 'A5', w: 420, h: 595, mx: 54 }, livro: { label: 'Livro (14 × 21 cm)', w: 397, h: 595, mx: 50 }, a4: { label: 'A4', w: 595, h: 842, mx: 78 } } as const
export type PageSize = keyof typeof PAGE_SIZES
let W = 420
let H = 595
let MX = 54
const setPageSize = (k: PageSize | undefined) => {
  const s = PAGE_SIZES[k ?? 'a5'] ?? PAGE_SIZES.a5
  W = s.w
  H = s.h
  MX = s.mx
}
const MTOP = 62
const MBOTTOM = 64

type Fonts = { get: (key: string, italic?: boolean) => Promise<PDFFont> }

function fontLoader(doc: PDFDocument): Fonts {
  const cache = new Map<string, Promise<PDFFont>>()
  return {
    get(key, italic = false) {
      const id = `${key}:${italic ? 'i' : 'n'}`
      let p = cache.get(id)
      if (!p) {
        p = (async () => {
          if (key === 'courier') return doc.embedFont(italic ? StandardFonts.CourierOblique : StandardFonts.Courier)
          const f = FILES[key] ?? FILES.cormorant!
          const url = italic && f.i ? f.i : f.n
          const res = await fetch(url)
          if (!res.ok) throw new Error('fonte')
          return doc.embedFont(await res.arrayBuffer(), { subset: true })
        })()
        cache.set(id, p)
      }
      return p
    },
  }
}

const sets = new WeakMap<PDFFont, Set<number>>()
/** Troca o que a fonte não tem (ex.: emoji) por algo que ela tem: tira o acento ou usa “?”. Nunca quebra o PDF. */
export function safeText(font: PDFFont, text: string) {
  let set = sets.get(font)
  if (!set) {
    set = new Set(font.getCharacterSet())
    sets.set(font, set)
  }
  let out = ''
  for (const ch of text.replace(/\t/g, '    ').replace(/[\u00a0\u2007\u202f]/g, ' ')) {
    const cp = ch.codePointAt(0)!
    if (set.has(cp)) out += ch
    else if (cp < 32) continue
    else {
      const plain = ch.normalize('NFD').replace(/[̀-ͯ]/g, '')
      out += plain && [...plain].every((c) => set.has(c.codePointAt(0)!)) ? plain : set.has(63) ? '?' : ''
    }
  }
  return out
}

const hex = (h: string | undefined, fallback = '#2b2140'): RGB => {
  const m = /^#?([0-9a-f]{6})$/i.exec(h ?? '') ?? /^#?([0-9a-f]{6})$/i.exec(fallback)!
  const n = parseInt(m[1]!, 16)
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

/** Quebra um texto em linhas que cabem na largura (mantendo o recuo do começo do verso). */
function wrap(font: PDFFont, size: number, text: string, maxW: number, hang = 0): string[] {
  if (font.widthOfTextAtSize(text, size) <= maxW) return [text]
  const indent = /^\s*/.exec(text)![0]
  const words = text.slice(indent.length).split(/(\s+)/)
  const lines: string[] = []
  let cur = indent
  for (const w of words) {
    const tryLine = cur + w
    const limit = lines.length ? maxW - hang : maxW
    if (font.widthOfTextAtSize(tryLine, size) <= limit || !cur.trim()) cur = tryLine
    else {
      lines.push(cur.trimEnd())
      cur = w.trimStart()
    }
    // palavra maior que a linha: corta
    while (font.widthOfTextAtSize(cur, size) > (lines.length ? maxW - hang : maxW) && cur.length > 1) {
      let k = cur.length - 1
      while (k > 1 && font.widthOfTextAtSize(cur.slice(0, k), size) > (lines.length ? maxW - hang : maxW)) k--
      lines.push(cur.slice(0, k))
      cur = cur.slice(k)
    }
  }
  if (cur.trim()) lines.push(cur.trimEnd())
  return lines.length ? lines : ['']
}

/* ------------------------------------------------------------------ páginas */

type Look = { bg: RGB | null; ink: RGB; muted: RGB }
type Ctx = { doc: PDFDocument; fonts: Fonts }

function newPage(ctx: Ctx, look: Look) {
  const page = ctx.doc.addPage([W, H])
  if (look.bg) page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: look.bg })
  return page
}

function lookOf(style: Required<PoemStyle>, background: boolean, typography: boolean): Look {
  const paper = paperById(style.paper)
  const inkHex = typography && style.color ? style.color : background ? paper.ink : '#1f1b2b'
  const ink = hex(inkHex)
  return { bg: background ? hex(paperBg(paper.bg)) : null, ink, muted: hex(background && paper.dark ? '#b9b2c9' : '#6f6880') }
}
/** Papéis com gradiente: a primeira cor. */
const paperBg = (bg: string) => /#[0-9a-f]{6}/i.exec(bg)?.[0] ?? '#ffffff'

type PoemOpts = { typography: boolean; background: boolean }

/** Desenha um poema a partir de uma página nova. Devolve a primeira página dele. */
async function drawPoem(ctx: Ctx, poem: Poem, opts: PoemOpts, onPage?: (p: PDFPage) => void) {
  const style = fullStyle(opts.typography ? poem.style : {})
  const look = lookOf(style, opts.background, opts.typography)
  const key = opts.typography ? fontById(style.font).pdf : 'cormorant'
  const font = await ctx.fonts.get(key)
  const size = Math.min(24, Math.max(9, style.size * 0.6 * (W > 500 ? 1.15 : 1)))
  const lh = size * (opts.typography ? style.lineHeight : 1.6)
  const gap = size * (opts.typography ? STANZA_GAPS[style.stanzaGap] : 1) * 1.1
  const widthPx = { estreita: 0.72, media: 0.86, larga: 1 }[opts.typography ? style.width : 'media']
  const maxW = (W - 2 * MX) * widthPx
  const left = (W - maxW) / 2
  const align = opts.typography ? style.align : 'left'
  let page = newPage(ctx, look)
  const first = page
  onPage?.(page)
  let y = H - MTOP
  const title = poem.title?.trim()
  if (title) {
    const tSize = size * 1.45
    for (const l of wrap(font, tSize, safeText(font, title), maxW)) {
      const w = font.widthOfTextAtSize(l, tSize)
      const x = align === 'center' ? left + (maxW - w) / 2 : align === 'right' ? left + maxW - w : left
      page.drawText(l, { x, y: y - tSize, size: tSize, font, color: look.ink })
      y -= tSize * 1.3
    }
    y -= size * 1.4
  }
  const lines = poem.body.replace(/\r\n?/g, '\n').split('\n')
  // tira as linhas em branco do fim
  while (lines.length && !lines[lines.length - 1]!.trim()) lines.pop()
  for (const raw of lines) {
    if (!raw.trim()) {
      y -= gap
      continue
    }
    for (const [i, l] of wrap(font, size, safeText(font, raw), maxW, size * 1.2).entries()) {
      if (y - lh < MBOTTOM) {
        page = newPage(ctx, look)
        onPage?.(page)
        y = H - MTOP
      }
      const text = i ? l.trimStart() : l
      const w = font.widthOfTextAtSize(text, size)
      const hang = i ? size * 1.2 : 0
      const x = align === 'center' ? left + (maxW - w) / 2 : align === 'right' ? left + maxW - w : left + hang
      page.drawText(text, { x, y: y - size, size, font, color: look.ink })
      y -= lh
    }
  }
  if (!poem.body.trim()) page.drawText(safeText(font, '(sem texto)'), { x: left, y: y - size, size, font, color: look.muted })
  return first
}

/* ------------------------------------------------------------------ capa */

async function photoBytes(ref: string): Promise<{ bytes: ArrayBuffer; w: number; h: number } | null> {
  try {
    const url = await mediaUrl(ref)
    const blob = await (await fetch(url)).blob()
    const bmp = await createImageBitmap(blob)
    const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bmp.width * scale)
    canvas.height = Math.round(bmp.height * scale)
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    const jpg = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.86))
    if (!jpg) return null
    return { bytes: await jpg.arrayBuffer(), w: canvas.width, h: canvas.height }
  } catch {
    return null
  }
}

const BRANCH = ['M45 118C45 80 40 50 20 18', 'M38 70c-14-4-22-14-24-26 12 2 22 10 24 26z', 'M42 48c10-8 22-10 32-6-6 10-18 14-32 6z', 'M30 34c-10-6-14-16-12-24 10 4 14 14 12 24z', 'M44 92c12-6 24-6 32 0-8 8-20 8-32 0z']

async function drawCover(ctx: Ctx, cover: PoemCover, fallbackTitle: string) {
  const page = ctx.doc.addPage([W, H])
  const bg = cover.bg || '#3c4f45'
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: hex(bg) })
  if (cover.kind === 'foto' && cover.image) {
    const img = await photoBytes(cover.image)
    if (img) {
      const pic: PDFImage = await ctx.doc.embedJpg(img.bytes)
      const s = Math.max(W / img.w, H / img.h)
      page.drawImage(pic, { x: (W - img.w * s) / 2, y: (H - img.h * s) / 2, width: img.w * s, height: img.h * s })
      const shade = cover.shade ?? 0.35
      if (shade > 0) page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.08, 0.06, 0.1), opacity: shade })
    }
  }
  const ink = hex(cover.ink || (cover.kind === 'foto' ? '#ffffff' : inkFor(bg)))
  const orn = cover.ornament ?? 'nenhum'
  if (orn === 'moldura') page.drawRectangle({ x: 20, y: 20, width: W - 40, height: H - 40, borderColor: ink, borderWidth: 0.9, borderOpacity: 0.75 })
  if (orn === 'estrelas')
    for (const [x, y, r] of [
      [50, 60, 1.8],
      [126, 110, 1.1],
      [218, 40, 1.5],
      [296, 90, 1],
      [360, 30, 1.7],
      [384, 130, 0.9],
      [84, 150, 0.9],
    ] as const)
      page.drawCircle({ x, y: H - y, size: r, color: ink, opacity: 0.85 })
  if (orn === 'ramo') for (const d of BRANCH) page.drawSvgPath(d, { x: W - 120, y: H - 34, scale: 0.9, borderColor: ink, borderWidth: 1.1, borderOpacity: 0.8 })

  const tf = await ctx.fonts.get(fontById(cover.titleFont, COVER_FONTS).pdf)
  const sf = await ctx.fonts.get(fontById(cover.textFont, COVER_FONTS).pdf, true)
  const title = (cover.title ?? fallbackTitle).trim()
  const maxW = W - 2 * MX
  const tSize = W > 500 ? 40 : 30
  const sSize = 13
  const tLines = title ? wrap(tf, tSize, safeText(tf, title), maxW) : []
  const sLines = cover.subtitle?.trim() ? wrap(sf, sSize, safeText(sf, cover.subtitle.trim()), maxW) : []
  const blockH = tLines.length * tSize * 1.15 + (sLines.length ? 10 + sLines.length * sSize * 1.35 : 0) + (orn === 'filete' ? 22 : 0)
  const place = cover.place ?? 'baixo'
  let y = place === 'topo' ? H - 80 : place === 'meio' ? H / 2 + blockH / 2 : 80 + blockH
  const align = cover.align ?? 'left'
  const xOf = (w: number) => (align === 'center' ? (W - w) / 2 : align === 'right' ? W - MX - w : MX)
  if (orn === 'filete') {
    const w = 120
    const x = xOf(w)
    page.drawLine({ start: { x, y: y - 6 }, end: { x: x + w / 2 - 8, y: y - 6 }, thickness: 0.8, color: ink })
    page.drawLine({ start: { x: x + w / 2 + 8, y: y - 6 }, end: { x: x + w, y: y - 6 }, thickness: 0.8, color: ink })
    page.drawSvgPath('M0 -4 L4 0 L0 4 L-4 0 Z', { x: x + w / 2, y: y - 6, color: ink })
    y -= 22
  }
  for (const l of tLines) {
    page.drawText(l, { x: xOf(tf.widthOfTextAtSize(l, tSize)), y: y - tSize, size: tSize, font: tf, color: ink })
    y -= tSize * 1.15
  }
  if (sLines.length) y -= 10
  for (const l of sLines) {
    page.drawText(l, { x: xOf(sf.widthOfTextAtSize(l, sSize)), y: y - sSize, size: sSize, font: sf, color: ink, opacity: 0.9 })
    y -= sSize * 1.35
  }
  return page
}

/* ------------------------------------------------------------------ texto corrido (dedicatória, abertura) */

async function drawProse(ctx: Ctx, text: string, opts: { italic?: boolean; center?: boolean; middle?: boolean }) {
  const font = await ctx.fonts.get('cormorant', !!opts.italic)
  const size = 12.5
  const lh = size * 1.55
  const maxW = W - 2 * MX
  const look: Look = { bg: null, ink: hex('#1f1b2b'), muted: hex('#6f6880') }
  const lines: string[] = []
  for (const para of text.replace(/\r\n?/g, '\n').split('\n')) lines.push(...(para.trim() ? wrap(font, size, safeText(font, para), maxW) : ['']))
  let page = newPage(ctx, look)
  const total = lines.length * lh
  let y = opts.middle && total < H - MTOP - MBOTTOM ? H / 2 + total / 2 + 40 : H - MTOP
  for (const l of lines) {
    if (y - lh < MBOTTOM) {
      page = newPage(ctx, look)
      y = H - MTOP
    }
    const w = font.widthOfTextAtSize(l, size)
    page.drawText(l, { x: opts.center ? (W - w) / 2 : MX, y: y - size, size, font, color: look.ink })
    y -= lh
  }
}

async function drawPageNumbers(ctx: Ctx, skip: Set<number>) {
  const font = await ctx.fonts.get('cormorant')
  ctx.doc.getPages().forEach((p, i) => {
    if (skip.has(i)) return
    const t = String(i + 1)
    p.drawText(t, { x: (W - font.widthOfTextAtSize(t, 10)) / 2, y: 30, size: 10, font, color: hex('#6f6880') })
  })
}

/* ------------------------------------------------------------------ o que as telas chamam */

export type PoemPdfOptions = { cover: boolean; typography: boolean; background: boolean; size?: PageSize }

export async function poemPdf(poem: Poem, opts: PoemPdfOptions): Promise<Uint8Array> {
  setPageSize(opts.size)
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  doc.setTitle(poemName(poem))
  doc.setCreator('VIDARI · Caderno de Poemas')
  doc.setLanguage('pt-BR')
  const ctx: Ctx = { doc, fonts: fontLoader(doc) }
  if (opts.cover && poem.cover) await drawCover(ctx, poem.cover, poem.title ?? '')
  await drawPoem(ctx, poem, opts)
  const pages = doc.getPageCount()
  if (pages - (opts.cover && poem.cover ? 1 : 0) > 1) await drawPageNumbers(ctx, new Set(opts.cover && poem.cover ? [0] : []))
  return doc.save()
}

export type CollectionPdfOptions = { size?: PageSize; cover: boolean; dedication: string; opening: string; closing: string; toc: boolean; typography: boolean; background: boolean }

export async function collectionPdf(c: PoemCollection, poems: Poem[], opts: CollectionPdfOptions): Promise<Uint8Array> {
  setPageSize(opts.size)
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  doc.setTitle(c.name)
  doc.setCreator('VIDARI · Caderno de Poemas')
  doc.setLanguage('pt-BR')
  const ctx: Ctx = { doc, fonts: fontLoader(doc) }
  const skip = new Set<number>()
  // capa: a da coleção; sem capa, uma folha de rosto com o nome
  if (opts.cover) {
    await drawCover(ctx, c.cover ?? { kind: 'cor', bg: c.color && /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#3c4f45', title: null, subtitle: c.description?.split('\n')[0]?.slice(0, 120) || null, place: 'meio', align: 'center', ornament: 'filete', titleFont: 'cormorant' }, c.name)
    skip.add(0)
  }
  if (opts.dedication.trim()) {
    skip.add(doc.getPageCount())
    await drawProse(ctx, opts.dedication.trim(), { italic: true, center: true, middle: true })
  }
  if (opts.opening.trim()) await drawProse(ctx, opts.opening.trim(), {})
  const tocAt = doc.getPageCount()
  const starts: number[] = []
  for (const p of poems) {
    starts.push(doc.getPageCount())
    await drawPoem(ctx, p, opts)
  }
  if (opts.closing.trim()) await drawProse(ctx, opts.closing.trim(), {})
  // sumário: entra antes dos poemas; os números já contam as páginas dele
  if (opts.toc && poems.length) {
    const font = await ctx.fonts.get('cormorant')
    const size = 12
    const lh = size * 1.7
    const perPage = Math.floor((H - MTOP - MBOTTOM - 50) / lh)
    const tocPages = Math.ceil(poems.length / perPage)
    const pages: PDFPage[] = []
    for (let k = 0; k < tocPages; k++) pages.push(doc.insertPage(tocAt + k, [W, H]))
    const ink = hex('#1f1b2b')
    pages[0]!.drawText('Sumário', { x: MX, y: H - MTOP - 20, size: 20, font, color: ink })
    poems.forEach((p, i) => {
      const page = pages[Math.floor(i / perPage)]!
      const row = i % perPage
      const y = (Math.floor(i / perPage) === 0 ? H - MTOP - 60 : H - MTOP - 10) - row * lh
      const num = String(starts[i]! + tocPages + 1)
      const nw = font.widthOfTextAtSize(num, size)
      let name = safeText(font, poemName(p))
      const room = W - 2 * MX - nw - 24
      while (font.widthOfTextAtSize(name, size) > room && name.length > 2) name = `${name.slice(0, -2)}…`
      const tw = font.widthOfTextAtSize(name, size)
      page.drawText(name, { x: MX, y, size, font, color: ink })
      const dots = '.'.repeat(Math.max(0, Math.floor((W - 2 * MX - tw - nw - 12) / font.widthOfTextAtSize('.', size))))
      page.drawText(dots, { x: MX + tw + 6, y, size, font, color: hex('#b9b2c9') })
      page.drawText(num, { x: W - MX - nw, y, size, font, color: ink })
    })
  }
  await drawPageNumbers(ctx, skip)
  return doc.save()
}

/** Baixa o PDF com um nome de arquivo simples. */
export function downloadPdf(bytes: Uint8Array, name: string) {
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .toLowerCase()
      .slice(0, 60) || 'poema'
  }.pdf`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
