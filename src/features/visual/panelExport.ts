/**
 * Exportar um painel como PNG (boa resolução, 2×) ou PDF, desenhado no próprio aparelho.
 * Este arquivo só é carregado quando ela pede para exportar.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PDFDocument } from 'pdf-lib'
import type { PanelElement, VisualLook, VisualPanel, VisualRef } from '@/domain/entities'
import { mediaUrl } from '@/data/media'
import { inkOn } from '@/domain/visual'
import { TextureFill } from './Art'
import { LookFigure } from './look'
import { fontCss } from './PanelView'
import { downloadBlob, downloadCanvas, slug } from './palettes'
import type { TextureKey } from './content/art'

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => ok(img)
    img.onerror = () => fail(new Error('img'))
    img.src = src
  })

const svgImage = async (markup: string) => {
  const blob = new Blob([markup.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  try {
    return await loadImg(url)
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

function roundRect(ctx: CanvasRenderingContext2D, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(rr, 0)
  ctx.arcTo(w, 0, w, h, rr)
  ctx.arcTo(w, h, 0, h, rr)
  ctx.arcTo(0, h, 0, 0, rr)
  ctx.arcTo(0, 0, w, 0, rr)
  ctx.closePath()
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const word of para.split(' ')) {
      const t = line ? `${line} ${word}` : word
      if (ctx.measureText(t).width > max && line) {
        out.push(line)
        line = word
      } else line = t
    }
    out.push(line)
  }
  return out
}

async function drawEl(ctx: CanvasRenderingContext2D, el: PanelElement, refs: Map<string, VisualRef>, looks: Map<string, VisualLook>) {
  ctx.save()
  ctx.translate(el.x + el.w / 2, el.y + el.h / 2)
  if (el.rot) ctx.rotate((el.rot * Math.PI) / 180)
  ctx.translate(-el.w / 2, -el.h / 2)
  ctx.globalAlpha = el.opacity ?? 1
  const r = el.radius ?? 0
  switch (el.type) {
    case 'image': {
      const ref = el.refId ? refs.get(el.refId) : undefined
      if (ref?.image) {
        try {
          const img = await loadImg(await mediaUrl(ref.image))
          roundRect(ctx, el.w, el.h, r)
          ctx.clip()
          const cover = Math.max(el.w / img.width, el.h / img.height)
          const z = el.zoom ?? 1
          const dw = img.width * cover
          const dh = img.height * cover
          const cx = el.cx ?? 0.5
          const cy = el.cy ?? 0.5
          // como object-fit: cover + object-position + scale a partir do mesmo ponto
          let x = (el.w - dw) * cx
          let y = (el.h - dh) * cy
          const ox = el.w * cx
          const oy = el.h * cy
          x = ox + (x - ox) * z
          y = oy + (y - oy) * z
          ctx.drawImage(img, x, y, dw * z, dh * z)
        } catch {
          ctx.fillStyle = '#e8e2d8'
          ctx.fillRect(0, 0, el.w, el.h)
        }
      }
      break
    }
    case 'text': {
      ctx.fillStyle = el.color ?? '#2a2238'
      const size = el.size ?? 40
      ctx.font = `${el.italic ? 'italic ' : ''}${el.bold ? 700 : 400} ${size}px ${fontCss(el.font)}`
      ctx.textBaseline = 'top'
      ctx.textAlign = el.align ?? 'left'
      const x = el.align === 'center' ? el.w / 2 : el.align === 'right' ? el.w : 0
      wrap(ctx, el.text ?? '', el.w).forEach((line, i) => ctx.fillText(line, x, i * size * 1.2))
      break
    }
    case 'color': {
      const c = el.color ?? '#cccccc'
      roundRect(ctx, el.w, el.h, r)
      ctx.fillStyle = c
      ctx.fill()
      if (el.label !== '') {
        ctx.fillStyle = inkOn(c)
        ctx.font = `600 ${Math.max(12, Math.min(28, el.w / 8))}px system-ui, sans-serif`
        ctx.textBaseline = 'bottom'
        ctx.fillText(el.label ?? c.toUpperCase(), 12, el.h - 10)
      }
      break
    }
    case 'shape': {
      ctx.fillStyle = el.color ?? '#b5838d'
      const s = el.shape ?? 'rect'
      if (s === 'circle') {
        ctx.beginPath()
        ctx.ellipse(el.w / 2, el.h / 2, el.w / 2, el.h / 2, 0, 0, Math.PI * 2)
        ctx.fill()
      } else if (s === 'pill') {
        roundRect(ctx, el.w, el.h, Math.min(el.w, el.h) / 2)
        ctx.fill()
      } else if (s === 'arch') {
        ctx.beginPath()
        ctx.moveTo(0, el.h)
        ctx.lineTo(0, el.w / 2)
        ctx.arc(el.w / 2, el.w / 2, el.w / 2, Math.PI, 0)
        ctx.lineTo(el.w, el.h)
        ctx.closePath()
        ctx.fill()
      } else if (s === 'line') {
        const t = Math.max(2, Math.min(el.h, 8))
        ctx.fillRect(0, el.h / 2 - t / 2, el.w, t)
      } else {
        roundRect(ctx, el.w, el.h, r)
        ctx.fill()
      }
      break
    }
    case 'texture': {
      const markup = renderToStaticMarkup(createElement('svg', { width: el.w, height: el.h, viewBox: `0 0 ${el.w} ${el.h}` }, createElement(TextureFill, { t: (el.texture ?? 'linho') as TextureKey, uid: el.id, w: el.w, h: el.h })))
      const img = await svgImage(markup)
      roundRect(ctx, el.w, el.h, r)
      ctx.clip()
      ctx.drawImage(img, 0, 0, el.w, el.h)
      break
    }
    case 'look': {
      const l = el.lookId ? looks.get(el.lookId) : undefined
      if (l) {
        const markup = renderToStaticMarkup(createElement(LookFigure, { parts: l.parts, label: l.name }))
        const img = await svgImage(markup.replace('<svg', `<svg width="${el.w}" height="${el.h}"`))
        ctx.drawImage(img, 0, 0, el.w, el.h)
      }
      break
    }
  }
  ctx.restore()
}

export async function renderPanel(panel: Pick<VisualPanel, 'width' | 'height' | 'background' | 'elements'>, refs: Map<string, VisualRef>, looks: Map<string, VisualLook>, scale = 2) {
  await document.fonts?.ready
  const cv = document.createElement('canvas')
  cv.width = Math.round(panel.width * scale)
  cv.height = Math.round(panel.height * scale)
  const ctx = cv.getContext('2d')!
  ctx.scale(scale, scale)
  ctx.fillStyle = panel.background ?? '#ffffff'
  ctx.fillRect(0, 0, panel.width, panel.height)
  for (const el of panel.elements) await drawEl(ctx, el, refs, looks)
  return cv
}

export async function exportPanelPng(panel: VisualPanel, refs: Map<string, VisualRef>, looks: Map<string, VisualLook>) {
  const cv = await renderPanel(panel, refs, looks, 2)
  await downloadCanvas(cv, `${slug(panel.name)}.png`)
}

export async function exportPanelPdf(panel: VisualPanel, refs: Map<string, VisualRef>, looks: Map<string, VisualLook>) {
  const cv = await renderPanel(panel, refs, looks, 2)
  const png = await new Promise<Blob>((ok, fail) => cv.toBlob((b) => (b ? ok(b) : fail(new Error('png'))), 'image/png'))
  const doc = await PDFDocument.create()
  doc.setTitle(panel.name)
  const img = await doc.embedPng(await png.arrayBuffer())
  const w = panel.width * 0.75
  const h = panel.height * 0.75
  const page = doc.addPage([w, h])
  page.drawImage(img, { x: 0, y: 0, width: w, height: h })
  const bytes = await doc.save()
  downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), `${slug(panel.name)}.pdf`)
}
