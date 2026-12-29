import { useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Calendar, CircleDot, Hash, Link as LinkIcon, List, Paperclip, Plus, SquareCheck, Tag, Trash2, Type } from 'lucide-react'
import { NOTE_COL_TYPES, type NoteColType, type NoteProp, type StudyTopic } from '@/domain/entities'
import { newBlockId, STATUS_COLORS, STATUS_LABELS, STATUS_ORDER } from '@/domain/studies'
import type { StudyActions } from './data'
import { capsOf, COL_TYPE_LABELS, colOptions, Floating, isCap, STATUS_OPTS, ValueField } from './TableBlock'

const TYPE_ICONS: Record<NoteColType, typeof Type> = { texto: Type, numero: Hash, etiqueta: Tag, multi: List, status: CircleDot, data: Calendar, arquivo: Paperclip, caixa: SquareCheck, link: LinkIcon }

/** As propriedades da página: o status e o “revisado” do tópico (os mesmos de Estudos) e as que ela criar. */
export function PageProps({ t, props, known, actions, onChange }: { t: StudyTopic; props: NoteProp[]; /** as já usadas em outras páginas, para repetir com as mesmas cápsulas */ known: NoteProp[]; actions: StudyActions; onChange: (next: NoteProp[]) => void }) {
  return (
    <PropList
      props={props}
      known={known}
      onChange={onChange}
      before={
        <div className="pg-prop">
          <span className="pg-prop-k">
            <CircleDot aria-hidden /> Status
          </span>
          <select className="pg-status" aria-label={`Status de ${t.title}`} value={t.status} onChange={(e) => actions.setStatus(t, e.target.value as StudyTopic['status'])} style={{ '--t': STATUS_COLORS[t.status] } as React.CSSProperties}>
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
      }
      after={
        <label className="pg-prop">
          <span className="pg-prop-k">
            <SquareCheck aria-hidden /> Revisado
          </span>
          <input type="checkbox" className="ntb-check" checked={t.reviewed} aria-label={`Revisado: ${t.title}`} onChange={() => actions.toggle(t, 'reviewed')} />
        </label>
      }
    />
  )
}

/** A lista de propriedades no alto de uma página: as fixas dela (antes e depois) e as criadas, com “+ Nova propriedade”. Também nas folhas dos livros (29/12). */
export function PropList({ props, known, onChange, before, after }: { props: NoteProp[]; known: NoteProp[]; onChange: (next: NoteProp[]) => void; before?: ReactNode; after?: ReactNode }) {
  const [adding, setAdding] = useState(false)
  const addRef = useRef<HTMLButtonElement>(null)
  const patch = (id: string, p: Partial<NoteProp>) => onChange(props.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const add = (p: Pick<NoteProp, 'name' | 'type' | 'opts'>) => {
    onChange([...props, { id: newBlockId(), value: '', ...p }])
    setAdding(false)
  }
  const fresh = known.filter((k) => !props.some((p) => p.name.toLowerCase() === k.name.toLowerCase() && p.type === k.type))
  return (
    <div className="pg-props" role="group" aria-label="Propriedades da página">
      {before}
      {props.map((p, i) => (
        <Prop key={p.id} p={p} first={i === 0} last={i === props.length - 1} onPatch={(x) => patch(p.id, x)} onMove={(d) => onChange(props.map((x, k) => (k === i ? props[i + d]! : k === i + d ? p : x)))} onDelete={() => onChange(props.filter((x) => x.id !== p.id))} />
      ))}
      {after}
      <button ref={addRef} type="button" className="pg-prop-new" aria-expanded={adding} disabled={props.length >= 40} onClick={() => setAdding(!adding)}>
        <Plus aria-hidden /> Nova propriedade
      </button>
      {adding && (
        <Floating anchor={addRef} onClose={() => setAdding(false)} label="Nova propriedade" wide>
          <div className="pg-types">
            <p className="note-menu-k">Tipo</p>
            {NOTE_COL_TYPES.map((k) => (
              <Opt key={k} Ico={TYPE_ICONS[k]} onClick={() => add({ name: COL_TYPE_LABELS[k], type: k, opts: undefined })}>
                {COL_TYPE_LABELS[k]}
              </Opt>
            ))}
            {fresh.length > 0 && <p className="note-menu-k">Das outras páginas</p>}
            {fresh.slice(0, 8).map((k) => (
              <Opt key={`${k.name}-${k.type}`} Ico={TYPE_ICONS[k.type]} onClick={() => add({ name: k.name, type: k.type, opts: k.opts })}>
                {k.name}
              </Opt>
            ))}
          </div>
        </Floating>
      )}
    </div>
  )
}

function Opt({ Ico, onClick, children, disabled }: { Ico: typeof Type; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" className="note-menu-opt is-icon" disabled={disabled} onClick={onClick}>
      <b>
        <Ico aria-hidden /> {children}
      </b>
    </button>
  )
}

function Prop({ p, first, last, onPatch, onMove, onDelete }: { p: NoteProp; first: boolean; last: boolean; onPatch: (x: Partial<NoteProp>) => void; onMove: (d: -1 | 1) => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  const Ico = TYPE_ICONS[p.type]
  const options = isCap(p.type) ? colOptions(p.opts ?? (p.type === 'status' ? STATUS_OPTS : null), capsOf(p.type, p.value)) : []
  return (
    <div className="pg-prop">
      <button ref={ref} type="button" className="pg-prop-k" aria-expanded={open} aria-label={`Mudar a propriedade ${p.name}`} title="Mudar o nome, o tipo ou a ordem" onClick={() => setOpen(!open)}>
        <Ico aria-hidden /> <span>{p.name}</span>
      </button>
      <ValueField
        type={p.type}
        value={p.value}
        options={options}
        label={p.name}
        onChange={(value) => onPatch({ value })}
        onOptions={(opts, r) =>
          onPatch({
            opts,
            ...(r && {
              value: capsOf(p.type, p.value)
                .map((x) => (x.toLowerCase() === r.from.toLowerCase() ? r.to : x))
                .filter(Boolean)
                .join('; '),
            }),
          })
        }
      />
      {open && (
        <Floating anchor={ref} onClose={() => setOpen(false)} label={`Propriedade ${p.name}`} wide>
          <div className="pg-types">
            <input className="ntb-capq" autoFocus aria-label="Nome da propriedade" defaultValue={p.name} maxLength={80} onBlur={(e) => e.target.value.trim() && onPatch({ name: e.target.value.trim() })} onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget.blur(), setOpen(false))} />
            <p className="note-menu-k">Tipo</p>
            {NOTE_COL_TYPES.map((k) => (
              <button key={k} type="button" className={`note-menu-opt${k === p.type ? ' is-on' : ''}`} aria-pressed={k === p.type} onClick={() => onPatch({ type: k })}>
                <b>{COL_TYPE_LABELS[k]}</b>
              </button>
            ))}
            <Opt Ico={ArrowUp} disabled={first} onClick={() => onMove(-1)}>
              Subir
            </Opt>
            <Opt Ico={ArrowDown} disabled={last} onClick={() => onMove(1)}>
              Descer
            </Opt>
            <Opt Ico={Trash2} onClick={onDelete}>
              Excluir
            </Opt>
          </div>
        </Floating>
      )}
    </div>
  )
}
