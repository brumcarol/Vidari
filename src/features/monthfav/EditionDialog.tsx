import { useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { ColorField } from '@/design-system/components'
import type { FavEdition } from '@/domain/entities'
import { FAV_COLOR, FAV_COLORS, FAV_PART_LABEL, FAV_PARTS, monthName, taskDateOf, type FavPart } from '@/domain/favorites'
import { CropButton } from '../common/CropButton'
import { PhotoField } from '../explore/PhotoField'
import { FAV_PHOTOS, type MonthFavs } from './data'
import { Button, Dialog, TextArea, TextField } from './kit'
import { bandColor, Chips, Field } from './ui'

const NAMES = ['Vinho', 'Azul', 'Violeta', 'Verde', 'Terracota', 'Noite', 'Ameixa', 'Índigo']
/** A capa, a palavra, a frase, as fotos, a cor, a ordem das partes e o dia da tarefa de um mês. */
export function EditionDialog({ favs, month, onClose }: { favs: MonthFavs; month: string; onClose: () => void }) {
  const e = favs.editions.get(month)
  const [d, setD] = useState<Partial<FavEdition>>(() => ({ coverMode: 'favoritos', photos: [], ...e }))
  const [layout, setLayout] = useState<FavPart[]>(() => [...((e?.layout ?? []).filter((p) => (FAV_PARTS as readonly string[]).includes(p)) as FavPart[]), ...FAV_PARTS.filter((p) => !e?.layout.includes(p))])
  const set = (p: Partial<FavEdition>) => setD((x) => ({ ...x, ...p }))
  const auto = taskDateOf(month, undefined, favs.prefs.value)
  const clean = (s: string | null | undefined) => s?.trim() || null
  const save = () => {
    favs.patchEdition(month, {
      title: clean(d.title), word: clean(d.word), phrase: clean(d.phrase), notes: clean(d.notes), color: d.color ?? null, coverMode: d.coverMode, cover: d.cover ?? null, photos: d.photos ?? [],
      taskDate: d.taskDate && d.taskDate !== auto ? d.taskDate : null, layout: layout.join() === FAV_PARTS.join() ? [] : layout,
    })
    onClose()
  }
  const move = (i: number, s: number) =>
    setLayout((l) => {
      const out = [...l]
      ;[out[i], out[i + s]] = [out[i + s]!, out[i]!]
      return out
    })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`Capa de ${monthName(month)}`} side wide accent={bandColor(d.color ?? FAV_COLOR)}>
      <div className="fm-form">
        <Chips label="Estilo da capa" value={d.coverMode ?? 'favoritos'} options={[['favoritos', 'Imagens dos favoritos'], ['foto', 'Uma foto'], ['colagem', 'Colagem']] as const} onChange={(coverMode) => set({ coverMode })} />
        {d.coverMode === 'foto' && (
          <div className="fm-fld">
            <PhotoField label="Foto da capa" value={d.cover ? [d.cover] : []} onChange={(v) => set({ cover: v.at(-1) ?? null })} folder={FAV_PHOTOS} max={2} />
            <CropButton src={d.cover} folder={FAV_PHOTOS} onDone={(cover) => set({ cover })} className="link-btn self-start justify-self-start" />
          </div>
        )}
        <TextField label="Palavra do mês" maxLength={80} value={d.word ?? ''} onChange={(x) => set({ word: x.target.value })} />
        <TextField label="Frase" maxLength={1000} value={d.phrase ?? ''} onChange={(x) => set({ phrase: x.target.value })} />
        <TextField label="Título (opcional)" maxLength={200} value={d.title ?? ''} onChange={(x) => set({ title: x.target.value })} />
        <TextArea label="Anotações do mês" maxLength={40000} value={d.notes ?? ''} onChange={(x) => set({ notes: x.target.value })} />
        <PhotoField label={d.coverMode === 'colagem' ? 'Fotos da colagem (as quatro primeiras)' : 'Fotos do mês'} value={d.photos ?? []} onChange={(photos) => set({ photos })} folder={FAV_PHOTOS} max={24} />
        <Field label="Cor da edição">
          <ColorField label="Cor da edição" value={d.color ?? FAV_COLOR} colors={FAV_COLORS.map((hex, i) => ({ hex, name: NAMES[i]! }))} onChange={(color) => set({ color })} />
        </Field>
        <TextField label="Dia da tarefa no Calendário" type="date" value={d.taskDate ?? auto} onChange={(x) => set({ taskDate: x.target.value || null })} />
        <Field label="Ordem na folha">
          <ul className="fm-li fm-ql">
            {layout.map((p, i) => (
              <li key={p}>
                <span>{FAV_PART_LABEL[p]}</span>
                <button type="button" className="fm-ic" aria-label={`Subir ${FAV_PART_LABEL[p]}`} disabled={!i} onClick={() => move(i, -1)}>
                  <ArrowUp aria-hidden />
                </button>
                <button type="button" className="fm-ic" aria-label={`Descer ${FAV_PART_LABEL[p]}`} disabled={i === layout.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </Field>
      </div>
      <div className="fm-foot">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button onClick={save}>Salvar</Button>
      </div>
    </Dialog>
  )
}
