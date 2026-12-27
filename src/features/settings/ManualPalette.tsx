import { useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { Button, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useInsert, useUpdate } from '@/data/hooks'
import { useAppearanceDraft } from '@/design-system/theme/store'
import { useAppearanceDraftState, useSaveAppearance } from '@/design-system/theme/hooks'
import { contrastRatio } from '@/design-system/theme/engine'
import { AUTO_KEYS } from '@/design-system/theme/auto-scheme'
import { PALETTE_KEYS, pickPalette, PRESETS } from '@/design-system/tokens/presets'
import { DEFAULT_TOKENS, type TokenValues } from '@/design-system/tokens/definitions'
import { PagePreview } from './PagePreview'
import { PhotoPaletteDialog } from './PhotoPaletteDialog'

/** Cada elemento que a paleta guarda: o nome, onde a cor aparece e se fica em “mais elementos”. */
export const PALETTE_ELEMENTS: { key: (typeof PALETTE_KEYS)[number]; label: string; where: string; more?: boolean }[] = [
  { key: 'color.bg', label: 'Fundo', where: 'atrás de tudo' },
  { key: 'card.bg', label: 'Cartões', where: 'blocos e janelas' },
  { key: 'color.brand', label: 'Destaque', where: 'botões, abas, links, o que está ativo' },
  { key: 'color.ink', label: 'Texto', where: 'títulos e textos' },
  { key: 'color.muted', label: 'Texto secundário', where: 'explicações e datas' },
  { key: 'menu.bg', label: 'Menu', where: 'a barra da esquerda (na cor livre do menu)' },
  { key: 'color.line', label: 'Linhas', where: 'bordas e divisões' },
  { key: 'color.surface2', label: 'Fundo secundário', where: 'campos e faixas clarinhas', more: true },
  { key: 'color.brandInk', label: 'Texto sobre o destaque', where: 'as letras dentro dos botões', more: true },
  { key: 'color.strong', label: 'Cor forte', where: 'ações de destaque e detalhes', more: true },
  { key: 'color.ornament', label: 'Detalhes', where: 'ornamentos e títulos pequenos', more: true },
  { key: 'menu.ink', label: 'Texto do menu', where: 'os nomes das páginas no menu', more: true },
  { key: 'menu.active', label: 'Item ativo do menu', where: 'a página aberta no menu', more: true },
  { key: 'card.border', label: 'Borda dos cartões', where: 'o contorno dos blocos', more: true },
]

const HEX = /^#[0-9a-f]{6}$/i
const full = (t: TokenValues): TokenValues => Object.fromEntries(PALETTE_KEYS.map((k) => [k, t[k] ?? DEFAULT_TOKENS[k]!]))

/** Os avisos de leitura: pares de cor com pouco contraste. Vazio = tudo bom de ler. */
export function paletteContrast(t: TokenValues) {
  const c = full(t)
  const out: string[] = []
  if (contrastRatio(c['color.ink']!, c['color.bg']!) < 4.5) out.push('O texto está difícil de ler sobre o fundo.')
  if (contrastRatio(c['color.ink']!, c['card.bg']!) < 4.5) out.push('O texto está difícil de ler sobre os cartões.')
  if (contrastRatio(c['color.muted']!, c['card.bg']!) < 3) out.push('O texto secundário está muito apagado nos cartões.')
  if (contrastRatio(c['color.brandInk']!, c['color.brand']!) < 3) out.push('As letras dos botões estão difíceis de ler sobre o destaque.')
  if (contrastRatio(c['menu.ink']!, c['menu.bg']!) < 3) out.push('O texto do menu está difícil de ler.')
  return out
}

export type ManualTarget = { mode: 'new' } | { mode: 'edit'; id: string; name: string; tokens: TokenValues }

/**
 * “Criar minha paleta” (27/12, uma página de verdade): cada cor com o nome e onde aparece, e ao lado uma página do VIDARI que muda junto,
 * com Antes / Depois / Lado a lado e o aviso de leitura. Cancelar volta sem mudar nada.
 */
export function ManualPaletteEditor({ target, onClose }: { target: ManualTarget; onClose: () => void }) {
  const [photo, setPhoto] = useState(false)
  const { base, auto, draftPage, draftPages } = useAppearanceDraftState()
  const reset = useAppearanceDraft((s) => s.reset)
  const save = useSaveAppearance()
  const insert = useInsert('palettes')
  const update = useUpdate('palettes')
  const before = full(base)
  const [name, setName] = useState(target.mode === 'edit' ? target.name : '')
  // a “original”: as cores com que a janela abriu (a paleta sendo editada ou as cores de agora); Redefinir volta a ela
  const [original] = useState<TokenValues>(() => (target.mode === 'edit' ? full(target.tokens) : before))
  const [colors, setColors] = useState<TokenValues>(original)
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [compare, setCompare] = useState<'antes' | 'depois' | 'lado'>('depois')
  const [more, setMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const warnings = paletteContrast(colors)
  const set = (k: string, v: string) => setColors((c) => ({ ...c, [k]: v.toLowerCase() }))

  const startFrom = (v: string) => {
    if (v === 'atual') setColors(before)
    else if (v === 'zero') setColors(full(DEFAULT_TOKENS))
    else {
      const p = PRESETS.find((x) => x.id === v)
      if (p) setColors(full(p.tokens))
    }
    setTyped({})
  }

  const done = (use: boolean) => {
    const n = name.trim()
    if (!n) return setError('Dê um nome para a paleta.')
    const tokens = pickPalette(colors)
    if (target.mode === 'edit') update.mutate({ id: target.id, patch: { name: n, tokens } })
    else insert.mutate({ name: n, tokens })
    if (use) {
      // usar: vale para o app todo (ou para a página que está sendo editada); escolher cores fixas desliga o Automático
      save(auto && !draftPage ? { ...tokens, [AUTO_KEYS.on]: 'off' } : tokens, draftPage ? { mode: 'pages', pages: draftPages } : { mode: 'global' }, 'keep')
      reset()
    }
    toast({ message: use ? `Paleta “${n}” salva e em uso.` : `Paleta “${n}” salva em Minhas paletas.` })
    onClose()
  }

  return (
    <section className="ap-grid" aria-label={target.mode === 'edit' ? `Editar a paleta ${target.name}` : 'Criar minha paleta'}>
      <div className="mp vi-card">
        <TextField label="Nome da paleta" value={name} maxLength={80} onChange={(e) => (setName(e.target.value), setError(null))} placeholder="ex.: Rosa antigo" autoFocus />
        <label className="field mp-start">
          <span className="field-label">Começar de</span>
          <select className="input" value="" onChange={(e) => e.target.value && startFrom(e.target.value)} aria-label="Começar de">
            <option value="">Escolher…</option>
            <option value="atual">As cores de agora</option>
            <option value="zero">Do zero (cores padrão do VIDARI)</option>
            <optgroup label="Uma paleta pronta">
              {PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <ul className="mp-list" aria-label="Cores da paleta">
          {PALETTE_ELEMENTS.filter((el) => more || !el.more).map((el) => {
            const v = colors[el.key]!
            const t = typed[el.key] ?? v
            return (
              <li key={el.key} className="mp-row">
                <input type="color" className="mp-color" value={HEX.test(v) ? v : '#000000'} aria-label={`Cor de ${el.label}`} onChange={(e) => (set(el.key, e.target.value), setTyped((x) => ({ ...x, [el.key]: e.target.value })))} />
                <span className="mp-name">
                  <b>{el.label}</b>
                  <small>{el.where}</small>
                </span>
                <input
                  className={`input input-sm mp-hex${HEX.test(t) ? '' : ' is-bad'}`}
                  value={t}
                  maxLength={7}
                  aria-label={`Código HEX de ${el.label}`}
                  onChange={(e) => {
                    const raw = e.target.value.trim()
                    const val = raw.startsWith('#') ? raw : `#${raw}`
                    setTyped((x) => ({ ...x, [el.key]: val }))
                    if (HEX.test(val)) set(el.key, val)
                  }}
                  onBlur={() => setTyped((x) => ({ ...x, [el.key]: colors[el.key]! }))}
                />
                <button
                  type="button"
                  className="link-btn mp-reset"
                  disabled={v === original[el.key]}
                  aria-label={`Redefinir ${el.label}`}
                  title="Voltar esta cor para a original"
                  onClick={() => (set(el.key, original[el.key]!), setTyped((x) => ({ ...x, [el.key]: original[el.key]! })))}
                >
                  Redefinir
                </button>
              </li>
            )
          })}
          <li>
            <button type="button" className="link-btn" onClick={() => setMore((m) => !m)} aria-expanded={more}>
              {more ? '− menos elementos' : `+ mais elementos (${PALETTE_ELEMENTS.filter((e) => e.more).length})`}
            </button>
          </li>
        </ul>
          <p className={`mp-contrast${warnings.length ? ' is-bad' : ''}`} role="status">
            {warnings.length ? (
              <>
                Boa leitura: <b>atenção</b>
                {warnings.map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </>
            ) : (
              <>
                Boa leitura: <b>✓ bom de ler</b>
              </>
            )}
          </p>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="ghost" className="mr-auto" disabled={PALETTE_KEYS.every((k) => colors[k] === original[k])} onClick={() => (setColors(original), setTyped({}))}>
          Restaurar a original
        </Button>
        <Button variant="secondary" onClick={() => setPhoto(true)}>
          <ImagePlus aria-hidden /> A partir de uma foto
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="secondary" onClick={() => done(false)}>
          Salvar
        </Button>
        <Button onClick={() => done(true)}>Salvar e usar</Button>
      </div>
      </div>
        <div className="mp-side">
          <div className="seg self-start" role="group" aria-label="Comparar">
            {(['antes', 'depois', 'lado'] as const).map((c) => (
              <button key={c} type="button" className="seg-btn" aria-pressed={compare === c} onClick={() => setCompare(c)}>
                {c === 'antes' ? 'Antes' : c === 'depois' ? 'Depois' : 'Lado a lado'}
              </button>
            ))}
          </div>
          <div className={`mp-previews${compare === 'lado' ? ' is-side' : ''}`}>
            {compare !== 'depois' && <PagePreview t={before} label="Antes" small={compare === 'lado'} />}
            {compare !== 'antes' && <PagePreview t={colors} label={compare === 'lado' ? 'Depois' : 'Como fica'} small={compare === 'lado'} />}
          </div>
        </div>
      <PhotoPaletteDialog open={photo} onOpenChange={setPhoto} onUse={(t) => (setColors(full(t)), setTyped({}))} />
    </section>
  )
}
