import { PageLinks } from './PageLinks'
import { symbolFor } from '@/domain/topic-symbols'
import { IconPicker } from '../studies/StudyIcons'
import { useMemo, useState, type CSSProperties } from 'react'
import { ArrowDown, ArrowUp, CalendarPlus, Check, CheckCheck, FileUp, History, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useRemove } from '@/data/hooks'
import { MediaError, uploadFile, useFileUrl } from '@/data/media'
import { SPIRIT_FIELD_TYPES, SPIRIT_ORIGINS, type NoteBlock, type SpiritField, type SpiritNode, type SpiritRecord } from '@/domain/entities'
import { AREA_NAME, areaOfBook, bookLabel, DOUBT_STATUS, isWritten, KIND_LABEL, ORIGIN_LABEL, pathOf, PRACTICE_STATUS, RECORD_LABEL, SPIRIT_COLOR, STUDY_STATE } from '@/domain/spirit'
import { WEEKDAY_SHORT } from '@/domain/tasks'
import { cn } from '@/lib/cn'
import { dateFriendly, dateShort, todayISO, toISODateInTZ } from '@/lib/format'
import { newId } from '@/lib/id'
import { MOON_PHASE_NAMES } from '@/lib/moon'
import { CropButton } from '../common/CropButton'
import { Photo, PhotoField } from '../explore/PhotoField'
import { LinksPanel } from '../links/LinksPanel'
import { NoteEditor } from '../studies/NoteEditor'
import { useNodeBlocks, type SpiritActions, type SpiritData } from './data'
import { colorOf, Inside, OriginLinks, SheetHead } from './BookSheet'
import { DeckLeaf } from './DeckLeaf'
import { SheetProps } from './SheetProps'
import { RecordDialog, type RecordDraft } from './RecordDialog'
import { CapLinksFor } from './CapLinksFor'
import { AutoText, CatalogPick, FavHeart, FieldEditor, Glyph, Heading, Materials, NodePick, NodeRow, PHOTOS, recordText, Resources, StatePill } from './ui'

const EMPTY: never[] = []
export type ViewProps = { n: SpiritNode; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void; onGone: () => void; recordId?: string; onRecord: (id: string | null) => void; /** nos livros: a folha como no Notion (29/12) */ sheet?: boolean }

/** Uma página, ficha, prática, carta, celebração… sempre o mesmo registro, com as partes que cada uma pede. */
export function NodeView(props: ViewProps) {
  return (
    <CapLinksFor data={props.data} book={props.n.book} id={props.n.id} onOpen={props.onOpen}>
      {props.sheet ? <SheetView {...props} /> : <PlainView {...props} />}
    </CapLinksFor>
  )
}

