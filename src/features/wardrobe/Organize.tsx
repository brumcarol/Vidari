import { useState } from 'react'
import { ArrowDown, ArrowUp, Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, Dialog, SelectField, TextArea, TextField, Toggle } from '@/design-system/components'
import { WARDROBE_OPTION_KINDS, type WardrobeItem, type WardrobeLook, type WardrobeOptionKind } from '@/domain/entities'
import { BUILTINS, ROLE_LABELS, ROLES, type Opt, type Role } from '@/domain/wardrobe'
import { SubTabs, VHead } from '../visual/parts'
import { KIND_LABELS, KIND_ONE, kindWith } from './parts'
import { useWardrobeActions, type Wardrobe } from './useWardrobe'

/** Campo da peça (lista) que guarda cada tipo de opção. */
const ITEM_FIELD: Partial<Record<WardrobeOptionKind, keyof WardrobeItem>> = { cor: 'colors', estampa: 'patterns', estilo: 'styles', ocasiao: 'occasions', clima: 'climates', etiqueta: 'tags', material: 'materials', estacao: 'seasons' }
const LOOK_FIELD: Partial<Record<WardrobeOptionKind, keyof WardrobeLook>> = { ocasiao: 'occasions', estilo: 'styles', estacao: 'seasons', clima: 'climates' }
const FIELD_TYPES = [
  { value: 'texto', label: 'Texto' },
  { value: 'numero', label: 'Número' },
  { value: 'data', label: 'Data' },
  { value: 'selecao', label: 'Seleção (uma)' },
  { value: 'multipla', label: 'Múltipla escolha' },
]
const HINTS: Record<WardrobeOptionKind, string> = {
  categoria: 'Cada categoria diz que parte do look ela é (para a combinação) e pode ter subcategorias.',
  estado: 'O padrão é o das peças novas. Estados “fora de uso” (como lavanderia) não entram nas sugestões de looks.',
  cor: 'A cor de verdade de cada nome é usada nas bolinhas e para explicar as combinações.',
  estampa: 'Lisa é o que faz par com as estampadas nas sugestões.',
  estilo: 'Estilos em comum aproximam as peças nas sugestões.',
  ocasiao: 'Aparecem na combinação e no planejamento do calendário.',
  clima: 'Você escolhe o clima na hora de combinar (o app não consulta a previsão).',
  etiqueta: 'Marcadores livres seus, para buscar e filtrar.',
  material: 'Tecidos e materiais.',
  estacao: 'Estações do ano.',
  local: 'Onde as peças ficam guardadas. Cada local pode ter sublocais (gaveta, prateleira…).',
  campo: 'Campos novos na ficha de todas as peças (aba Ajustes).',
}
const hasTree = (k: WardrobeOptionKind) => k === 'categoria' || k === 'local'

