import { useEffect, useRef, useState } from 'react'
import { Merge, Split, Trash2 } from 'lucide-react'
import { Button, Dialog, TextField } from '@/design-system/components'
import type { WardrobeItem } from '@/domain/entities'
import { optName } from '@/domain/wardrobe'
import { cn } from '@/lib/cn'
import { OptionChips, OptionSelect } from './parts'
import { PhotoButtons } from './PhotoEditor'
import { LocationSelect } from './ItemSheet'
import { toPending, uploadAll, type Pending } from './AddDialog'
import { newItem, useWardrobeActions, type Wardrobe } from './useWardrobe'

type Shared = Partial<Pick<WardrobeItem, 'category' | 'subcategory' | 'status' | 'location' | 'seasons' | 'occasions' | 'colors' | 'tags'>>
type Group = { id: string; files: Pending[]; name: string; d: Shared; sel: boolean; error?: string }
let gid = 0
const group = (files: Pending[], d: Shared = {}): Group => ({ id: `g${gid++}`, files, name: '', d, sel: false })

/**
 * Cadastro em lote: várias fotos de uma vez; cada foto vira uma peça, fotos da mesma peça se juntam,
 * informações em comum valem para as selecionadas e tudo é salvo de uma vez (com o que falhar ficando na fila).
 */
