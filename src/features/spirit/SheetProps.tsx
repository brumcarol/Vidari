import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { CalendarDays, CircleDot, FlaskConical, Gem, Moon, Sparkles, SquareCheck, Star, Tag, Type } from 'lucide-react'
import type { NoteProp, SpiritField, SpiritNode } from '@/domain/entities'
import { candleLeaves } from '@/domain/altar'
import { DOUBT_STATUS, PRACTICE_STATUS, STUDY_STATE } from '@/domain/spirit'
import { WEEKDAY_SHORT } from '@/domain/tasks'
import { MOON_PHASE_NAMES } from '@/lib/moon'
import { PropList } from '../studies/PageProps'
import { colOptions, ValueField } from '../studies/TableBlock'
import type { SpiritActions, SpiritData } from './data'
import { FieldEditor, Materials } from './ui'

type When = { own?: 'propria' | 'fonte'; weekdays?: number[]; phases?: string[]; celebrationIds?: string[] }
const propsOf = (n: SpiritNode) => (Array.isArray(n.meta.props) ? (n.meta.props as NoteProp[]) : [])

/** Uma linha de propriedade: o nome à esquerda e o valor à direita. */
function Row({ Ico, name, top, children }: { Ico: typeof Type; name: string; /** valor alto: o nome fica em cima */ top?: boolean; children: ReactNode }) {
  return (
    <div className={`pg-prop${top ? ' is-top' : ''}`}>
      <span className="pg-prop-k">
        <Ico aria-hidden /> <span>{name}</span>
      </span>
      {children}
    </div>
  )
}

/** Várias escolhas de uma lista que já existe (dias, fases, Sabás, propriedades mágicas), nas mesmas cápsulas do Fichário. */
function Many({ Ico, name, all, value, onChange }: { Ico: typeof Type; name: string; all: { k: string; l: string }[]; value: string[]; onChange: (keys: string[]) => void }) {
  const labels = value.flatMap((k) => all.find((o) => o.k === k)?.l ?? [])
  return (
    <Row Ico={Ico} name={name}>
      <ValueField type="multi" value={labels.join('; ')} options={colOptions(null, all.map((o) => o.l))} label={name} onChange={(v) => onChange(v.split(';').flatMap((x) => all.find((o) => o.l.toLowerCase() === x.trim().toLowerCase())?.k ?? []))} />
    </Row>
  )
}

function Pick({ Ico, name, label = name, value, options, onChange }: { Ico: typeof Type; name: string; label?: string; value: string; options: Record<string, { label: string; color?: string }>; onChange: (v: string) => void }) {
  return (
    <Row Ico={Ico} name={name}>
      <select className="pg-status" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} style={{ '--t': options[value]?.color ?? '#8a8698' } as CSSProperties}>
        {Object.entries(options).map(([k, o]) => (
          <option key={k} value={k}>
            {o.label}
          </option>
        ))}
      </select>
    </Row>
  )
}