/** Organizar: categorias, estados, cores e todas as listas — criar, renomear, ordenar, esconder e excluir com segurança. */
export function OrganizePart({ w }: { w: Wardrobe }) {
  const act = useWardrobeActions()
  const [kind, setKind] = useState<WardrobeOptionKind>('categoria')
  const [edit, setEdit] = useState<Opt | null>(null)
  const [del, setDel] = useState<Opt | null>(null)
  const [name, setName] = useState('')
  const [type, setType] = useState('texto')
  const [role, setRole] = useState<Role>('cima')
  const [open, setOpen] = useState<Set<string>>(new Set())
  const list = w.o[kind]
  const tops = hasTree(kind) ? list.filter((x) => !x.parent) : list
  const hidden = w.rows.filter((r) => r.kind === kind && r.hidden && r.builtinKey && BUILTINS[kind].some((b) => b.key === r.builtinKey))

  const move = (sibs: Opt[], i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= sibs.length) return
    const next = [...sibs]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    act.reorder(next)
  }
  const add = (parent: string | null = null, n = name) => {
    const nm = n.trim()
    if (!nm) return
    const data: Record<string, unknown> = kind === 'campo' ? { type, options: [] } : kind === 'categoria' && !parent ? { role } : kind === 'estado' ? { available: true } : {}
    act.addOption(kind, nm, { parent, data, color: kind === 'cor' ? '#999999' : null })
    setName('')
  }
  const uses = (o: Opt) => countUses(w, o)

  const Row = ({ o, sibs, i, child }: { o: Opt; sibs: Opt[]; i: number; child?: boolean }) => (
    <li className={child ? 'gr-org-row is-child' : 'gr-org-row'}>
      {(o.color || kind === 'cor' || kind === 'estado') && <i className="gr-dot is-md" style={{ background: o.color ?? 'transparent' }} aria-hidden />}
      <span className="min-w-0 flex-1">
        <b className="block truncate">{o.name}</b>
        <small className="text-muted">
          {[
            kind === 'categoria' && !o.parent && ROLE_LABELS[(o.data.role as Role) ?? 'outro']?.split(' (')[0],
            kind === 'estado' && o.data.default === true && 'padrão',
            kind === 'estado' && o.data.available === false && 'fora das sugestões',
            kind === 'campo' && FIELD_TYPES.find((t) => t.value === o.data.type)?.label,
            `${uses(o)} ${uses(o) === 1 ? 'peça' : 'peças'}`,
            o.builtin && !o.row ? 'sugestão do app' : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </small>
      </span>
      <button type="button" className="gr-icon-btn" aria-label={`Subir ${o.name}`} disabled={i === 0} onClick={() => move(sibs, i, -1)}>
        <ArrowUp aria-hidden />
      </button>
      <button type="button" className="gr-icon-btn" aria-label={`Descer ${o.name}`} disabled={i === sibs.length - 1} onClick={() => move(sibs, i, 1)}>
        <ArrowDown aria-hidden />
      </button>
      <button type="button" className="gr-icon-btn" aria-label={`Editar ${o.name}`} onClick={() => setEdit(o)}>
        <Pencil aria-hidden />
      </button>
      <button type="button" className="gr-icon-btn is-danger" aria-label={`Excluir ${o.name}`} onClick={() => setDel(o)}>
        <Trash2 aria-hidden />
      </button>
    </li>
  )

  return (
    <div className="gr-org">
      <SubTabs<WardrobeOptionKind> label="O que organizar" value={kind} onChange={(k) => (setKind(k), setName(''))} options={WARDROBE_OPTION_KINDS.map((k) => ({ value: k, label: KIND_LABELS[k], n: w.o[k].length }))} />
      <section className="vi-card">
        <VHead title={KIND_LABELS[kind]} text={HINTS[kind]} level={3} />
        {tops.length === 0 && <p className="m-0 text-sm text-muted">Nenhuma ainda. Crie abaixo.</p>}
        <ul className="gr-org-list">
          {tops.map((o, i) => [
            <Row key={o.key} o={o} sibs={tops} i={i} />,
            ...(hasTree(kind)
              ? (() => {
                  const kids = list.filter((x) => x.parent === o.key)
                  if (!open.has(o.key))
                    return [
                      <li key={`${o.key}-more`} className="gr-org-row is-child is-add">
                        <Button size="sm" variant="ghost" aria-expanded={false} onClick={() => setOpen(new Set([...open, o.key]))}>
                          {kids.length ? `Ver ${kids.length} ${kind === 'categoria' ? (kids.length === 1 ? 'subcategoria' : 'subcategorias') : kids.length === 1 ? 'sublocal' : 'sublocais'}` : kind === 'categoria' ? '+ Subcategoria' : '+ Sublocal'}
                        </Button>
                      </li>,
                    ]
                  return [
                    ...kids.map((c, j) => <Row key={c.key} o={c} sibs={kids} i={j} child />),
                    <li key={`${o.key}-add`} className="gr-org-row is-child is-add">
                      <SubAdd label={kind === 'categoria' ? `Subcategoria em ${o.name}` : `Sublocal em ${o.name}`} onAdd={(n) => add(o.key, n)} />
                      <Button size="sm" variant="ghost" aria-expanded onClick={() => setOpen(new Set([...open].filter((k) => k !== o.key)))}>
                        Recolher
                      </Button>
                    </li>,
                  ]
                })()
              : []),
          ])}
        </ul>
        <form
          className="gr-org-add"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <TextField label={kindWith(kind, 'novo')} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          {kind === 'campo' && <SelectField label="Tipo" value={type} onChange={(e) => setType(e.target.value)} options={FIELD_TYPES} />}
          {kind === 'categoria' && <SelectField label="Parte do look" value={role} onChange={(e) => setRole(e.target.value as Role)} options={ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))} />}
          <Button type="submit" disabled={!name.trim()}>
            <Plus aria-hidden /> Criar
          </Button>
        </form>
        {hidden.length > 0 && (
          <div className="gr-org-hidden">
            <small className="text-muted">Sugestões do app que você tirou:</small>
            <div className="gr-chips">
              {hidden.map((r) => (
                <button key={r.id} type="button" className="chip gr-chip" onClick={() => act.saveOption({ key: r.builtinKey!, kind, name: r.name, color: r.color ?? null, parent: r.parent ?? null, position: r.position, data: r.data, builtin: true, row: r }, { hidden: false })}>
                  <Eye aria-hidden /> Voltar “{r.name}”
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
      {edit && <EditDialog w={w} opt={edit} onClose={() => setEdit(null)} />}
      {del && <DeleteDialog w={w} opt={del} onClose={() => setDel(null)} />}
    </div>
  )
}

function SubAdd({ label, onAdd }: { label: string; onAdd: (name: string) => void }) {
  const [open, setOpen] = useState(false)
  const [v, setV] = useState('')
  if (!open)
    return (
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
        <Plus aria-hidden /> {label.split(' em ')[0]}
      </Button>
    )
  return (
    <form
      className="gr-add-inline"
      onSubmit={(e) => {
        e.preventDefault()
        if (v.trim()) onAdd(v)
        setV('')
        setOpen(false)
      }}
    >
      <input autoFocus aria-label={label} placeholder={label} value={v} maxLength={80} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)} />
      <Button size="sm" type="submit" disabled={!v.trim()}>
        Criar
      </Button>
    </form>
  )
}

/** Quantas peças usam a opção (com as subcategorias / sublocais dela). */
function countUses(w: Wardrobe, o: Opt) {
  const kids = new Set(w.o[o.kind].filter((x) => x.parent === o.key).map((x) => x.key))
  return w.items.filter((it) => {
    switch (o.kind) {
      case 'categoria':
        return o.parent ? it.subcategory === o.key : it.category === o.key
      case 'estado':
        return it.status === o.key
      case 'local':
        return it.location === o.key || (!!it.location && kids.has(it.location))
      case 'campo':
        return it.custom[o.key] != null && it.custom[o.key] !== ''
      default: {
        const f = ITEM_FIELD[o.kind]
        return f ? (it[f] as string[]).includes(o.key) : false
      }
    }
  }).length
}

/** Mudar nome, cor e o que cada tipo tem de próprio (parte do look, padrão, fora das sugestões, tipo do campo…). */
function EditDialog({ w, opt, onClose }: { w: Wardrobe; opt: Opt; onClose: () => void }) {
  const act = useWardrobeActions()
  const [name, setName] = useState(opt.name)
  const [color, setColor] = useState(opt.color)
  const [data, setData] = useState<Record<string, unknown>>(opt.data)
  const [parent, setParent] = useState(opt.parent)
  const [opts, setOpts] = useState(Array.isArray(opt.data.options) ? (opt.data.options as string[]).join('\n') : '')
  const save = () => {
    const nm = name.trim()
    if (!nm) return
    const d = opt.kind === 'campo' ? { ...data, options: [...new Set(opts.split('\n').map((x) => x.trim()).filter(Boolean))].slice(0, 60) } : data
    if (opt.kind === 'estado' && d.default === true) for (const s of w.o.estado) if (s.key !== opt.key && s.data.default === true) act.saveOption(s, { data: { ...s.data, default: false } })
    act.saveOption(opt, { name: nm.slice(0, 80), color, data: d, parent })
    onClose()
  }
  const tops = w.o[opt.kind].filter((x) => !x.parent && x.key !== opt.key)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`Editar ${KIND_ONE[opt.kind]}`}>
      <div className="gr-form">
        <TextField label="Nome" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        <div className="gr-field">
          <span className="field-label">Cor</span>
          <div className="flex items-center gap-2">
            <input type="color" aria-label="Cor" value={color ?? '#999999'} onChange={(e) => setColor(e.target.value)} className="gr-color-input" />
            {opt.kind !== 'cor' && color && (
              <Button size="sm" variant="ghost" onClick={() => setColor(null)}>
                Sem cor
              </Button>
            )}
          </div>
        </div>
        {opt.kind === 'categoria' && !opt.parent && <SelectField label="Parte do look (para a combinação)" value={(data.role as string) ?? 'outro'} onChange={(e) => setData({ ...data, role: e.target.value })} options={ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))} />}
        {opt.kind === 'local' && opt.parent !== undefined && w.o.local.every((x) => x.parent !== opt.key) && <SelectField label="Dentro de" value={parent ?? ''} onChange={(e) => setParent(e.target.value || null)} options={[{ value: '', label: 'Nenhum (local principal)' }, ...tops.map((t) => ({ value: t.key, label: t.name }))]} />}
        {opt.kind === 'estado' && (
          <>
            <Toggle label="Estado padrão das peças novas" checked={data.default === true} onChange={(v) => setData({ ...data, default: v })} />
            <Toggle label="Entra nas sugestões de looks" checked={data.available !== false} onChange={(v) => setData({ ...data, available: v })} />
          </>
        )}
        {opt.kind === 'campo' && (
          <>
            <SelectField label="Tipo" value={(data.type as string) ?? 'texto'} onChange={(e) => setData({ ...data, type: e.target.value })} options={FIELD_TYPES} />
            {(data.type === 'selecao' || data.type === 'multipla') && <TextArea label="Opções (uma por linha)" rows={4} value={opts} onChange={(e) => setOpts(e.target.value)} />}
          </>
        )}
        <div className="gr-dialog-foot">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!name.trim()} onClick={save}>
            Salvar
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