function PlainView(props: ViewProps) {
  const { n, data, actions, onOpen, onGone, recordId, onRecord } = props
  const [editing, setEditing] = useState(false)
  const [versions, setVersions] = useState(false)
  const [draft, setDraft] = useState<RecordDraft | null>(null)
  const inside = (data.kids.get(n.id) ?? []).filter((x) => x.kind !== 'modelo')
  const isPractice = n.kind === 'pratica'
  const rec = recordId ? data.records.find((r) => r.id === recordId) : undefined
  const about = isPractice || n.kind === 'duvida' || n.kind === 'fonte'
  const newChild = async () => ({ id: actions.addInside(n, n.book, 'pagina', 'Nova página', { templateId: null }), title: 'Nova página' })
  const study = n.book.endsWith('-grimorio') || n.book === 'taro' || n.book === 'cigano' || n.kind === 'celebracao'

  return (
    <article className={cn('sp-node', `is-${n.kind}`)} aria-label={n.title}>
      <header className="sp-node-head">
        {n.image && (
          <figure className="sp-node-img">
            <Photo src={n.image} alt={n.title} />
            <CropButton icon src={n.image} folder={PHOTOS} onDone={(image) => actions.patch(n, { image })} />
          </figure>
        )}
        <div className="min-w-0 flex-1">
          <p className="sp-kicker">
            {[...(n.meta.arcano === 'maior' ? ['Arcano Maior'] : n.meta.arcano === 'menor' ? ['Arcano Menor', String(n.meta.naipe)] : [KIND_LABEL[n.kind]]), typeof n.meta.n === 'number' ? `nº ${n.meta.n}` : null].filter(Boolean).join(' · ')}
          </p>
          <h1 className="sp-title">
            <Glyph name={n.icon} />
            <AutoText key={n.id} single max={300} label="Título" value={n.title} onSave={(v) => v.trim() && actions.patch(n, { title: v.trim() })} />
          </h1>
          {n.subtitle && <p className="sp-sub">{n.subtitle}</p>}
          {n.summary && <p className="sp-summary">{n.summary}</p>}
          <div className="sp-node-tools">
            {isPractice && <StatePill label="Status da prática" value={n.status ?? 'experimentar'} options={PRACTICE_STATUS} onChange={(status) => actions.patch(n, { status })} />}
            {n.kind === 'duvida' && <StatePill label="Status da dúvida" value={n.status ?? 'pendente'} options={DOUBT_STATUS} onChange={(status) => actions.patch(n, { status })} />}
            {study && <StatePill label="Estudo" value={n.study} options={STUDY_STATE} onChange={(v) => actions.patch(n, { study: v as SpiritNode['study'] })} />}
            <span className="sp-node-acts">
              <FavHeart on={n.favorite} label={n.title} onChange={(favorite) => actions.patch(n, { favorite })} />
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar ${n.title}`} title="Editar" onClick={() => setEditing(true)}>
                <Pencil aria-hidden />
              </button>
              <button type="button" className="icon-btn icon-btn-sm" aria-label="Versões anteriores" title="Versões anteriores" onClick={() => setVersions(true)}>
                <History aria-hidden />
              </button>
              {n.kind !== 'livro' && (
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Excluir ${n.title}`} title="Excluir" onClick={() => (actions.removeTree(n), onGone())}>
                  <Trash2 aria-hidden />
                </button>
              )}
            </span>
          </div>
        </div>
      </header>

      {isPractice && <Practice n={n} data={data} actions={actions} onDraft={setDraft} onRecord={onRecord} />}
      {n.kind === 'metodo' && <Method n={n} data={data} actions={actions} onDraft={setDraft} onRecord={onRecord} />}
      {n.kind === 'fonte' && <Source n={n} actions={actions} />}
      {(n.kind === 'propriedade' || n.kind === 'tipo') && <Collected n={n} data={data} onOpen={onOpen} />}

      {(n.fields.length > 0 || n.kind === 'ficha' || isPractice || n.kind === 'carta') && <Fields key={`f-${n.id}`} n={n} data={data} actions={actions} />}

      {(isPractice || n.kind === 'ficha' || n.kind === 'pagina') && (
        <CatalogPick label="Propriedades mágicas" options={data.of('propriedade')} value={n.propertyIds} onChange={(propertyIds) => actions.patch(n, { propertyIds })} />
      )}
      {isPractice && <NodeLinks me={n} data={data} label="Ervas, cristais e outras fichas usadas" relation="usa" filter={(x) => x.kind === 'ficha' || x.kind === 'pagina'} onOpen={onOpen} />}
      {n.kind === 'ficha' && <NodeLinks me={n} data={data} label="Práticas que usam esta ficha" relation="usa" filter={(x) => x.kind === 'pratica'} onOpen={onOpen} />}
      {n.kind === 'carta' && <NodeLinks me={n} data={data} label="Relações com outras cartas" relation="carta" filter={(x) => x.kind === 'carta' && x.book === n.book} onOpen={onOpen} />}
      {about && !isPractice && <NodeLinks me={n} data={data} label={n.kind === 'duvida' ? 'Sobre o quê' : 'Usada em'} relation={n.kind} filter={(x) => x.book === n.book && x.kind !== 'duvida' && x.kind !== 'fonte' && x.kind !== 'modelo' && x.kind !== 'livro'} onOpen={onOpen} />}
      {n.kind === 'duvida' && <NodeLinks me={n} data={data} label="Fontes da resposta" relation="fonte" filter={(x) => x.book === n.book && x.kind === 'fonte'} onOpen={onOpen} />}

      <Body key={n.id} n={n} actions={actions} label={n.kind === 'duvida' ? 'Resposta' : n.kind === 'fonte' ? 'Observações' : n.fields.length ? 'Texto livre' : 'Texto'} newChild={newChild} data={data} onOpen={onOpen} />

      {inside.length > 0 && (
        <section aria-label="Dentro desta página">
          <Heading title="Dentro desta página" count={inside.length} />
          <ul className="sp-list">
            {inside.map((x) => (
              <NodeRow key={x.id} n={x} data={data} onOpen={onOpen} />
            ))}
          </ul>
        </section>
      )}

      {study && <Study key={`s-${n.id}`} n={n} data={data} actions={actions} />}
      {!study && n.kind !== 'duvida' && <Resources value={n.resources} onChange={(resources) => actions.patch(n, { resources })} />}

      <Appears n={n} data={data} onRecord={onRecord} />
      {n.kind !== 'duvida' && n.kind !== 'fonte' && <Asked n={n} data={data} onOpen={onOpen} />}
      <section aria-label="Relações">
        <Heading title="Relações" />
        <LinksPanel me={{ type: 'espirito', id: n.id }} name={n.title} />
      </section>
      <p className="sp-dates">
        Criada em {dateShort(toISODateInTZ(new Date(n.createdAt)))} · última mudança {dateFriendly(toISODateInTZ(new Date(n.updatedAt)))}
      </p>

      <NodeDialog key={`${n.id}-${editing}`} n={editing ? n : null} data={data} actions={actions} onClose={() => setEditing(false)} />
      <VersionsDialog n={versions ? n : null} actions={actions} onClose={() => setVersions(false)} />
      <RecordDialog rec={rec} draft={rec ? null : draft} data={data} actions={actions} onOpenNode={onOpen} onClose={() => (setDraft(null), onRecord(null))} />
    </article>
  )
}

