// Gera os ícones PNG do PWA a partir do desenho do pentagrama (usa o Chromium do Playwright).
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const svg = (size, pad) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#f4eef3"/>
  <g transform="translate(${pad} ${pad}) scale(${(100 - pad * 2) / 100})">
    <circle cx="50" cy="50" r="40" fill="none" stroke="#9a7432" stroke-width="3.5"/>
    <path d="M50 13 L71.5 79 L15 38.5 L85 38.5 L28.5 79 Z" fill="none" stroke="#7a1f3d" stroke-width="3.5" stroke-linejoin="round"/>
    <circle cx="50" cy="50" r="46" fill="none" stroke="#9a7432" stroke-width="1" opacity=".5"/>
  </g>
</svg>`

const out = [
  ['icon-192.png', 192, 6],
  ['icon-512.png', 512, 6],
  ['icon-maskable-512.png', 512, 18],
  ['apple-touch-icon.png', 180, 10],
]
mkdirSync('public/icons', { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage()
for (const [name, size, pad] of out) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<html><body style="margin:0">${svg(size, pad)}</body></html>`)
  await page.screenshot({ path: `public/icons/${name}`, omitBackground: false })
}
await browser.close()
console.log('ícones gerados')
