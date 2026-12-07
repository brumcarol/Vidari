import { useRef, useState } from 'react'
import { Button, Dialog, TextArea, TextField, PillGroup } from '@/design-system/components'
import { deletePhoto } from '@/data/media'
import { PhotoField } from '../explore/PhotoField'

/** Um campo do formulário de um item da lista (personagem, música, favorito…). */
export type EntryField = { key: string; label: string; type: 'text' | 'textarea' | 'url' | 'chips' | 'photo'; options?: string[]; required?: boolean; max?: number; placeholder?: string; free?: boolean }
export type Entry = Record<string, string | null | undefined>

/** Janelinha para criar ou editar um item de uma lista guardada dentro do título. */
export function EntryDialog({ title, eyebrow, fields, value, open, onOpenChange, onSave, onRemove }: { title: string; eyebrow: string; fields: EntryField[]; value: Entry | null; open: boolean; onOpenChange: (o: boolean) => void; onSave: (v: Entry) => void; onRemove?: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} eyebrow={eyebrow}>
      {open && <Form key={String(value?.id ?? 'novo')} fields={fields} value={value} onDone={() => onOpenChange(false)} onSave={onSave} onRemove={onRemove} />}
    </Dialog>
  )
}

function Form({ fields, value, onDone, onSave, onRemove }: { fields: EntryField[]; value: Entry | null; onDone: () => void; onSave: (v: Entry) => void; onRemove?: () => void }) {
  const [v, setV] = useState<Entry>(value ?? {})
  const [error, setError] = useState<string | null>(null)
  const uploaded = useRef<string[]>([])
  const set = (k: string, x: string | null) => setV({ ...v, [k]: x })
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    for (const f of fields) {
      const x = v[f.key]?.trim()
      if (f.required && !x) return setError(`Preencha: ${f.label.toLowerCase()}.`)
      if (f.type === 'url' && x && !/^https?:\/\//i.test(x)) return setError('O link precisa começar com http:// ou https://')
    }
    for (const f of fields) if (f.type === 'photo' && value?.[f.key] && value[f.key] !== v[f.key]) void deletePhoto(value[f.key])
    onSave(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' ? x.trim() || undefined : x])))
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {fields.map((f, i) =>
        f.type === 'textarea' ? (
          <TextArea key={f.key} label={f.label} value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} maxLength={f.max ?? 2000} placeholder={f.placeholder} />
        ) : f.type === 'chips' ? (
          <div key={f.key} className="field">
            <span className="field-label" id={`ef-${f.key}`}>
              {f.label}
            </span>
            <PillGroup active={v[f.key]} className="flex flex-wrap items-center gap-1.5" role="group" aria-labelledby={`ef-${f.key}`}>
              {f.options!.map((o) => (
                <button key={o} type="button" className="chip" aria-pressed={v[f.key] === o} onClick={() => set(f.key, v[f.key] === o ? null : o)}>
                  {o}
                </button>
              ))}
              {f.free && <input className="input input-sm w-36" aria-label={`${f.label}: outro`} placeholder="outro…" maxLength={60} value={f.options!.includes(v[f.key] ?? '') ? '' : (v[f.key] ?? '')} onChange={(e) => set(f.key, e.target.value)} />}
            </PillGroup>
          </div>
        ) : f.type === 'photo' ? (
          <PhotoField
            key={f.key}
            label={f.label}
            value={v[f.key] ? [v[f.key]!] : []}
            onChange={(x) => set(f.key, x[0] ?? null)}
            folder="titulos"
            max={1}
            onUploaded={(r) => uploaded.current.push(r)}
          />
        ) : (
          <TextField key={f.key} label={f.label} type={f.type === 'url' ? 'url' : 'text'} value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} maxLength={f.max ?? 200} placeholder={f.placeholder} autoFocus={i === 0 && !value} required={f.required} />
        ),
      )}
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {value && onRemove && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              onRemove()
              onDone()
            }}
          >
            Tirar
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() => {
            for (const r of uploaded.current) void deletePhoto(r)
            onDone()
          }}
        >
          Cancelar
        </Button>
        <Button type="submit">{value ? 'Salvar' : 'Adicionar'}</Button>
      </div>
    </form>
  )
}
