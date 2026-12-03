// Serve uma pasta aplicando os cabeçalhos e redirecionamentos do vercel.json (só para testes locais).
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'

const [dir = 'dist', port = '4180'] = process.argv.slice(2)
const cfg = JSON.parse(await readFile('vercel.json', 'utf8'))
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.json': 'application/json' }
const rx = (s) => new RegExp('^' + s.replace(/\(\.\*\)/g, '(.*)') + '$')

createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  // como na Vercel: arquivo existente é servido; senão aplica os redirecionamentos internos
  const exists = await stat(join(dir, normalize(path))).then((s) => s.isFile(), () => false)
  if (!exists) for (const r of cfg.rewrites) if (rx(r.source).test(path)) path = r.destination
  for (const h of cfg.headers) if (rx(h.source).test(path)) for (const { key, value } of h.headers) res.setHeader(key, value)
  const file = join(dir, normalize(path === '/' ? '/index.html' : path))
  try {
    if (!(await stat(file)).isFile()) throw 0
    res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream')
    res.end(await readFile(file))
  } catch { res.statusCode = 404; res.end('404') }
}).listen(Number(port))