/** A folha dos livros, como uma página do Fichário (29/12): capa, ícone, título, propriedades em cima e o texto livre. */
function SheetView({ n, data, actions, onOpen, onGone, recordId, onRecord }: ViewProps) {
  const [editing, setEditing] = useState(false)
  const [versions, setVersions] = useState(false)
  const [side, setSide] = useState<'campos' | 'ligacoes' | null>(null)
  const [draft, setDraft] = useState<RecordDraft | null>(null)
  const isPractice = n.kind === 'pratica'
  const loose = n.kind === 'duvida' || n.kind === 'fonte'
  // as cartas e os tipos de tiragem abrem como folha, sem perguntas ligadas (29/12)
  const inDeck = n.kind === 'carta' || n.kind === 'metodo'
  const rec = recordId ? data.records.find((r) => r.id === recordId) : undefined
  const done = isPractice ? data.records.filter((r) => r.nodeId === n.id).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')) : []
  // o que ela já tinha escrito na parte de estudo ou guardado em links continua na folha; vazio, não aparece
  const studied = n.studyBlocks.some((b) => 'text' in b && String(b.text ?? '').trim())
  return (
    <article className="sp-node sb-sheet" aria-label={n.title} style={{ '--c': colorOf(n) } as CSSProperties}>
      <SheetHead n={n} actions={actions} onEdit={() => setEditing(true)} onGone={onGone} onOpen={onOpen} onVersions={() => setVersions(true)} onLinks={() => setSide('ligacoes')} onFields={n.fields.length > 0 || n.kind === 'ficha' || isPractice ? () => setSide('campos') : undefined}>
        {n.summary && <p className="sp-summary">{n.summary}</p>}
        <OriginLinks n={n} data={data} />
        <SheetProps n={n} data={data} actions={actions} />
        {isPractice && <PracticeStart n={n} onDraft={setDraft} />}
      </SheetHead>
      <div className="sh-body">
        {inDeck && <DeckLeaf n={n} actions={actions} />}
        <Inside n={n} data={data} actions={actions} onOpen={onOpen}>
          <SheetText key={n.id} n={n} data={data} actions={actions} onOpen={onOpen} />
        </Inside>
        {n.kind === 'fonte' && <Source n={n} actions={actions} />}
        {done.length > 0 && (
          <section aria-label="Realizações">
            <Heading title="Realizações" count={done.filter((r) => r.done).length} />
            <RecordList recs={done} onOpen={(r) => onRecord(r.id)} />
          </section>
        )}
        {n.kind !== 'livro' && (n.book.endsWith('-sombras') || n.book.endsWith('-grimorio')) && <PageLinks me={{ type: 'espirito', id: n.id }} want="momento" />}
        {studied ? <Study key={`s-${n.id}`} n={n} data={data} actions={actions} /> : n.resources.length > 0 && <Resources value={n.resources} onChange={(resources) => actions.patch(n, { resources })} />}
        <Appears n={n} data={data} onRecord={onRecord} />
        {!loose && !inDeck && <Asked n={n} data={data} onOpen={onOpen} />}
      </div>
      <Dialog open={side === 'ligacoes'} onOpenChange={(o) => !o && setSide(null)} title="Ligações" eyebrow={n.title} accent={SPIRIT_COLOR} side>
        <div className="sp-node">
          {isPractice && <NodeLinks me={n} data={data} label="Ervas, cristais e outras fichas usadas" relation="usa" filter={(x) => x.kind === 'ficha' || x.kind === 'pagina'} onOpen={onOpen} />}
          {n.kind === 'ficha' && <NodeLinks me={n} data={data} label="Práticas que usam esta ficha" relation="usa" filter={(x) => x.kind === 'pratica'} onOpen={onOpen} />}
          {loose && <NodeLinks me={n} data={data} label={n.kind === 'duvida' ? 'Sobre o quê' : 'Usada em'} relation={n.kind} filter={(x) => x.book === n.book && !['duvida', 'fonte', 'modelo', 'livro'].includes(x.kind)} onOpen={onOpen} />}
          <LinksPanel me={{ type: 'espirito', id: n.id }} name={n.title} />
        </div>
      </Dialog>
      <Dialog open={side === 'campos'} onOpenChange={(o) => !o && setSide(null)} title="Campos da folha" eyebrow={n.title} accent={SPIRIT_COLOR} side>
        <Fields key={`f-${n.id}`} n={n} data={data} actions={actions} open />
      </Dialog>
      <NodeDialog key={`${n.id}-${editing}`} n={editing ? n : null} data={data} actions={actions} onClose={() => setEditing(false)} />
      <VersionsDialog n={versions ? n : null} actions={actions} onClose={() => setVersions(false)} />
      <RecordDialog rec={rec} draft={rec ? null : draft} data={data} actions={actions} onOpenNode={onOpen} onClose={() => (setDraft(null), onRecord(null))} />
    </article>
  )
}

/** O texto livre da folha, com os blocos do Fichário (caixas, colunas, listas, tabelas, fotos, GIFs e subpáginas). */
export function SheetText({ n, data, actions, onOpen }: { n: SpiritNode; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void }) {
  const newChild = async () => ({ id: actions.addInside(n, n.book, 'pagina', 'Nova folha', { templateId: null }), title: 'Nova folha' })
  return <Body n={n} actions={actions} label="Texto" hideLabel newChild={newChild} data={data} onOpen={onOpen} />
}

function Body({ n, actions, label, hideLabel, newChild, data, onOpen }: { n: SpiritNode; actions: SpiritActions; label: string; hideLabel?: boolean; newChild: () => Promise<{ id: string; title: string }>; data: SpiritData; onOpen: (n: SpiritNode) => void }) {
  const [blocks, setBlocks] = useNodeBlocks(n, actions)
  return (
    <section aria-label={label} className="sp-body">
      {!hideLabel && <span className="field-label">{label}</span>}
      <NoteEditor
        blocks={blocks}
        onChange={setBlocks}
        label={label}
        onCreatePage={newChild}
        pageTitle={(id) => data.byId.get(id)?.title ?? null}
        onOpenPage={(id) => {
          const x = data.byId.get(id)
          if (x) onOpen(x)
          else toast({ message: 'Esta página está na Lixeira.' })
        }}
      />
    </section>
  )
}

/* ---------- Ficha ---------- */

const TYPE_LABEL: Record<SpiritField['type'], string> = { longo: 'Texto', texto: 'Uma linha', lista: 'Lista', data: 'Data', link: 'Link', fotos: 'Fotos' }

