import { useEffect, useState, type CSSProperties } from 'react'
import { useSearch } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { FlowAnother, useCreateFlow } from '../common/createFlow'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { LifeMark } from '@/domain/entities'
import { CENTRAL_COLOR, dm } from '@/domain/central'
import { todayISO } from '@/lib/format'
import { CountChips } from '../common/Toolbar'
import { CentralPage } from '../central/kit'
import { Photo, PhotoField } from '../explore/PhotoField'
import { LinksBlock } from '../links/LinksPanel'
import { typeLabel, useLinkables, useOpenRef } from '../links/useLinkables'

const EMPTY: never[] = []
/** Linha da vida (28/12): os marcos que ela escreve e o que ela escolheu do app, do mais antigo ao mais novo. */
export function LifePage() {
  const { id } = useSearch({ strict: false }) as { id?: string }
  const q = useCollection('life_marks')
  const { find } = useLinkables()
  const openRef = useOpenRef()
  const [show, setShow] = useState<'tudo' | 'marcos' | 'app'>('tudo')
  const [edit, setEdit] = useState<LifeMark | 'novo' | null>(null)
  // coisa do app que foi excluída some daqui (e volta se ela restaurar)
  const all = (q.data ?? EMPTY)
    .map((m) => ({ m, o: m.refType && m.refId ? find({ type: m.refType, id: m.refId }) : null }))
    .filter((x) => !x.m.refType || x.o)
    .sort((a, b) => (a.m.date ?? `${a.m.year}-00`).localeCompare(b.m.date ?? `${b.m.year}-00`) || a.m.position - b.m.position)
  const list = all.filter((x) => show === 'tudo' || (show === 'marcos') === !x.m.refType)
  useEffect(() => void (id && document.getElementById(`marco-${id}`)?.scrollIntoView({ block: 'center' })), [id, all.length])
  let last = 0
  return (
    <CentralPage pageKey="linha-da-vida" color={CENTRAL_COLOR.vida}>
      <div className="ce-bar">
        <CountChips label="O que mostrar" value={show} onChange={setShow} options={[{ value: 'tudo', label: 'Tudo', n: all.length }, { value: 'marcos', label: 'Só marcos', n: all.filter((x) => !x.m.refType).length }, { value: 'app', label: 'Do app', n: all.filter((x) => x.m.refType).length }]} />
        <Button onClick={() => setEdit('novo')}>
          <Plus aria-hidden /> Marco
        </Button>
      </div>
      {!list.length ? (
        <div className="ce-pan">
          <p>{q.isLoading ? 'Carregando…' : 'Escreva o primeiro marco, de qualquer ano. As coisas do app entram só quando você tocar em “Pôr na linha da vida”, nas Ligações delas.'}</p>
        </div>
      ) : (
        <ul className="ce-life" aria-label="Linha da vida">
          {list.map(({ m, o }) => {
            const year = m.year !== last
            last = m.year
            const color = m.color ?? o?.color ?? CENTRAL_COLOR.vida
            const photo = m.photos[0] ?? o?.image
            return (
              <li key={m.id} id={`marco-${m.id}`} style={{ '--k': color } as CSSProperties}>
                {year && <div className="ce-y">{m.year}</div>}
                <button type="button" className="ce-mark" aria-label={`${o?.title ?? m.title}, ${m.year}`} onClick={() => setEdit(m)}>
                  <b>{o?.title ?? m.title}</b>
                  {photo && <Photo src={photo} alt="" />}
                  {(m.body || m.date) && <p className="ce-sm">{[m.date ? dm(m.date) : null, m.body].filter(Boolean).join('. ')}</p>}
                  <span className="ce-tag" style={{ '--k': color } as CSSProperties}>
                    {m.refType ? typeLabel(m.refType) : 'Marco'}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <Dialog side open={!!edit} onOpenChange={(v) => !v && setEdit(null)} title={edit === 'novo' ? 'Novo marco' : 'Editar marco'} eyebrow="Linha da vida" accent={CENTRAL_COLOR.vida}>
        {edit && <MarkForm m={edit === 'novo' ? undefined : edit} onOpen={edit !== 'novo' && edit.refType && edit.refId ? () => (setEdit(null), openRef({ type: edit.refType!, id: edit.refId! })) : undefined} onDone={() => setEdit(null)} />}
      </Dialog>
    </CentralPage>
  )
}

function MarkForm({ m, onOpen, onDone }: { m?: LifeMark; onOpen?: () => void; onDone: () => void }) {
  const flow = useCreateFlow()
  const insert = useInsert('life_marks')
  const update = useUpdate('life_marks')
  const remove = useRemove('life_marks')
  const [year, setYear] = useState(String(m?.year ?? todayISO().slice(0, 4)))
  const [date, setDate] = useState(m?.date ?? '')
  const [title, setTitle] = useState(m?.title ?? '')
  const [body, setBody] = useState(m?.body ?? '')
  const [photos, setPhotos] = useState<string[]>(m?.photos ?? [])
  const y = Number(date ? date.slice(0, 4) : year)
  const ok = title.trim() && y >= 1900 && y <= 2300
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!ok) return
        const data = { year: y, date: date || null, title: title.trim(), body: body.trim() || null, photos }
        if (m) update.mutate({ id: m.id, patch: data })
        else return flow.after(insert.mutate({ ...data, color: null, position: Date.now() }), onDone, 'Marco guardado')
        onDone()
      }}
    >
      <TextField label="Ano" type="number" min={1900} max={2300} value={date ? date.slice(0, 4) : year} disabled={!!date} autoFocus={!m} onChange={(e) => setYear(e.target.value)} />
      <TextField label="O que aconteceu" value={title} maxLength={300} required disabled={!!m?.refType} onChange={(e) => setTitle(e.target.value)} hint={m?.refType ? 'O nome vem do registro.' : undefined} />
      <TextArea label="Conte um pouco" rows={5} value={body} maxLength={20000} onChange={(e) => setBody(e.target.value)} />
      <TextField label="Dia (se lembrar)" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <PhotoField label="Fotos" value={photos} onChange={setPhotos} folder="linha-da-vida" max={6} />
      {m && !m.refType && <LinksBlock me={{ type: 'marco', id: m.id }} name={m.title} />}
      <div className="flex flex-wrap justify-end gap-2">
        {!m && <FlowAnother flow={flow} />}
        {m && (
          <Button variant="danger" onClick={() => (remove.mutate(m, m.refType ? 'Tirado da linha da vida' : 'Marco excluído'), onDone())}>
            {m.refType ? 'Tirar da linha' : 'Excluir'}
          </Button>
        )}
        {onOpen && (
          <Button variant="secondary" onClick={onOpen}>
            Abrir registro
          </Button>
        )}
        <Button variant="secondary" onClick={() => onDone()}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!ok}>
          Salvar
        </Button>
      </div>
    </form>
  )
}
