import { useState } from 'react'
import { Button, Dialog, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useInsert, useUpdate } from '@/data/hooks'
import { useAppearanceDraft } from '@/design-system/theme/store'
import { useAppearanceDraftState, useSaveAppearance } from '@/design-system/theme/hooks'
import { contrastRatio } from '@/design-system/theme/engine'
import { AUTO_KEYS } from '@/design-system/theme/auto-scheme'
import { PALETTE_KEYS, pickPalette, PRESETS } from '@/design-system/tokens/presets'
import { DEFAULT_TOKENS, type TokenValues } from '@/design-system/tokens/definitions'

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
 * “Criar minha própria paleta”: escolher cada cor da paleta (nome, onde aparece, seletor e HEX), com uma prévia de verdade do VIDARI
 * ao lado, Antes / Depois / Lado a lado e o aviso de contraste. Cancelar fecha sem mudar nada.
 */
export function ManualPaletteDialog({ target, onClose }: { target: ManualTarget | null; onClose: () => void }) {
  return (
    <Dialog wide open={!!target} onOpenChange={(o) => !o && onClose()} title={target?.mode === 'edit' ? `Editar a paleta ${target.name}` : 'Criar minha própria paleta'} eyebrow="Aparência › Minhas paletas">
      {target && <Editor key={target.mode === 'edit' ? target.id : 'nova'} target={target} onClose={onClose} />}
    </Dialog>
  )
}

function Editor({ target, onClose }: { target: ManualTarget; onClose: () => void }) {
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
    <div className="mp">
      <div className="mp-top">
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
      </div>
      <div className="mp-grid">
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
        <div className="mp-side">
          <div className="seg self-start" role="group" aria-label="Comparar">
            {(['antes', 'depois', 'lado'] as const).map((c) => (
              <button key={c} type="button" className="seg-btn" aria-pressed={compare === c} onClick={() => setCompare(c)}>
                {c === 'antes' ? 'Antes' : c === 'depois' ? 'Depois' : 'Lado a lado'}
              </button>
            ))}
          </div>
          <div className={`mp-previews${compare === 'lado' ? ' is-side' : ''}`}>
            {compare !== 'depois' && <MiniApp t={before} label="Antes (a aparência de agora)" />}
            {compare !== 'antes' && <MiniApp t={colors} label={compare === 'lado' ? 'Depois' : 'Como fica'} />}
          </div>
          <p className={`mp-contrast${warnings.length ? ' is-bad' : ''}`} role="status">
            {warnings.length ? (
              <>
                Contraste: <b>atenção</b>
                {warnings.map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </>
            ) : (
              <>
                Contraste do texto: <b>✓ bom de ler</b>
              </>
            )}
          </p>
        </div>
      </div>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="ghost" className="mr-auto" disabled={PALETTE_KEYS.every((k) => colors[k] === original[k])} onClick={() => (setColors(original), setTyped({}))}>
          Restaurar a original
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
  )
}

/** Uma prévia pequena do VIDARI com as cores dadas (menu, cartão, botão, etiqueta, texto e link). */
function MiniApp({ t, label }: { t: TokenValues; label: string }) {
  const c = full(t)
  return (
    <figure className="mp-mini" aria-label={label} style={{ background: c['color.bg'], color: c['color.ink'] }}>
      <figcaption>{label}</figcaption>
      <div className="mp-mini-app">
        <nav style={{ background: c['menu.bg'], color: c['menu.ink'] }} aria-hidden>
          <b style={{ color: c['color.ornament'] }}>VIDARI</b>
          <span style={{ background: c['menu.active'], color: c['color.ink'] }}>Rotina</span>
          <span>Calendário</span>
          <span>Livros</span>
          <span>Finanças</span>
        </nav>
        <div className="mp-mini-main">
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '1.05rem' }}>Bom dia</span>
          <div className="mp-mini-card" style={{ background: c['card.bg'], borderColor: c['card.border'] }}>
            <b>Hábitos de hoje</b>
            <small style={{ color: c['color.muted'] }}>3 de 5 feitos</small>
            <span className="mp-mini-bar" style={{ background: c['color.surface2'] }}>
              <i style={{ background: c['color.brand'] }} />
            </span>
            <span className="mp-mini-row" style={{ borderTopColor: c['color.line'] }}>
              <span className="mp-mini-btn" style={{ background: c['color.brand'], color: c['color.brandInk'] }}>
                + Novo
              </span>
              <span className="mp-mini-tag" style={{ background: c['color.surface2'], color: c['color.strong'] }}>
                Etiqueta
              </span>
              <span style={{ color: c['color.brand'], textDecoration: 'underline' }}>um link</span>
            </span>
          </div>
        </div>
      </div>
    </figure>
  )
}