/** Os campos (de uma ficha ou de um modelo): nome, tipo, de onde vem, ordem. */
export function FieldsSetup({ fields, onChange }: { fields: SpiritField[]; onChange: (f: SpiritField[]) => void }) {
  const [name, setName] = useState('')
  const set = (id: string, p: Partial<SpiritField>) => onChange(fields.map((f) => (f.id === id ? { ...f, ...p } : f)))
  const swap = (i: number, d: -1 | 1) => onChange(fields.map((f, k) => (k === i ? fields[i + d]! : k === i + d ? fields[i]! : f)))
  const add = () => {
    if (!name.trim()) return
    onChange([...fields, { id: newId().slice(0, 8), label: name.trim().slice(0, 120), type: 'longo', origin: null, value: '' }])
    setName('')
  }
  return (
    <ul className="sp-setup" aria-label="Campos">
      {fields.map((f, i) => (
        <li key={f.id}>
          <input className="input input-sm" aria-label="Nome do campo" value={f.label} maxLength={120} onChange={(e) => set(f.id, { label: e.target.value })} />
          <select className="select-sm" aria-label={`Tipo de ${f.label}`} value={f.type} onChange={(e) => set(f.id, { type: e.target.value as SpiritField['type'] })}>
            {SPIRIT_FIELD_TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </select>
          <select className="select-sm" aria-label={`De onde vem ${f.label}`} value={f.origin ?? ''} onChange={(e) => set(f.id, { origin: (e.target.value || null) as SpiritField['origin'] })}>
            <option value="">Sem marca</option>
            {SPIRIT_ORIGINS.map((o) => (
              <option key={o} value={o}>
                {ORIGIN_LABEL[o]}
              </option>
            ))}
          </select>
          <span className="flex">
            <button type="button" className="icon-btn icon-btn-sm" disabled={i === 0} aria-label={`Subir ${f.label}`} onClick={() => swap(i, -1)}>
              <ArrowUp aria-hidden />
            </button>
            <button type="button" className="icon-btn icon-btn-sm" disabled={i === fields.length - 1} aria-label={`Descer ${f.label}`} onClick={() => swap(i, 1)}>
              <ArrowDown aria-hidden />
            </button>
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar o campo ${f.label}`} onClick={() => (!f.value.trim() && !f.photos?.length) || window.confirm(`Tirar “${f.label}” e o que está escrito nele?`) ? onChange(fields.filter((x) => x.id !== f.id)) : undefined}>
              <Trash2 aria-hidden />
            </button>
          </span>
        </li>
      ))}
      <li className="is-new">
        <input className="input input-sm" aria-label="Novo campo" placeholder="+ nome do novo campo" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
        <Button size="sm" variant="secondary" type="button" onClick={add}>
          Pôr campo
        </Button>
      </li>
    </ul>
  )
}

function Fields({ n, data, actions, open }: { n: SpiritNode; data: SpiritData; actions: SpiritActions; /** já aberto para mudar os campos (a janela da folha) */ open?: boolean }) {
  const [setup, setSetup] = useState(!!open)
  const models = data.of('modelo', n.book)
  const set = (id: string, p: Partial<SpiritField>) => actions.patch(n, { fields: n.fields.map((f) => (f.id === id ? { ...f, ...p } : f)) })
  return (
    <section aria-label="Ficha">
      <Heading title={open ? 'Campos' : 'Ficha'}>
        {models.length > 0 && (
          <select className="select-sm" aria-label="Modelo da ficha" value={n.templateId ?? ''} onChange={(e) => { const m = data.byId.get(e.target.value); if (m) actions.useTemplate(n, m) }}>
            <option value="" disabled>
              Escolher o modelo
            </option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        )}
        {!open && (
          <Button size="sm" variant="ghost" aria-pressed={setup} onClick={() => setSetup(!setup)}>
            {setup ? <Check aria-hidden /> : <Pencil aria-hidden />} {setup ? 'Pronto' : 'Campos'}
          </Button>
        )}
      </Heading>
      {setup ? (
        <>
          <FieldsSetup fields={n.fields} onChange={(fields) => actions.patch(n, { fields })} />
          {models.length > 0 && (
            <Button size="sm" variant="secondary" onClick={() => (actions.add({ book: n.book, kind: 'modelo', title: `Modelo de ${n.title}`.slice(0, 300), fields: n.fields.map((f) => ({ ...f, value: '', photos: undefined })) }), toast({ message: 'Modelo criado. Ele fica em Configurações do livro.' }))}>
              Guardar como modelo novo
            </Button>
          )}
        </>
      ) : (
        <div className="sp-fields">
          {n.fields.map((f) => (
            <FieldEditor key={f.id} f={f} onChange={(p) => set(f.id, p)} />
          ))}
          {!n.fields.length && <p className="text-muted">Escolha um modelo ou crie os seus campos.</p>}
        </div>
      )}
    </section>
  )
}

/* ---------- Relações entre páginas ---------- */

/** Relações com outras páginas e fichas, guardadas nas Ligações: aparecem dos dois lados. */
export function NodeLinks({ me, data, label, relation, filter, onOpen }: { me: SpiritNode; data: SpiritData; label: string; relation: string; filter: (n: SpiritNode) => boolean; onOpen: (n: SpiritNode) => void }) {
  const links = useCollection('entity_links').data ?? EMPTY
  const insert = useInsert('entity_links')
  const remove = useRemove('entity_links')
  const mine = links.filter((l) => !l.deletedAt && l.fromType === 'espirito' && l.toType === 'espirito' && (l.fromId === me.id || l.toId === me.id))
  const other = (l: (typeof mine)[number]) => (l.fromId === me.id ? l.toId : l.fromId)
  const value = [...new Set(mine.map(other))].filter((id) => data.byId.has(id) && filter(data.byId.get(id)!))
  return (
    <NodePick
      label={label}
      data={data}
      value={value}
      filter={(n) => n.id !== me.id && filter(n)}
      onOpen={onOpen}
      onChange={(next) => {
        for (const id of next) if (!value.includes(id)) insert.mutate({ fromType: 'espirito', fromId: me.id, toType: 'espirito', toId: id, relation, note: null } as never)
        for (const l of mine) if (value.includes(other(l)) && !next.includes(other(l))) remove.mutate(l, 'Ligação desfeita')
      }}
    />
  )
}

/** As dúvidas e as fontes que ela já tinha anotado nesta página (o caderno delas saiu dos livros em 29/12; nada foi apagado). */
function Asked({ n, data, onOpen }: { n: SpiritNode; data: SpiritData; onOpen: (n: SpiritNode) => void }) {
  const links = useCollection('entity_links').data ?? EMPTY
  const near = links.filter((l) => !l.deletedAt && l.fromType === 'espirito' && l.toType === 'espirito' && (l.fromId === n.id || l.toId === n.id)).map((l) => data.byId.get(l.fromId === n.id ? l.toId : l.fromId))
  const list = [...new Set(near)].filter((x): x is SpiritNode => !!x && (x.kind === 'duvida' || x.kind === 'fonte'))
  if (!list.length) return null
  return (
    <section aria-label="Dúvidas e fontes">
      <Heading title="Dúvidas e fontes" count={list.length} />
      <ul className="sp-list">
        {list.map((x) => (
          <NodeRow key={x.id} n={x} data={data} onOpen={onOpen} sub={x.kind === 'duvida' ? `Dúvida · ${DOUBT_STATUS[x.status ?? 'pendente']?.label}` : ['Fonte', x.meta.author].filter(Boolean).join(' · ')} />
        ))}
      </ul>
    </section>
  )
}

/** Onde esta ficha aparece com data: realizações, sonhos, tiragens e celebrações. */
function Appears({ n, data, onRecord }: { n: SpiritNode; data: SpiritData; onRecord: (id: string | null) => void }) {
  const recs = data.records.filter((r) => r.nodeIds.includes(n.id) || r.cards.some((c) => c.cardId === n.id)).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  if (!recs.length) return null
  return (
    <section aria-label="Aparece em">
      <Heading title="Aparece em" count={recs.length} />
      <RecordList recs={recs} onOpen={(r) => onRecord(r.id)} />
    </section>
  )
}

export function RecordList({ recs, onOpen, photos }: { recs: SpiritRecord[]; onOpen: (r: SpiritRecord) => void; photos?: boolean }) {
  return (
    <ul className="sp-list">
      {recs.map((r) => (
        <li key={r.id} className={cn('sp-row', !r.done && 'is-plan')}>
          <button type="button" className="sp-row-open" onClick={() => onOpen(r)}>
            <span className="sp-row-media">{r.photos[0] ? <Photo src={r.photos[0]} alt="" /> : <Glyph name={r.kind === 'sonho' ? '☾' : r.kind === 'tiragem' ? '❖' : '✦'} />}</span>
            <span className="min-w-0">
              <b>{r.title || RECORD_LABEL[r.kind]}</b>
              <small>{[RECORD_LABEL[r.kind], r.area ? AREA_NAME[r.area] : null, r.date ? dateFriendly(r.date) : r.year, r.time, r.done ? null : 'não realizada ainda'].filter(Boolean).join(' · ')}</small>
              {recordText(r) && <span className="sp-row-text">{recordText(r)}</span>}
              {photos && r.photos.length > 1 && (
                <span className="sp-row-photos">
                  {r.photos.slice(0, 6).map((p) => (
                    <Photo key={p.slice(-40)} src={p} alt="" />
                  ))}
                </span>
              )}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/* ---------- Prática ---------- */

export type PracticeWhen = { weekdays?: number[]; phases?: string[]; celebrationIds?: string[]; own?: 'propria' | 'fonte' }

function PracticeStart({ n, onDraft }: { n: SpiritNode; onDraft: (d: RecordDraft) => void }) {
  const area = areaOfBook(n.book)
  const start = (done: boolean): RecordDraft => ({ kind: 'realizacao', nodeId: n.id, area, title: n.title, date: todayISO(), done, materials: n.materials.map((m) => ({ ...m, wishId: null })), data: {} })
  return (
    <div className="sp-do">
      <Button onClick={() => onDraft(start(true))}>
        <CheckCheck aria-hidden /> Registrar realização
      </Button>
      <Button variant="secondary" onClick={() => onDraft(start(false))}>
        <CalendarPlus aria-hidden /> Marcar no calendário
      </Button>
    </div>
  )
}

function Practice({ n, data, actions, onDraft, onRecord }: { n: SpiritNode; data: SpiritData; actions: SpiritActions; onDraft: (d: RecordDraft) => void; onRecord: (id: string | null) => void }) {
  const when = n.meta as PracticeWhen
  const setMeta = (p: PracticeWhen) => actions.patch(n, { meta: { ...n.meta, ...p } })
  const flip = <T,>(xs: T[] | undefined, x: T) => (xs?.includes(x) ? xs.filter((y) => y !== x) : [...(xs ?? []), x])
  const recs = data.records.filter((r) => r.nodeId === n.id).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  return (
    <>
      <PracticeStart n={n} onDraft={onDraft} />
      <div className="sp-two">
        <SelectField label="Tipo de prática" value={n.typeId ?? ''} onChange={(e) => actions.patch(n, { typeId: e.target.value || null })} options={[{ value: '', label: 'Sem tipo' }, ...data.of('tipo').map((t) => ({ value: t.id, label: t.title }))]} />
        <SelectField label="De onde veio" value={when.own ?? ''} onChange={(e) => setMeta({ own: (e.target.value || undefined) as PracticeWhen['own'] })} options={[{ value: '', label: 'Não informado' }, { value: 'propria', label: 'Criação própria' }, { value: 'fonte', label: 'Aprendida de uma fonte' }]} />
      </div>
      <fieldset className="sp-when">
        <legend className="field-label">Quando fazer</legend>
        <div className="sp-pills" role="group" aria-label="Dias da semana">
          {WEEKDAY_SHORT.map((w, i) => (
            <button key={w} type="button" className="chip" aria-pressed={!!when.weekdays?.includes(i)} onClick={() => setMeta({ weekdays: flip(when.weekdays, i) })}>
              {w}
            </button>
          ))}
        </div>
        <div className="sp-pills" role="group" aria-label="Fases da Lua">
          {MOON_PHASE_NAMES.map((p) => (
            <button key={p} type="button" className="chip" aria-pressed={!!when.phases?.includes(p)} onClick={() => setMeta({ phases: flip(when.phases, p) })}>
              {p}
            </button>
          ))}
        </div>
        <NodePick label="Sabás e Esbás" data={data} value={when.celebrationIds ?? []} onChange={(celebrationIds) => setMeta({ celebrationIds })} filter={(x) => x.kind === 'celebracao'} />
      </fieldset>
      <Materials value={n.materials} onChange={(materials) => actions.patch(n, { materials })} owner={{ type: 'espirito', id: n.id }} name={n.title} />
      <section aria-label="Histórico de realizações">
        <Heading title="Histórico de realizações" count={recs.filter((r) => r.done).length} />
        {recs.length ? <RecordList recs={recs} onOpen={(r) => onRecord(r.id)} /> : <p className="text-muted">Cada vez que você realizar esta prática, o registro fica aqui, sem mudar a ficha.</p>}
      </section>
    </>
  )
}

/* ---------- Método de tiragem ---------- */

function Method({ n, data, actions, onDraft, onRecord }: { n: SpiritNode; data: SpiritData; actions: SpiritActions; onDraft: (d: RecordDraft) => void; onRecord: (id: string | null) => void }) {
  const pos = Array.isArray(n.meta.positions) ? (n.meta.positions as string[]) : []
  const recs = data.records.filter((r) => r.nodeId === n.id).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  return (
    <>
      <div className="sp-do">
        <Button onClick={() => onDraft({ kind: 'tiragem', area: n.book, nodeId: n.id, title: '', cards: pos.map((position) => ({ id: newId().slice(0, 8), position, cardId: null, note: '' })) })}>
          <Plus aria-hidden /> Nova tiragem com este método
        </Button>
      </div>
      <div className="sp-two">
        <SelectField label="De onde veio" value={String(n.meta.own ?? '')} onChange={(e) => actions.patch(n, { meta: { ...n.meta, own: e.target.value } })} options={[{ value: '', label: 'Não informado' }, { value: 'propria', label: 'Método próprio' }, { value: 'fonte', label: 'Aprendido de uma fonte' }]} />
        <TextField label="Fonte" defaultValue={String(n.meta.source ?? '')} maxLength={400} onBlur={(e) => e.target.value !== (n.meta.source ?? '') && actions.patch(n, { meta: { ...n.meta, source: e.target.value } })} />
      </div>
      <FieldEditor f={{ id: 'pos', label: 'Posições das cartas', type: 'lista', value: pos.join('\n') }} onChange={(p) => actions.patch(n, { meta: { ...n.meta, positions: (p.value ?? '').split('\n').filter(Boolean) } })} />
      {recs.length > 0 && (
        <section aria-label="Tiragens com este método">
          <Heading title="Tiragens com este método" count={recs.length} />
          <RecordList recs={recs} onOpen={(r) => onRecord(r.id)} />
        </section>
      )}
    </>
  )
}

/* ---------- Fonte ---------- */

function Source({ n, actions }: { n: SpiritNode; actions: SpiritActions }) {
  const [busy, setBusy] = useState(false)
  const file = typeof n.meta.file === 'string' ? n.meta.file : null
  const url = useFileUrl(file)
  const meta = (p: Record<string, unknown>) => actions.patch(n, { meta: { ...n.meta, ...p } })
  return (
    <div className="sp-two">
      <SelectField label="O que é" value={String(n.meta.type ?? 'livro')} onChange={(e) => meta({ type: e.target.value })} options={['livro', 'artigo', 'pdf', 'video', 'site', 'pessoa', 'outra'].map((v) => ({ value: v, label: { livro: 'Livro', artigo: 'Artigo', pdf: 'PDF', video: 'Vídeo', site: 'Site', pessoa: 'Pessoa', outra: 'Outra' }[v]! }))} />
      <TextField label="Autoria" defaultValue={String(n.meta.author ?? '')} maxLength={300} onBlur={(e) => e.target.value !== (n.meta.author ?? '') && meta({ author: e.target.value })} />
      <TextField label="Link" type="url" defaultValue={String(n.meta.url ?? '')} maxLength={3000} placeholder="https://" onBlur={(e) => e.target.value !== (n.meta.url ?? '') && meta({ url: e.target.value })} hint={/^https?:\/\//.test(String(n.meta.url ?? '')) ? <a href={String(n.meta.url)} target="_blank" rel="noreferrer">Abrir o link</a> : undefined} />
      <div className="field">
        <span className="field-label">Arquivo</span>
        <span className="flex flex-wrap items-center gap-2">
          <label className="btn btn-secondary btn-sm">
            <FileUp aria-hidden /> {busy ? 'Enviando…' : file ? 'Trocar o arquivo' : 'Enviar PDF ou imagem'}
            <input
              type="file"
              className="sr-only"
              accept="application/pdf,image/*"
              disabled={busy}
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                setBusy(true)
                try {
                  meta({ file: (await uploadFile(f, PHOTOS)).ref, fileName: f.name.slice(0, 200) })
                } catch (x) {
                  toast({ message: x instanceof MediaError ? x.message : 'Não deu para enviar o arquivo.' })
                } finally {
                  setBusy(false)
                }
              }}
            />
          </label>
          {url && (
            <a href={url} target="_blank" rel="noreferrer" className="link-btn">
              {String(n.meta.fileName ?? 'Abrir')}
            </a>
          )}
        </span>
      </div>
    </div>
  )
}

/* ---------- Propriedade e tipo de prática ---------- */

/** Tudo o que se liga a uma propriedade mágica ou a um tipo de prática, juntado sozinho. */
function Collected({ n, data, onOpen }: { n: SpiritNode; data: SpiritData; onOpen: (n: SpiritNode) => void }) {
  const [area, setArea] = useState('')
  const all = data.nodes.filter((x) => (x.propertyIds.includes(n.id) || x.typeId === n.id) && x.kind !== 'capitulo' && x.kind !== 'modelo')
  const list = all.filter((x) => !area || areaOfBook(x.book) === area)
  const groups = new Map<string, SpiritNode[]>()
  for (const x of list) {
    const k = x.kind === 'pratica' ? (data.byId.get(x.typeId ?? '')?.title ?? 'Práticas') : (data.byId.get(x.templateId ?? '')?.title ?? KIND_LABEL[x.kind])
    groups.set(k, [...(groups.get(k) ?? []), x])
  }
  return (
    <section aria-label="Tudo o que se liga">
      <Heading title="Tudo o que se liga" count={list.length}>
        <select className="select-sm" aria-label="De qual tradição" value={area} onChange={(e) => setArea(e.target.value)}>
          <option value="">Bruxaria e Pombagira</option>
          <option value="bruxaria">Bruxaria</option>
          <option value="pombagira">Pombagira</option>
        </select>
      </Heading>
      {[...groups.entries()].map(([k, xs]) => (
        <div key={k}>
          <h3 className="sp-h3">
            {k} <small>{xs.length}</small>
          </h3>
          <ul className="sp-list">
            {xs.map((x) => (
              <NodeRow key={x.id} n={x} data={data} onOpen={onOpen} sub={[KIND_LABEL[x.kind], bookLabel(x.book), pathOf(x, data.byId).at(-1)?.title].filter(Boolean).join(' · ')} />
            ))}
          </ul>
        </div>
      ))}
      {!list.length && <p className="text-muted">Escolha “{n.title}” numa prática ou ficha dos livros e ela aparece aqui.</p>}
    </section>
  )
}

/* ---------- Celebração ---------- */

/* ---------- Estudo ---------- */

function Study({ n, data, actions }: { n: SpiritNode; data: SpiritData; actions: SpiritActions }) {
  const [blocks, setBlocks] = useNodeBlocks(n, actions, 'studyBlocks')
  const practices = usePracticesOf(data)(n.id)
  return (
    <section aria-label="Estudo" className="sp-study">
      <Heading title="Estudo">
        <small className={cn('sp-tag', isWritten(n) && 'is-on')}>{isWritten(n) ? 'registrado aqui' : 'ainda não registrado'}</small>
        <small className={cn('sp-tag', practices > 0 && 'is-on')}>{practices ? `${practices} ${practices === 1 ? 'prática' : 'práticas'}` : 'sem práticas'}</small>
      </Heading>
      <NoteEditor blocks={blocks as NoteBlock[]} onChange={setBlocks} label="Anotações do estudo" placeholder="Anotações do estudo. Digite “/” para listas, links e mais." />
      <Resources value={n.resources} onChange={(resources) => actions.patch(n, { resources })} />
      <p className="m-0 text-sm text-muted">Livros, filmes, séries e músicas vêm da Biblioteca: use “+ Ligar” em Relações.</p>
    </section>
  )
}

/** Quantas práticas do Livro das Sombras se ligam a uma página. */
export function usePracticesOf(data: SpiritData) {
  const links = useCollection('entity_links').data ?? EMPTY
  return useMemo(() => {
    const m = new Map<string, Set<string>>()
    const add = (a: string, b: string) => {
      if (data.byId.get(b)?.kind === 'pratica') m.set(a, (m.get(a) ?? new Set()).add(b))
    }
    for (const l of links) {
      if (l.deletedAt || l.fromType !== 'espirito' || l.toType !== 'espirito') continue
      add(l.fromId, l.toId)
      add(l.toId, l.fromId)
    }
    return (id: string) => m.get(id)?.size ?? 0
  }, [links, data.byId])
}

/* ---------- Janelas ---------- */

/** O lápis: nome, descrição, símbolo, imagem, onde fica e o modelo. */
export function NodeDialog({ n, data, actions, onClose }: { n: SpiritNode | null; data: SpiritData; actions: SpiritActions; onClose: () => void }) {
  return (
    <Dialog open={!!n} onOpenChange={(o) => !o && onClose()} title={n ? `Editar ${KIND_LABEL[n.kind].toLowerCase()}` : ''} accent={SPIRIT_COLOR} side>
      {n && <NodeForm n={n} data={data} actions={actions} onClose={onClose} />}
    </Dialog>
  )
}

function NodeForm({ n, data, actions, onClose }: { n: SpiritNode; data: SpiritData; actions: SpiritActions; onClose: () => void }) {
  const [title, setTitle] = useState(n.title)
  const [subtitle, setSubtitle] = useState(n.subtitle ?? '')
  const [summary, setSummary] = useState(n.summary ?? '')
  const [icon, setIcon] = useState(n.icon ?? '')
  const [image, setImage] = useState<string[]>(n.image ? [n.image] : [])
  const [parent, setParent] = useState(n.parentId ?? '')
  const [tpl, setTpl] = useState(n.templateId ?? '')
  const tree = n.kind === 'capitulo' || n.kind === 'pagina' || n.kind === 'ficha' || n.kind === 'pratica' || n.kind === 'carta'
  const inside = new Set<string>()
  const walk = (id: string) => (data.kids.get(id) ?? []).forEach((k) => (inside.add(k.id), walk(k.id)))
  if (tree) walk(n.id)
  const places = data.nodes.filter((x) => x.book === n.book && (x.kind === 'capitulo' || x.kind === 'pagina') && x.id !== n.id && !inside.has(x.id)).map((x) => ({ value: x.id, label: [...pathOf(x, data.byId).map((p) => p.title), x.title].join(' › ') }))
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!title.trim()) return
        actions.patch(n, { title: title.trim(), subtitle: subtitle.trim() || null, summary: summary.trim() || null, icon: icon.trim() || null, image: image[0] ?? null, ...(n.kind === 'capitulo' ? { templateId: tpl || null } : {}) })
        if (tree && parent !== (n.parentId ?? '')) actions.move(n.id, parent || null, n.book, null)
        onClose()
      }}
    >
      <TextField label="Nome" value={title} maxLength={300} required onChange={(e) => setTitle(e.target.value)} />
      <TextField label="Subtítulo (opcional)" value={subtitle} maxLength={400} onChange={(e) => setSubtitle(e.target.value)} />
      <TextArea label="Descrição (opcional)" value={summary} maxLength={8000} onChange={(e) => setSummary(e.target.value)} />
      <div className="flex items-center gap-3">
        <IconPicker value={icon} label="Escolher o símbolo" onPick={(v) => setIcon(v ?? '')}>
          <button type="button" className="sy-pick is-big" aria-label="Trocar o símbolo">
            <Glyph name={icon || symbolFor(n.title)} />
          </button>
        </IconPicker>
        <span className="text-sm text-muted">Símbolo: um emoji ou uma imagem sua</span>
      </div>
      <PhotoField label={n.kind === 'capitulo' ? 'Imagem da abertura' : 'Imagem'} value={image} onChange={(v) => setImage(v.slice(-1))} folder={PHOTOS} max={2} />
      {tree && <SelectField label="Onde fica" value={parent} onChange={(e) => setParent(e.target.value)} options={[{ value: '', label: 'Na raiz do livro' }, ...places]} />}
      {n.kind === 'capitulo' && <SelectField label="Modelo das fichas novas" value={tpl} onChange={(e) => setTpl(e.target.value)} options={[{ value: '', label: 'Sem modelo' }, ...data.of('modelo', n.book).map((m) => ({ value: m.id, label: m.title }))]} />}
      <div className="flex items-center justify-end gap-2">
        {tree && (
          <button type="button" className="icon-btn mr-auto" aria-label={`Apagar ${n.title}`} onClick={() => (actions.removeTree(n), onClose())}>
            <Trash2 aria-hidden />
          </button>
        )}
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}

/** As versões anteriores de uma página: ver e recuperar (a de agora também fica guardada). */
function VersionsDialog({ n, actions, onClose }: { n: SpiritNode | null; actions: SpiritActions; onClose: () => void }) {
  const all = useCollection('spirit_versions').data ?? EMPTY
  const list = n ? all.filter((v) => v.nodeId === n.id && !v.deletedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : []
  return (
    <Dialog open={!!n} onOpenChange={(o) => !o && onClose()} title="Versões anteriores" description={n?.title} accent={SPIRIT_COLOR} side>
      {n && (
        <ul className="sp-list">
          {list.map((v) => {
            const s = v.snapshot as Partial<SpiritNode>
            const text = [s.summary, s.plain, ...(s.fields ?? []).map((f) => (f.value ? `${f.label}: ${f.value}` : ''))].filter(Boolean).join(' · ')
            return (
              <li key={v.id} className="sp-version">
                <b>{new Date(v.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</b>
                <p>{s.title !== n.title ? `${s.title}. ` : ''}{text.slice(0, 400) || 'Sem texto.'}</p>
                <Button size="sm" variant="secondary" onClick={() => (actions.recover(n, v.snapshot), toast({ message: 'Versão recuperada. A de agora ficou guardada também.' }), onClose())}>
                  Recuperar esta versão
                </Button>
              </li>
            )
          })}
          {!list.length && <li className="text-muted">Quando você mudar esta página, a versão de antes fica guardada aqui.</li>}
        </ul>
      )}
    </Dialog>
  )
}