/** As propriedades no alto da folha, como nas páginas do Fichário (29/12): as da folha, os campos do modelo e as que ela criar. */
export function SheetProps({ n, data, actions }: { n: SpiritNode; data: SpiritData; actions: SpiritActions }) {
  const known = useMemo(() => {
    const seen = new Map<string, NoteProp>()
    for (const x of data.nodes) if (x.id !== n.id) for (const p of propsOf(x)) if (!seen.has(`${p.name.toLowerCase()}|${p.type}`)) seen.set(`${p.name.toLowerCase()}|${p.type}`, p)
    return [...seen.values()]
  }, [data.nodes, n.id])
  const meta = (p: Record<string, unknown>) => actions.patch(n, { meta: { ...n.meta, ...p } })
  const field = (id: string, p: Partial<SpiritField>) => actions.patch(n, { fields: n.fields.map((f) => (f.id === id ? { ...f, ...p } : f)) })
  const when = n.meta as When
  const isPractice = n.kind === 'pratica'
  // a Lua e o dia bons para a folha: é o que o Altar mostra em “Boas para hoje” (29/12)
  const timed = isPractice || candleLeaves([n]).length > 0
  const loose = n.kind === 'duvida' || n.kind === 'fonte'
  const magic = data.of('propriedade').map((x) => ({ k: x.id, l: x.title }))
  return (
    <PropList
      props={propsOf(n)}
      known={known}
      onChange={(props) => meta({ props })}
      before={
        <>
          {isPractice ? (
            <Pick Ico={CircleDot} name="Status" label="Status da prática" value={n.status ?? 'experimentar'} options={PRACTICE_STATUS} onChange={(status) => actions.patch(n, { status })} />
          ) : n.kind === 'duvida' ? (
            <Pick Ico={CircleDot} name="Status" label="Status da dúvida" value={n.status ?? 'pendente'} options={DOUBT_STATUS} onChange={(status) => actions.patch(n, { status })} />
          ) : (
            <Pick Ico={CircleDot} name="Status" label={`Status de ${n.title}`} value={n.study} options={STUDY_STATE} onChange={(v) => actions.patch(n, { study: v as SpiritNode['study'] })} />
          )}
          {timed && (
            <>
              <Many Ico={CalendarDays} name="Dias" all={WEEKDAY_SHORT.map((l, i) => ({ k: String(i), l }))} value={(when.weekdays ?? []).map(String)} onChange={(v) => meta({ weekdays: v.map(Number) })} />
              <Many Ico={Moon} name="Lua" all={MOON_PHASE_NAMES.map((l) => ({ k: l, l }))} value={when.phases ?? []} onChange={(phases) => meta({ phases })} />
            </>
          )}
          {isPractice && (
            <>
              <Pick Ico={Tag} name="Tipo de prática" value={n.typeId ?? ''} options={{ '': { label: 'Sem tipo' }, ...Object.fromEntries(data.of('tipo').map((t) => [t.id, { label: t.title, color: t.color ?? '#6b4c9a' }])) }} onChange={(v) => actions.patch(n, { typeId: v || null })} />
              <Many Ico={Star} name="Sabás e Esbás" all={data.of('celebracao').map((x) => ({ k: x.id, l: x.title }))} value={when.celebrationIds ?? []} onChange={(celebrationIds) => meta({ celebrationIds })} />
              <Pick Ico={Sparkles} name="De onde veio" value={when.own ?? ''} options={{ '': { label: 'Não informado' }, propria: { label: 'Criação própria', color: '#9b3f96' }, fonte: { label: 'Aprendida de uma fonte', color: '#4778d0' } }} onChange={(v) => meta({ own: v || undefined })} />
              <Row Ico={FlaskConical} name="Materiais" top>
                <div className="sh-mats">
                  <Materials value={n.materials} onChange={(materials) => actions.patch(n, { materials })} owner={{ type: 'espirito', id: n.id }} name={n.title} />
                </div>
              </Row>
            </>
          )}
          {!loose && n.kind !== 'capitulo' && magic.length > 0 && <Many Ico={Gem} name="Propriedades mágicas" all={magic} value={n.propertyIds} onChange={(propertyIds) => actions.patch(n, { propertyIds })} />}
          {/* nas cartas e nos tipos de tiragem, os textos ficam no corpo da folha */}
          {(n.kind === 'carta' || n.kind === 'metodo' ? [] : n.fields).map((f) => (
            <Row key={f.id} Ico={Type} name={f.label} top>
              <div className="sh-field">
                <FieldEditor f={f} onChange={(p) => field(f.id, p)} />
              </div>
            </Row>
          ))}
        </>
      }
      after={
        !loose && !isPractice ? (
          <label className="pg-prop">
            <span className="pg-prop-k">
              <SquareCheck aria-hidden /> Revisado
            </span>
            <input type="checkbox" className="ntb-check" checked={n.meta.reviewed === true} aria-label={`Revisado: ${n.title}`} onChange={(e) => meta({ reviewed: e.target.checked })} />
          </label>
        ) : null
      }
    />
  )
}
