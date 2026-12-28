import { useState } from 'react'
import { Plus } from 'lucide-react'
import { MOODS, USED, type MomentMore } from '@/domain/connection'

/** Como ela chegou, como saiu, o que usou e a intenção: tudo de escolher, nada é obrigatório (28/12). */
export function MomentFields({ value, onChange }: { value: MomentMore; onChange: (v: MomentMore) => void }) {
  const [own, setOwn] = useState('')
  const addOwn = () => {
    const x = own.trim()
    if (x && !value.usei.includes(x)) onChange({ ...value, usei: [...value.usei, x] })
    setOwn('')
  }
  return (
    <div className="moment">
      {(['antes', 'depois'] as const).map((k) => (
        <div key={k} role="group" aria-label={k === 'antes' ? 'Como eu cheguei' : 'Como eu saí'}>
          <b>{k === 'antes' ? 'Como eu cheguei' : 'Como eu saí'}</b>
          <span>
            {[...new Set([...MOODS, ...(value[k] ? [value[k]] : [])])].map((m) => (
              <button key={m} type="button" className="chip" aria-pressed={value[k] === m} onClick={() => onChange({ ...value, [k]: value[k] === m ? '' : m })}>
                {m}
              </button>
            ))}
          </span>
        </div>
      ))}
      <div role="group" aria-label="O que eu usei">
        <b>O que eu usei</b>
        <span>
          {[...new Set([...USED, ...value.usei])].map((m) => (
            <button key={m} type="button" className="chip" aria-pressed={value.usei.includes(m)} onClick={() => onChange({ ...value, usei: value.usei.includes(m) ? value.usei.filter((x) => x !== m) : [...value.usei, m] })}>
              {m}
            </button>
          ))}
          <input className="input input-sm" aria-label="Outra coisa que eu usei" placeholder="outra coisa" maxLength={60} value={own} onChange={(e) => setOwn(e.target.value)} onBlur={addOwn} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addOwn())} />
          {own.trim() && (
            <button type="button" className="icon-btn icon-btn-sm" aria-label="Pôr" onClick={addOwn}>
              <Plus aria-hidden />
            </button>
          )}
        </span>
      </div>
      <label>
        <b>A minha intenção</b>
        <input className="input" value={value.intencao} maxLength={400} onChange={(e) => onChange({ ...value, intencao: e.target.value })} />
      </label>
    </div>
  )
}
