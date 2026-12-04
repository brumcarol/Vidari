/**
 * A cor da capa (para a lombada desenhada): a média da faixa da esquerda da capa,
 * que é a parte que costuma continuar na lombada. Sem acesso à imagem (outro site que não deixa), devolve null.
 */
export function coverColor(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    const done = (v: string | null) => {
      clearTimeout(timer)
      resolve(v)
    }
    const timer = setTimeout(() => done(null), 8000)
    img.onerror = () => done(null)
    img.onload = () => {
      try {
        const c = document.createElement('canvas')
        c.width = 24
        c.height = 36
        const ctx = c.getContext('2d', { willReadFrequently: true })
        if (!ctx) return done(null)
        ctx.drawImage(img, 0, 0, 24, 36)
        const px = ctx.getImageData(0, 2, 6, 32).data
        let r = 0
        let g = 0
        let b = 0
        let n = 0
        for (let i = 0; i < px.length; i += 4) {
          if (px[i + 3]! < 200) continue
          r += px[i]!
          g += px[i + 1]!
          b += px[i + 2]!
          n++
        }
        if (!n) return done(null)
        const hex = (x: number) => Math.round(x / n).toString(16).padStart(2, '0')
        done(`#${hex(r)}${hex(g)}${hex(b)}`)
      } catch {
        done(null)
      }
    }
    img.src = url
  })
}
