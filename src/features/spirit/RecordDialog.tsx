import { moonDay } from '@/lib/moon'
import { ToPoemButton } from '../links/ToPoem'
import { useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { Button, Dialog, SelectField, TagInput, TextArea, TextField, Toggle } from '@/design-system/components'
import type { SpiritCard, SpiritNode, SpiritRecord } from '@/domain/entities'
import { AREA_NAME, areaOfBook, RECORD_LABEL, SPIRIT_COLOR } from '@/domain/spirit'
import { todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { PhotoField } from '../explore/PhotoField'
import type { SpiritActions, SpiritData } from './data'
import { moreOfRecord } from '@/domain/connection'
import { MomentFields } from '../spirituality/MomentFields'
import { Materials, NodePick, PHOTOS, Resources } from './ui'

export type RecordDraft = Partial<SpiritRecord> & Pick<SpiritRecord, 'kind'>
type Text = [key: string, label: string, hint?: string]
const TEXTS: Record<SpiritRecord['kind'], Text[]> = {
  realizacao: [['preparo', 'Preparo'], ['alteracoes', 'O que mudei desta vez'], ['experiencia', 'Como foi a experiência'], ['observacoes', 'Observações'], ['resultados', 'Resultados percebidos'], ['diferente', 'O que faria diferente na próxima vez']],
  ano: [['intencao', 'O que pretendo realizar'], ['como', 'Como foi realizada'], ['relato', 'Relato'], ['observacoes', 'Observações']],
  tiragem: [['pergunta', 'Pergunta'], ['interpretacao', 'Interpretação'], ['resultado', 'Resultado'], ['relato', 'Relato']],
  sonho: [['descricao', 'O sonho'], ['interpretacao', 'Interpretação pessoal']],
}
const TAGS: [string, string][] = [['pessoas', 'Pessoas'], ['animais', 'Animais'], ['lugares', 'Lugares'], ['emocoes', 'Emoções'], ['sensacoes', 'Sensações'], ['simbolos', 'Símbolos e elementos importantes']]
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/** Abre um registro com data: uma realização, o ano de uma celebração, uma tiragem ou um sonho. */
export function RecordDialog({ rec, draft, data, actions, onClose, onOpenNode }: { rec?: SpiritRecord | null; draft?: RecordDraft | null; data: SpiritData; actions: SpiritActions; onClose: () => void; onOpenNode?: (n: SpiritNode) => void }) {
  const target = rec ?? draft
  const node = target?.nodeId ? data.byId.get(target.nodeId) : undefined
  const title = !target ? '' : rec ? rec.title || RECORD_LABEL[rec.kind] : { realizacao: 'Registrar a prática', ano: `${node?.title ?? 'Celebração'} ${target.year ?? ''}`, tiragem: 'Nova tiragem', sonho: 'Novo sonho' }[target.kind]
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()} title={title} eyebrow={target ? [RECORD_LABEL[target.kind], target.area ? AREA_NAME[target.area] : null].filter(Boolean).join(' · ') : undefined} accent={SPIRIT_COLOR} side wide>
      {target && <Form key={rec?.id ?? 'novo'} rec={rec ?? null} base={target} node={node} data={data} actions={actions} onClose={onClose} onOpenNode={onOpenNode} />}
    </Dialog>
  )
}

