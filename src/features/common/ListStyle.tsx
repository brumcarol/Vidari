import { PillGroup } from '@/design-system/components'
import type { ReactNode } from 'react'
import type { NotionSettings } from './NotionTable'

/** “Linhas: Coloridas | Notion”: o jeito da Lista (o mesmo em todas as páginas). */
export type ListStyle = 'cor' | 'notion'

export function ListStyleSwitch({ value, onChange }: { value: ListStyle; onChange: (v: ListStyle) => void }) {
  return (
    <PillGroup active={value} className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Jeito da lista">
      <span className="text-xs font-semibold text-muted">Linhas</span>
      <button type="button" className="chip" aria-pressed={value !== 'notion'} onClick={() => onChange('cor')}>
        Coloridas
      </button>
      <button type="button" className="chip" aria-pressed={value === 'notion'} onClick={() => onChange('notion')}>
        Notion
      </button>
    </PillGroup>
  )
}

export const listStyleOf = (options: Record<string, unknown> | undefined): ListStyle => (options?.listStyle === 'notion' ? 'notion' : 'cor')

type Opts = Record<string, unknown>
/** A visão Lista com a troca “Coloridas | Notion”: guarda a escolha (e o jeito da lista Notion) nas opções da visão. */
export function StyledList({ options, setOptions, colored, notion }: { options: Opts; setOptions: (p: Opts) => void; colored: ReactNode; notion: (stored: NotionSettings | undefined, onStore: (s: NotionSettings) => void) => ReactNode }) {
  const style = listStyleOf(options)
  return (
    <>
      <ListStyleSwitch value={style} onChange={(v) => setOptions({ listStyle: v })} />
      {style === 'notion' ? notion(options.ntl as NotionSettings | undefined, (ntl) => setOptions({ ntl })) : colored}
    </>
  )
}
