import { Segmented } from '@/design-system/components'

/** Calendário ↔ Montar a rotina (no Calendário geral e no de Estudos). */
export function PlanSwitch({ view, onChange }: { view: 'cal' | 'montar'; onChange: (v: 'cal' | 'montar') => void }) {
  return (
    <div className="wk-switch">
      <Segmented
        label="Ver"
        value={view}
        onChange={onChange}
        options={[
          { value: 'cal', label: 'Calendário' },
          { value: 'montar', label: 'Montar a rotina' },
        ]}
      />
    </div>
  )
}