function Form({ rec, base, node, data, actions, onClose, onOpenNode }: { rec: SpiritRecord | null; base: RecordDraft; node?: SpiritNode; data: SpiritData; actions: SpiritActions; onClose: () => void; onOpenNode?: (n: SpiritNode) => void }) {
  const kind = base.kind
  const [title, setTitle] = useState(base.title ?? node?.title ?? '')
  const [date, setDate] = useState(base.date ?? (kind === 'ano' ? '' : todayISO()))
  const [time, setTime] = useState(base.time ?? '')
  const [done, setDone] = useState(base.done ?? false)
  const [nodeId, setNodeId] = useState(base.nodeId ?? '')
  const [d, setD] = useState<Record<string, unknown>>(base.data ?? {})
  const [nodeIds, setNodeIds] = useState(base.nodeIds ?? [])
  const [cards, setCards] = useState<SpiritCard[]>(base.cards ?? [])
  const [materials, setMaterials] = useState(base.materials ?? [])
  const [photos, setPhotos] = useState(base.photos ?? [])
  const [links, setLinks] = useState(base.links ?? [])
  const [error, setError] = useState<string | null>(null)
  const area = base.area ?? (node ? areaOfBook(node.book) : null)
  const deck = area === 'cigano' ? 'cigano' : 'taro'
  const text = (k: string) => (typeof d[k] === 'string' ? (d[k] as string) : '')
  const methods = data.of('metodo', deck)

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const name = title.trim() || text('pergunta').slice(0, 120) || node?.title || ''
    if (kind === 'sonho' && !name && !text('descricao').trim()) return setError('Dê um título ou conte o sonho.')
    if (kind !== 'ano' && !date) return setError('Escolha a data.')
    const p = { title: name, date: date || null, time: /^\d{2}:\d{2}$/.test(time) ? time : null, done: kind === 'tiragem' || kind === 'sonho' ? true : done, nodeId: nodeId || null, data: d, nodeIds, cards, materials, photos, links }
    if (rec) actions.patchRecord(rec.id, p)
    else actions.addRecord({ ...base, ...p, kind, area })
    // realizar uma prática que ela só queria experimentar muda o status da ficha, sem mexer no resto
    if (kind === 'realizacao' && done && node && (node.status === 'experimentar' || node.status === 'preparado')) actions.patch(node, { status: 'realizado' })
    onClose()
  }
  const pickMethod = (id: string) => {
    setNodeId(id)
    const m = data.byId.get(id)
    const pos = list(m?.meta.positions)
    if (pos.length && !cards.some((c) => c.cardId || c.note)) setCards(pos.map((position) => ({ id: newId().slice(0, 8), position, cardId: null, note: '' })))
  }
  const setCard = (id: string, p: Partial<SpiritCard>) => setCards((xs) => xs.map((c) => (c.id === id ? { ...c, ...p } : c)))

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      {node && onOpenNode && (
        <button type="button" className="link-btn self-start" onClick={() => (onClose(), onOpenNode(node))}>
          Abrir “{node.title}”
        </button>
      )}
      {kind !== 'ano' && <TextField label={kind === 'sonho' ? 'Título do sonho' : kind === 'tiragem' ? 'Nome da tiragem (opcional)' : 'Nome'} value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} />}
      <div className="grid grid-cols-2 gap-3">
        <TextField label={kind === 'ano' ? 'Data em que celebro' : 'Data'} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <TextField label="Horário" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      </div>
      {(kind === 'realizacao' || kind === 'ano') && <Toggle checked={done} onChange={setDone} label={kind === 'ano' ? 'Já celebrei' : 'Já realizei (desligado, fica como marcada no calendário)'} />}
      {kind === 'tiragem' && (
        <>
          <TextArea label="Pergunta" value={text('pergunta')} rows={2} maxLength={4000} onChange={(e) => setD({ ...d, pergunta: e.target.value })} />
          <SelectField label="Método" value={nodeId} onChange={(e) => pickMethod(e.target.value)} options={[{ value: '', label: 'Sem método' }, ...methods.map((m) => ({ value: m.id, label: m.title }))]} />
          <fieldset className="sp-cards">
            <legend className="field-label">Cartas sorteadas</legend>
            {cards.map((c, i) => (
              <div key={c.id} className="sp-card-line">
                <input className="input input-sm" aria-label={`Posição ${i + 1}`} placeholder={`posição ${i + 1}`} value={c.position} maxLength={200} onChange={(e) => setCard(c.id, { position: e.target.value })} />
                <select className="input input-sm" aria-label={`Carta ${i + 1}`} value={c.cardId ?? ''} onChange={(e) => setCard(c.id, { cardId: e.target.value || null })}>
                  <option value="">Qual carta</option>
                  {data.cards(deck).map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title}
                    </option>
                  ))}
                </select>
                {deck === 'taro' && (
                  <label className="sp-inv">
                    <input type="checkbox" checked={!!c.reversed} onChange={(e) => setCard(c.id, { reversed: e.target.checked })} /> invertida
                  </label>
                )}
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar a carta ${i + 1}`} onClick={() => setCards(cards.filter((x) => x.id !== c.id))}>
                  <X aria-hidden />
                </button>
                <textarea className="input input-sm" rows={1} aria-label={`O que a carta ${i + 1} diz`} placeholder="o que ela diz nesta posição" value={c.note} maxLength={8000} onChange={(e) => setCard(c.id, { note: e.target.value })} />
              </div>
            ))}
            <Button type="button" size="sm" variant="secondary" className="self-start" onClick={() => setCards([...cards, { id: newId().slice(0, 8), position: '', cardId: null, note: '' }])}>
              <Plus aria-hidden /> Carta
            </Button>
          </fieldset>
        </>
      )}
      {kind === 'realizacao' && <Materials label="Ingredientes e quantidades que usei" value={materials} onChange={setMaterials} owner={rec ? { type: 'espirito_registro', id: rec.id } : null} name={title} />}
      {TEXTS[kind].filter(([k]) => !(kind === 'tiragem' && k === 'pergunta')).map(([k, l]) => (
        <TextArea key={k} label={l} value={text(k)} maxLength={40000} rows={k === 'descricao' ? 6 : 3} onChange={(e) => setD({ ...d, [k]: e.target.value })} />
      ))}
      {kind === 'realizacao' && <MomentFields value={moreOfRecord(d)} onChange={(m) => setD({ ...d, ...m })} />}
      {kind === 'sonho' && (
        <>
          {date && <p className="m-0 text-sm text-muted">Lua desta noite: {moonDay(date).name}.</p>}
          {TAGS.map(([k, l]) => (
            <TagInput key={k} label={l} values={list(d[k])} onChange={(v) => setD({ ...d, [k]: v })} suggestions={[...new Set(data.records.filter((r) => r.kind === 'sonho').flatMap((r) => list(r.data[k])))]} />
          ))}
          <NodePick label="Significados no Grimório" data={data} value={nodeIds} onChange={setNodeIds} filter={(n) => (n.kind === 'ficha' || n.kind === 'pagina') && n.book.endsWith('-grimorio')} />
          <Toggle checked={d.recorrente === true} onChange={(v) => setD({ ...d, recorrente: v })} label="Sonho recorrente" />
          {d.recorrente === true && <TextField label="Nome do sonho que se repete" hint="Os sonhos com o mesmo nome aparecem juntos." list="sonhos-recorrentes" value={text('tema')} maxLength={120} onChange={(e) => setD({ ...d, tema: e.target.value })} />}
          <datalist id="sonhos-recorrentes">
            {[...new Set(data.records.map((r) => r.data.tema).filter((x): x is string => typeof x === 'string' && !!x))].map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </>
      )}
      {kind === 'ano' && (
        <>
          <Materials label="Materiais e compras" value={materials} onChange={setMaterials} owner={rec ? { type: 'espirito_registro', id: rec.id } : null} name={`${node?.title ?? ''} ${base.year ?? ''}`} />
          <NodePick label="Práticas e rituais desta celebração" data={data} value={nodeIds} onChange={setNodeIds} filter={(n) => n.kind === 'pratica'} />
          <p className="m-0 text-sm text-muted">As fotos e os vídeos ficam em cada prática realizada, no Livro das Sombras.</p>
        </>
      )}
      {kind === 'realizacao' && <NodePick label="Fichas usadas (ervas, cristais…)" data={data} value={nodeIds} onChange={setNodeIds} filter={(n) => n.kind === 'ficha' || n.kind === 'celebracao'} />}
      {kind !== 'ano' && <PhotoField label={kind === 'tiragem' ? 'Foto da disposição' : 'Fotos'} value={photos} onChange={setPhotos} folder={PHOTOS} max={24} />}
      {kind === 'realizacao' && <Resources label="Vídeos e links" value={links} onChange={setLinks} />}
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {rec && (
          <Button type="button" variant="ghost" className="mr-auto" onClick={() => (actions.removeRecord(rec), onClose())}>
            <Trash2 aria-hidden /> Excluir
          </Button>
        )}
        {rec && (kind === 'sonho' || kind === 'realizacao') && <ToPoemButton variant="ghost" text={[title, ...TEXTS[kind].map(([k]) => text(k))].filter((x): x is string => typeof x === 'string' && !!x.trim()).join('\n\n')} tags={[kind === 'sonho' ? 'sonho' : 'espiritualidade']} from={{ type: 'espirito_registro', id: rec.id }} />}
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}
