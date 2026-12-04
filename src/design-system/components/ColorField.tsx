import { BASE_COLORS } from './colors'

/**
 * Escolha de cor padrão do app: as cores prontas em bolinhas e, no fim, a roda colorida
 * para escolher qualquer outra cor. Com `allowNone`, a primeira bolinha é "sem cor".
 */
export function ColorField({ label, value, onChange, colors = BASE_COLORS, allowNone = false, noneLabel = 'Sem cor' }: { label: string; value: string | null | undefined; onChange: (hex: string | null) => void; colors?: { hex: string; name: string }[]; allowNone?: boolean; noneLabel?: string }) {
  const v = value?.toLowerCase() ?? null
  const isCustom = !!v && !colors.some((c) => c.hex.toLowerCase() === v)
  return (
    <div className="color-field" role="radiogroup" aria-label={label}>
      {allowNone && <button type="button" role="radio" aria-checked={!v} className="swatch-choice is-default" title={noneLabel} aria-label={noneLabel} onClick={() => onChange(null)} />}
      {colors.map((c) => (
        <button key={c.hex} type="button" role="radio" aria-checked={v === c.hex.toLowerCase()} className="swatch-choice" style={{ background: c.hex }} title={c.name} aria-label={`Cor ${c.name}`} onClick={() => onChange(c.hex)} />
      ))}
      <label className={`swatch-custom${isCustom ? ' is-on' : ''}`} title="Qualquer cor" style={isCustom ? { background: v! } : undefined}>
        <span aria-hidden="true">+</span>
        <input type="color" value={v ?? '#b04a82'} onChange={(e) => onChange(e.target.value)} aria-label={`${label}: qualquer cor`} />
      </label>
    </div>
  )
}
