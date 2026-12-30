import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Download, FileText, FileType2, ImagePlus, LockKeyhole, Plus } from 'lucide-react'
import { FlowAnother, useCreateFlow } from '../common/createFlow'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { LifeDocument } from '@/domain/entities'
import { CENTRAL_COLOR, CENTRAL_PATH, daysTo, DOC_KINDS, docGroups, docState, faltam } from '@/domain/central'
import { dateShort, todayISO } from '@/lib/format'
import { CountChips } from '../common/Toolbar'
import { CentralPage, FavBtn, XBtn } from '../central/kit'
import { LinksBlock } from '../links/LinksPanel'
import { fromB64, unlock, type VaultKeysRecord } from '../vault/crypto'
import { deleteVaultFile, listVaultFiles, openVaultFile, saveVaultFile, vaultFileOwners, type VaultFile } from '../vault/files'
import { getVaultStore } from '../vault/store'
import { accountLabel, checkPassword, PasswordForm, useAttempts } from '../vault/VaultPage'
import { photosToPdf, readDocFile } from './photoPdf'

const EMPTY: never[] = []
/** Documentos (28/12): o que vence, o que tem garantia e onde cada papel está. A foto fica só no Cofre, cifrada. */
export function DocumentsPage() {
  const today = todayISO()
  const { id } = useSearch({ strict: false }) as { id?: string }
  const navigate = useNavigate()
  const q = useCollection('documents')
  const docs = q.data ?? EMPTY
  const [kind, setKind] = useState('todos')
  const [edit, setEdit] = useState<LifeDocument | 'novo' | null>(null)
  const [photo, setPhoto] = useState<LifeDocument | null>(null)
  const [owners, setOwners] = useState<Record<string, number>>({})
  const refresh = useCallback(() => void vaultFileOwners().then(setOwners).catch(() => setOwners({})), [])
  useEffect(refresh, [refresh])
  // o Calendário, a busca e as ligações abrem o documento direto
  const linked = id ? docs.find((d) => d.id === id) : undefined
  const open = edit ?? linked ?? null
  const close = () => (setEdit(null), id && void navigate({ to: CENTRAL_PATH.documento, search: {}, replace: true } as never))
  const own = [...new Set(docs.map((d) => d.kind))].filter((k) => !DOC_KINDS.some(([x]) => x === k))
  const groups = docGroups(docs.filter((d) => kind === 'todos' || d.kind === kind), today)
  return (
    <CentralPage pageKey="documentos" color={CENTRAL_COLOR.documentos}>
      <div className="ce-bar">
        <CountChips label="Tipo" value={kind} onChange={setKind} options={[{ value: 'todos', label: 'Todos', n: docs.length }, ...[...DOC_KINDS, ...own.map((k) => [k, k] as const)].map(([value, label]) => ({ value: value as string, label: label as string, n: docs.filter((d) => d.kind === value).length }))]} />
        <Button onClick={() => setEdit('novo')}>
          <Plus aria-hidden /> Documento
        </Button>
      </div>
      {!groups.length && (
        <div className="ce-pan">
          <p>{q.isLoading ? 'Carregando…' : 'Guarde o nome, o prazo e onde cada papel está. O prazo entra no Calendário, com aviso antes, e a foto fica trancada no Cofre.'}</p>
        </div>
      )}
      {groups.map((g) => (
        <section key={g.key} className="ce-pan" aria-label={g.label}>
          <h3>
            {g.label} <small>{g.items.length}</small>
          </h3>
          <ul className="ce-li ce-doc">
            {g.items.map((d) => {
              const st = docState(d, today)
              const n = owners[d.id] ?? 0
              return (
                <li key={d.id}>
                  <FileText aria-hidden />
                  <button type="button" className="ce-t" aria-label={`Editar ${d.name}`} onClick={() => setEdit(d)}>
                    <b>{d.name}</b>
                    {d.place && <small>{d.place}</small>}
                  </button>
                  <span className="ce-tag" style={{ '--k': st === 'perto' || st === 'vencido' ? '#b8405a' : CENTRAL_COLOR.documentos } as CSSProperties}>
                    {!d.dueOn ? 'não vence' : st === 'vencido' ? `venceu em ${dateShort(d.dueOn, today)}` : st === 'perto' ? `${dateShort(d.dueOn, today)}, ${faltam(daysTo(today, d.dueOn))}` : dateShort(d.dueOn, today)}
                  </span>
                  <button type="button" className="ce-b" aria-label={`Foto de ${d.name} no Cofre`} onClick={() => setPhoto(d)}>
                    <LockKeyhole aria-hidden /> {n ? (n === 1 ? '1 foto no Cofre' : `${n} fotos no Cofre`) : 'Foto no Cofre'}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      <Dialog side open={!!open} onOpenChange={(o) => !o && close()} title={open === 'novo' ? 'Novo documento' : (open?.name ?? 'Documento')} eyebrow="Documentos" accent={CENTRAL_COLOR.documentos}>
        {open && <DocForm key={open === 'novo' ? 'novo' : open.id} d={open === 'novo' ? undefined : open} own={own} onDone={close} />}
      </Dialog>
      <Dialog side open={!!photo} onOpenChange={(o) => !o && (setPhoto(null), refresh())} title={photo?.name ?? 'Foto'} eyebrow="Foto no Cofre" accent={CENTRAL_COLOR.documentos}>
        {photo && <VaultPhotos doc={photo} />}
      </Dialog>
    </CentralPage>
  )
}

function DocForm({ d, own, onDone }: { d?: LifeDocument; own: string[]; onDone: () => void }) {
  const flow = useCreateFlow()
  const insert = useInsert('documents')
  const update = useUpdate('documents')
  const remove = useRemove('documents')
  const [name, setName] = useState(d?.name ?? '')
  const [kind, setKind] = useState(d?.kind ?? 'pessoal')
  const [newKind, setNewKind] = useState('')
  const [place, setPlace] = useState(d?.place ?? '')
  const [dueOn, setDueOn] = useState(d?.dueOn ?? '')
  const [remind, setRemind] = useState(String(d?.remindDays ?? 30))
  const [notes, setNotes] = useState(d?.notes ?? '')
  return (
    <form
      className="ce flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        const data = { name: name.trim(), kind: kind === '+' ? newKind.trim() || 'pessoal' : kind, place: place.trim() || null, dueOn: dueOn || null, remindDays: Number(remind), notes: notes.trim() || null }
        if (d) update.mutate({ id: d.id, patch: data })
        else return flow.after(insert.mutate({ ...data, favorite: false, position: Date.now() }), onDone, 'Documento guardado')
        onDone()
      }}
    >
      {d && (
        <div className="flex justify-end">
          <FavBtn on={d.favorite} name={d.name} onChange={(favorite) => update.mutate({ id: d.id, patch: { favorite } })} />
        </div>
      )}
      <TextField label="Nome" value={name} maxLength={200} autoFocus={!d} required placeholder="Ex.: RG, Garantia da geladeira" onChange={(e) => setName(e.target.value)} />
      <SelectField label="Tipo" value={kind} onChange={(e) => setKind(e.target.value)} options={[...DOC_KINDS.map(([value, label]) => ({ value, label })), ...own.map((k) => ({ value: k, label: k })), { value: '+', label: 'Outro tipo…' }]} />
      {kind === '+' && <TextField label="Nome do tipo" value={newKind} maxLength={40} onChange={(e) => setNewKind(e.target.value)} />}
      <TextField label="Onde está guardado" value={place} maxLength={200} placeholder="Ex.: pasta azul, na gaveta" onChange={(e) => setPlace(e.target.value)} />
      <TextField label="Vence em" type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} hint="Sem data, fica em “Não vence”." />
      {dueOn && <SelectField label="Me avisar antes" value={remind} onChange={(e) => setRemind(e.target.value)} options={[...new Set([0, 7, 15, 30, 60, 90, Number(remind)])].sort((a, b) => a - b).map((n) => ({ value: String(n), label: n ? `${n} dias antes` : 'Só no dia' }))} />}
      <TextArea label="Anotações" rows={3} value={notes} maxLength={8000} onChange={(e) => setNotes(e.target.value)} hint="Não escreva números de documentos ou senhas aqui. Para isso, use o Cofre." />
      {d && <LinksBlock me={{ type: 'documento', id: d.id }} name={d.name} />}
      <div className="flex flex-wrap justify-end gap-2">
        {!d && <FlowAnother flow={flow} />}
        {d && (
          <Button variant="danger" onClick={() => (remove.mutate(d, 'Documento excluído'), onDone())}>
            Excluir
          </Button>
        )}
        <Button variant="secondary" onClick={() => onDone()}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!name.trim()}>
          Salvar
        </Button>
      </div>
    </form>
  )
}

const save = (bytes: Uint8Array, type: string, name: string) => {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'documento'

/** A chave do Cofre só existe enquanto esta janela está aberta: fechou, trancou. */
function VaultPhotos({ doc }: { doc: LifeDocument }) {
  const navigate = useNavigate()
  const [rec, setRec] = useState<VaultKeysRecord | null | undefined>(undefined)
  const [key, setKey] = useState<CryptoKey | null>(null)
  const [files, setFiles] = useState<{ id: string; f: VaultFile }[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sure, setSure] = useState<string | null>(null)
  const tries = useAttempts()
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => void getVaultStore().getKeys().then(setRec).catch((e: Error) => setError(e.message)), [])
  const run = async (job: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await job()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não deu certo. Tente de novo.')
    }
    setBusy(false)
  }
  const load = async (k: CryptoKey) => setFiles(await Promise.all((await listVaultFiles(doc.id)).map(async (r) => ({ id: r.id, f: await openVaultFile(k, r) }))))
  if (rec === undefined) return <p className="m-0">{error ?? 'Abrindo o Cofre…'}</p>
  if (!rec)
    return (
      <div className="flex flex-col gap-3">
        <p className="m-0">A foto fica trancada no Cofre, e ele ainda não foi criado. Crie primeiro e volte aqui.</p>
        <Button onClick={() => void navigate({ to: '/sistema/cofre' } as never)}>Criar o Cofre</Button>
      </div>
    )
  if (!key)
    return (
      <PasswordForm
        label={accountLabel()}
        submit="Abrir"
        busy={busy}
        error={error}
        onSubmit={(pw) => {
          const b = tries.blocked()
          if (b) return setError(b)
          void run(async () => {
            const r = await checkPassword(rec, pw)
            const k = 'key' in r && r.key ? await unlock(rec, pw) : null
            if (!k) {
              tries.fail()
              throw new Error('error' in r && r.error ? r.error : 'Senha incorreta.')
            }
            tries.ok()
            await load(k.data)
            setKey(k.data)
          })
        }}
      >
        <p className="m-0 text-sm">As fotos deste documento ficam cifradas no Cofre. Digite a senha para ver ou guardar.</p>
      </PasswordForm>
    )
  const pdf = () => run(async () => save(await photosToPdf(doc.name, files.map((x) => x.f)), 'application/pdf', `${slug(doc.name)}.pdf`))
  const pages = files.length === 1 ? 'a foto' : `as ${files.length} fotos`
  return (
    <div className="ce flex flex-col gap-3">
      {files.map(({ id, f }, i) => (
        <figure key={id} className="m-0 flex flex-col gap-1.5">
          {f.type === 'image/jpeg' ? <img src={`data:image/jpeg;base64,${f.data}`} alt={`${doc.name}, foto ${i + 1}`} style={{ width: '100%', borderRadius: 14 }} /> : <p className="m-0 flex items-center gap-2"><FileType2 aria-hidden /> {f.name}</p>}
          <figcaption className="flex items-center justify-end gap-2">
            {sure === id ? (
              <>
                <span className="ce-sm">Apagar de vez?</span>
                <button type="button" className="ce-b" onClick={() => void run(async () => (await deleteVaultFile(id), setFiles((x) => x.filter((y) => y.id !== id)), setSure(null)))}>
                  Apagar
                </button>
                <button type="button" className="ce-b" onClick={() => setSure(null)}>
                  Não
                </button>
              </>
            ) : (
              <>
                <button type="button" className="ce-b" onClick={() => save(fromB64(f.data), f.type, f.type === 'image/jpeg' ? `${slug(doc.name)}-${i + 1}.jpg` : f.name)}>
                  <Download aria-hidden /> Baixar
                </button>
                <XBtn label={`Apagar a foto ${i + 1}`} onClick={() => setSure(id)} />
              </>
            )}
          </figcaption>
        </figure>
      ))}
      {!files.length && <p className="m-0 text-sm text-muted">Nenhuma foto ainda. Pode mandar a frente e o verso.</p>}
      {error && (
        <p className="m-0 text-sm text-[color:var(--v-status-atrasado)]" role="alert">
          {error}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*,application/pdf"
        multiple
        hidden
        aria-label="Enviar foto do documento"
        onChange={(e) => {
          const picked = [...(e.target.files ?? [])]
          e.target.value = ''
          void run(async () => {
            for (const p of picked) await saveVaultFile(key, doc.id, await readDocFile(p))
            await load(key)
            if (picked.length) toast({ message: 'Guardado no Cofre, trancado com a sua senha.' })
          })
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => input.current?.click()}>
          <ImagePlus aria-hidden /> {busy ? 'Um instante…' : 'Guardar foto'}
        </Button>
        {files.length > 0 && (
          <Button variant="secondary" disabled={busy} onClick={() => void pdf()}>
            <FileType2 aria-hidden /> Transformar {pages} em PDF
          </Button>
        )}
      </div>
      <p className="m-0 text-xs text-muted">O que você baixar sai do Cofre sem senha. Guarde num lugar só seu.</p>
    </div>
  )
}