export function BatchDialog({ w, onClose }: { w: Wardrobe; onClose: () => void }) {
  const act = useWardrobeActions()
  const [groups, setGroups] = useState<Group[]>([])
  const [shared, setShared] = useState<Shared>({})
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(0)
  const [progress, setProgress] = useState<string | null>(null)
  const all = useRef<string[]>([])
  all.current = groups.flatMap((g) => g.files.map((f) => f.url))
  useEffect(() => () => all.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const sel = groups.filter((g) => g.sel)
  const target = sel.length ? sel : groups
  const patch = (id: string, p: Partial<Group>) => setGroups((gs) => gs.map((g) => (g.id === id ? { ...g, ...p } : g)))
  const join = () => {
    const first = sel[0]!
    const merged = { ...first, files: sel.flatMap((g) => g.files), sel: false, d: Object.assign({}, ...sel.map((g) => g.d)) as Shared }
    setGroups(groups.filter((g) => !g.sel || g.id === first.id).map((g) => (g.id === first.id ? merged : g)))
  }
  const split = (g: Group) => setGroups(groups.flatMap((x) => (x.id === g.id ? [{ ...g, files: g.files.slice(0, 1) }, ...g.files.slice(1).map((f) => group([f], g.d))] : [x])))
  const apply = () => {
    const ids = new Set(target.map((g) => g.id))
    const clean = Object.fromEntries(Object.entries(shared).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length))) as Shared
    setGroups(groups.map((g) => (ids.has(g.id) ? { ...g, d: { ...g.d, ...clean, ...(clean.category && clean.category !== g.d.category ? { subcategory: clean.subcategory ?? null } : {}) } } : g)))
  }
  const removeGroup = (g: Group) => {
    g.files.forEach((f) => URL.revokeObjectURL(f.url))
    setGroups(groups.filter((x) => x.id !== g.id))
  }
  const saveAll = async () => {
    setBusy(true)
    const left: Group[] = []
    let ok = 0
    let partial = 0
    for (const [i, g] of groups.entries()) {
      setProgress(`Salvando ${i + 1} de ${groups.length}…`)
      const { refs, error } = await uploadAll(g.files)
      if (error && !refs.length) {
        left.push({ ...g, error })
        continue
      }
      act.insertItem(newItem(w.o, { ...g.d, name: g.name.trim(), photos: refs, incomplete: true }))
      g.files.forEach((f) => URL.revokeObjectURL(f.url))
      ok++
      if (error) partial++
    }
    setDone((d) => d + ok)
    setGroups(left)
    const notes = [left.length ? `${left.length} ${left.length === 1 ? 'ficou' : 'ficaram'} na fila: tente de novo.` : '', partial ? `${partial} ${partial === 1 ? 'peça foi salva' : 'peças foram salvas'} sem uma das fotos.` : ''].filter(Boolean)
    setProgress(notes.length ? `${ok} salvas. ${notes.join(' ')}` : null)
    setBusy(false)
    if (!left.length && !partial) onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()} title="Cadastrar várias peças" description="Cada foto vira uma peça. Junte as fotos da mesma peça, aplique o que é igual e salve tudo de uma vez.">
      <form className="gr-batch" onSubmit={(e) => e.preventDefault()}>
        <PhotoButtons busy={busy} onFiles={(f) => setGroups([...groups, ...toPending(f).map((p) => group([p]))])} labels={groups.length ? ['Tirar mais', 'Adicionar fotos'] : ['Tirar foto', 'Escolher várias fotos']} />
        {done > 0 && (
          <p className="gr-ok" role="status">
            {done} {done === 1 ? 'peça salva' : 'peças salvas'}.
          </p>
        )}
        {groups.length > 0 && (
          <>
            <section className="gr-batch-shared" aria-label="Informações em comum">
              <b className="text-sm">Aplicar {sel.length ? `às ${sel.length} selecionadas` : `a todas (${groups.length})`}</b>
              <div className="gr-two">
                <OptionSelect o={w.o} kind="categoria" label="Categoria" value={shared.category} none="Não mudar" onChange={(v) => setShared({ ...shared, category: v ?? undefined, subcategory: undefined })} />
                <OptionSelect o={w.o} kind="estado" label="Estado" value={shared.status} none="Não mudar" onChange={(v) => setShared({ ...shared, status: v ?? undefined })} />
              </div>
              {shared.category && <OptionSelect o={w.o} kind="categoria" parent={shared.category} label="Subcategoria" value={shared.subcategory} none="Nenhuma" onChange={(v) => setShared({ ...shared, subcategory: v ?? undefined })} />}
              <LocationSelect w={w} value={shared.location} onChange={(v) => setShared({ ...shared, location: v ?? undefined })} />
              <OptionChips o={w.o} kind="estacao" label="Estação" value={shared.seasons ?? []} onChange={(v) => setShared({ ...shared, seasons: v })} />
              <OptionChips o={w.o} kind="etiqueta" label="Etiquetas" value={shared.tags ?? []} onChange={(v) => setShared({ ...shared, tags: v })} />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={apply}>
                  Aplicar
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setGroups(groups.map((g) => ({ ...g, sel: !sel.length })))}>
                  {sel.length ? 'Tirar a seleção' : 'Selecionar todas'}
                </Button>
                <Button size="sm" variant="secondary" disabled={sel.length < 2} onClick={join}>
                  <Merge aria-hidden /> Juntar selecionadas (mesma peça)
                </Button>
              </div>
            </section>
            <ul className="gr-batch-list" aria-label="Fila de peças">
              {groups.map((g, i) => (
                <li key={g.id} className={cn('gr-batch-item', g.sel && 'is-sel', g.error && 'is-error')}>
                  <label className="gr-batch-check">
                    <input type="checkbox" checked={g.sel} onChange={(e) => patch(g.id, { sel: e.target.checked })} />
                    <span className="sr-only">Selecionar a peça {i + 1}</span>
                  </label>
                  <div className="gr-batch-pics">
                    {g.files.slice(0, 3).map((f, j) => (
                      <img key={f.id} src={f.url} alt={j === 0 ? `Peça ${i + 1}` : ''} />
                    ))}
                    {g.files.length > 1 && <span className="gr-batch-n">{g.files.length} fotos</span>}
                  </div>
                  <div className="gr-batch-info">
                    <TextField label={`Nome da peça ${i + 1}`} value={g.name} maxLength={120} placeholder="opcional" onChange={(e) => patch(g.id, { name: e.target.value })} />
                    <small className="text-muted">
                      {[optName(w.o, 'categoria', g.d.category) ?? 'sem categoria', optName(w.o, 'categoria', g.d.subcategory), optName(w.o, 'estado', g.d.status), optName(w.o, 'local', g.d.location)].filter(Boolean).join(' · ')}
                    </small>
                    {g.error && (
                      <small className="text-danger" role="alert">
                        {g.error}
                      </small>
                    )}
                    {open === g.id && (
                      <div className="gr-batch-edit">
                        <OptionChips o={w.o} kind="categoria" multi={false} label="Categoria" value={g.d.category ? [g.d.category] : []} onChange={(v) => patch(g.id, { d: { ...g.d, category: v[0] ?? null, subcategory: null } })} />
                        {g.d.category && <OptionChips o={w.o} kind="categoria" parent={g.d.category} multi={false} label="Subcategoria" value={g.d.subcategory ? [g.d.subcategory] : []} onChange={(v) => patch(g.id, { d: { ...g.d, subcategory: v[0] ?? null } })} />}
                        <OptionChips o={w.o} kind="cor" label="Cores" value={g.d.colors ?? []} onChange={(v) => patch(g.id, { d: { ...g.d, colors: v } })} />
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setOpen(open === g.id ? null : g.id)}>
                        {open === g.id ? 'Fechar' : 'Editar'}
                      </Button>
                      {g.files.length > 1 && (
                        <Button size="sm" variant="ghost" onClick={() => split(g)}>
                          <Split aria-hidden /> Separar fotos
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" aria-label={`Tirar a peça ${i + 1} da fila`} onClick={() => removeGroup(g)}>
                        <Trash2 aria-hidden />
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        {progress && (
          <p className="text-sm" role="status">
            {progress}
          </p>
        )}
        <div className="gr-dialog-foot">
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            {done ? 'Fechar' : 'Cancelar'}
          </Button>
          <Button disabled={!groups.length || busy} onClick={() => void saveAll()}>
            {busy ? 'Salvando…' : `Salvar ${groups.length} ${groups.length === 1 ? 'peça' : 'peças'}`}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
