import { FlowAnother, useCreateFlow } from '../common/createFlow'
import { useState } from 'react'
import { Play, RotateCcw, X } from 'lucide-react'
import { Button, Dialog, TextArea, TextField, PillGroup } from '@/design-system/components'
import { newId } from '@/lib/id'
import type { Level, SoundKey } from './ambient'
import { READY_MIXES, type Mix } from './mixes'
import { useSoundInfos } from './MusicPanel'
import { useMusic } from './store'
import { useFrequencies, useMixPrefs } from './useMusicData'
import { fmtHz } from './frequencies'

const MIX_GLYPHS = ['☾', '○', '✶', '✧', '⛤', '✿', '❦', '☂', '≈', '⌂', '✎', '♨', '◡', '⋀', '♪', '♡', '☕', '⚘']
const LEVEL_NAMES = ['Baixa', 'Média', 'Alta']

/** Editar um ambiente (pronto ou dela) ou criar um do zero: nome, símbolo, cada som com volume e intensidade, e as frequências. */
export function MixDialog({ mix, open, onOpenChange }: { mix: (Mix & { own?: boolean; changed?: boolean }) | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={mix ? `Editar ${mix.name}` : 'Ambiente novo'} eyebrow="Ambientes">
      {open && <MixForm key={mix?.id ?? 'novo'} mix={mix} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function MixForm({ mix, onDone }: { mix: (Mix & { own?: boolean; changed?: boolean }) | null; onDone: () => void }) {
  const flow = useCreateFlow()
  const infos = useSoundInfos()
  const freqs = useFrequencies()
  const { value, save } = useMixPrefs()
  const playMix = useMusic((s) => s.playMix)
  const isReady = !!mix && !mix.own
  const [name, setName] = useState(mix?.name ?? '')
  const [glyph, setGlyph] = useState(mix?.glyph ?? '☾')
  const [note, setNote] = useState(mix?.note ?? '')
  const [sounds, setSounds] = useState<[SoundKey, Level, number][]>(() => Object.entries(mix?.sounds ?? {}).map(([k, [l, v]]) => [k, l, v]))
  const [tones, setTones] = useState<string[]>(mix?.tones ?? [])
  const [error, setError] = useState<string | null>(null)
  const label = (k: SoundKey) => infos.find((i) => i.key === k)?.label ?? k
  const draft = (): Mix => ({ id: mix?.id ?? newId(), name: name.trim().slice(0, 60), glyph, note: note.trim() || undefined, sounds: Object.fromEntries(sounds.map(([k, l, v]) => [k, [l, v]])), tones })
  const setRow = (i: number, patch: Partial<{ level: Level; vol: number }>) => setSounds((xs) => xs.map((x, j) => (j === i ? [x[0], patch.level ?? x[1], patch.vol ?? x[2]] : x)))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Dê um nome ao ambiente.')
    if (sounds.length === 0 && tones.length === 0) return setError('Ponha pelo menos um som ou uma frequência.')
    const m = draft()
    if (isReady) save({ edited: { ...(value.edited ?? {}), [m.id]: m } })
    else if (mix) save({ mixes: value.mixes.map((x) => (x.id === m.id ? m : x)) })
    else save({ mixes: [...value.mixes, m] })
    if (!mix) return flow.after(m.id, onDone, 'Ambiente criado')
    onDone()
  }
  const restore = () => {
    const rest = { ...(value.edited ?? {}) }
    delete rest[mix!.id]
    save({ edited: rest })
    onDone()
  }

  const free = infos.filter((i) => !sounds.some(([k]) => k === i.key))
  const freeTones = freqs.filter((f) => !tones.includes(f.id))
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome do ambiente" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus={!mix} placeholder="ex.: Chuva na cabana" />
      <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
        <legend className="field-label mb-1">Símbolo</legend>
        <PillGroup active={glyph} className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Símbolo do ambiente">
          {MIX_GLYPHS.map((g) => (
            <button key={g} type="button" role="radio" aria-checked={glyph === g} className="chip" onClick={() => setGlyph(g)}>
              {g}
            </button>
          ))}
        </PillGroup>
      </fieldset>
      <section className="flex flex-col gap-1" aria-label="Sons do ambiente">
        <span className="field-label">Sons</span>
        {sounds.length === 0 && <p className="m-0 text-sm text-muted">Nenhum som ainda.</p>}
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {sounds.map(([k, l, v], i) => {
            const info = infos.find((x) => x.key === k)
            return (
              <li key={k} className="mix-row">
                <span className="truncate text-sm font-semibold">{label(k)}</span>
                <input type="range" min={0} max={1} step={0.05} value={v} aria-label={`Volume de ${label(k)}`} onChange={(e) => setRow(i, { vol: Number(e.target.value) })} />
                <select className="input input-sm" aria-label={`Intensidade de ${label(k)}`} value={l} onChange={(e) => setRow(i, { level: Number(e.target.value) as Level })}>
                  {(info?.levels ?? LEVEL_NAMES).map((n, j) => (
                    <option key={j} value={j}>
                      {n}
                    </option>
                  ))}
                </select>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${label(k)}`} onClick={() => setSounds((xs) => xs.filter((_, j) => j !== i))}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            )
          })}
        </ul>
        {free.length > 0 && (
          <select className="input input-sm self-start" aria-label="Pôr um som" value="" onChange={(e) => e.target.value && setSounds((xs) => [...xs, [e.target.value, 1, 0.7]])}>
            <option value="">+ Pôr um som…</option>
            {free.map((i) => (
              <option key={i.key} value={i.key}>
                {i.label}
              </option>
            ))}
          </select>
        )}
      </section>
      <section className="flex flex-col gap-1" aria-label="Frequências do ambiente">
        <span className="field-label">Frequências</span>
        <div className="flex flex-wrap gap-1.5">
          {tones.map((t) => {
            const f = freqs.find((x) => x.id === t)
            return (
              <button key={t} type="button" className="chip chip-sm" aria-label={`Tirar ${f?.name ?? t}`} onClick={() => setTones((xs) => xs.filter((x) => x !== t))}>
                {f?.name ?? t} <X className="h-3 w-3" />
              </button>
            )
          })}
          {freeTones.length > 0 && (
            <select className="input input-sm" aria-label="Pôr uma frequência" value="" onChange={(e) => e.target.value && setTones((xs) => [...xs, e.target.value])}>
              <option value="">+ Frequência…</option>
              {freeTones.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} · {fmtHz(f.hz)}
                </option>
              ))}
            </select>
          )}
        </div>
      </section>
      <TextArea label="Nota (opcional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} rows={2} />
      {error && (
        <p role="alert" className="m-0 text-sm font-semibold text-[var(--v-danger,#b3261e)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="ghost" className="mr-auto" onClick={() => playMix(draft())} disabled={sounds.length === 0 && tones.length === 0}>
          <Play /> Ouvir
        </Button>
        {isReady && mix?.changed && READY_MIXES.some((m) => m.id === mix.id) && (
          <Button variant="secondary" onClick={restore}>
            <RotateCcw /> Voltar ao original
          </Button>
        )}
        {!mix && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit">{mix ? 'Salvar' : 'Criar ambiente'}</Button>
      </div>
    </form>
  )
}