/** Excluir com segurança: diz quantas peças usam e o que acontece com elas (estados, categorias e locais mudam para o que ela escolher). */
function DeleteDialog({ w, opt, onClose }: { w: Wardrobe; opt: Opt; onClose: () => void }) {
  const act = useWardrobeActions()
  const kids = w.o[opt.kind].filter((x) => x.parent === opt.key)
  const n = countUses(w, opt)
  const others = w.o[opt.kind].filter((x) => x.key !== opt.key && !x.parent)
  const [target, setTarget] = useState<string>(opt.kind === 'estado' ? (others.find((x) => x.data.default === true)?.key ?? others[0]?.key ?? '') : '')
  const isDefault = opt.kind === 'estado' && opt.data.default === true
  const moves = opt.kind === 'estado' || (opt.kind === 'categoria' && !opt.parent) || opt.kind === 'local'

  const go = () => {
    const kidKeys = new Set(kids.map((k) => k.key))
    for (const it of w.items) {
      switch (opt.kind) {
        case 'estado':
          if (it.status === opt.key) act.updateItem(it.id, { status: target || null })
          break
        case 'categoria':
          if (opt.parent) {
            if (it.subcategory === opt.key) act.updateItem(it.id, { subcategory: null })
          } else if (it.category === opt.key) act.updateItem(it.id, { category: target || null, subcategory: null })
          break
        case 'local':
          if (it.location === opt.key || (it.location && kidKeys.has(it.location))) act.updateItem(it.id, { location: target || null })
          break
        case 'campo':
          if (opt.key in it.custom) {
            const c = { ...it.custom }
            delete c[opt.key]
            act.updateItem(it.id, { custom: c })
          }
          break
        default: {
          const f = ITEM_FIELD[opt.kind]
          if (f && (it[f] as string[]).includes(opt.key)) act.updateItem(it.id, { [f]: (it[f] as string[]).filter((x) => x !== opt.key) })
        }
      }
    }
    const lf = LOOK_FIELD[opt.kind]
    if (lf) for (const l of w.looks) if ((l[lf] as string[]).includes(opt.key)) act.updateLook(l.id, { [lf]: (l[lf] as string[]).filter((x) => x !== opt.key) })
    for (const k of kids) act.dropOption(k)
    act.dropOption(opt)
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`Excluir “${opt.name}”?`}>
      <div className="gr-form">
        {isDefault ? (
          <p className="text-sm">Este é o estado padrão das peças novas. Antes, escolha outro estado como padrão (no lápis dele).</p>
        ) : (
          <>
            <p className="text-sm">
              {n ? `${n} ${n === 1 ? 'peça usa' : 'peças usam'} ${kindWith(opt.kind, 'este')}.` : `Nenhuma peça usa ${kindWith(opt.kind, 'este')}.`}
              {kids.length > 0 && ` As ${kids.length} ${opt.kind === 'categoria' ? 'subcategorias' : 'sublocais'} dela também saem.`}
              {opt.builtin && ' Como é uma sugestão do app, ela fica guardada para você trazer de volta.'}
            </p>
            {moves && n > 0 && (
              <SelectField
                label={opt.kind === 'estado' ? 'Mudar estas peças para' : opt.kind === 'local' ? 'Guardar estas peças em' : 'Mudar estas peças para a categoria'}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                options={[...(opt.kind === 'estado' ? [] : [{ value: '', label: opt.kind === 'local' ? 'Sem local' : 'Sem categoria' }]), ...others.map((x) => ({ value: x.key, label: x.name }))]}
              />
            )}
            {!moves && n > 0 && <p className="text-sm text-muted">{opt.kind === 'campo' ? 'O que foi preenchido neste campo sai das fichas.' : opt.parent ? 'As peças ficam só com a categoria principal.' : `${kindWith(opt.kind, 'o')} sai das fichas dessas peças (e dos looks).`}</p>}
          </>
        )}
        <div className="gr-dialog-foot">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="danger-solid" disabled={isDefault || (opt.kind === 'estado' && n > 0 && !target)} onClick={go}>
            Excluir
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
