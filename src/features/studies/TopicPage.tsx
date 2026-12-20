import { useEffect, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, CalendarPlus, Check, ExternalLink, FileText, Maximize2, Minimize2, Paperclip, Plus, Star, Trash2, Upload } from 'lucide-react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useAutosave } from '@/data/useAutosave'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import { MediaError, uploadFile, useFileUrl } from '@/data/media'
import { STUDY_MATERIAL_KINDS, type StudyMaterial, type StudyMaterialKind, type StudyTopic } from '@/domain/entities'
import { COUNTRY_INFO } from '@/domain/studies-catalog'
import { AREA_LABELS, AREA_PATHS, lastUpdate, newBlockId, STATUS_LABELS, STUDY_COLOR, topicPath } from '@/domain/studies'
import { cn } from '@/lib/cn'
import { LinksPanel } from '../links/LinksPanel'
import { Empty, ItemBadge, ItemBody, ItemHero, ItemPage, Panel, useGoBack } from '../item/ItemShell'
import { useInPeek } from '../item/peek'
import { useOpenFullItem } from '../item/useOpenItem'
import { NoteEditor } from './NoteEditor'
import { useStudyActions, useStudyData, useStudyNote, type StudyActions, type StudyData } from './data'
import { MARKERS, MarkBox, MATERIAL_ICONS, MATERIAL_LABELS, StatusSelect, updatedLabel } from './parts'
import { StudySessionDialog } from './StudyCalendar'

/** A página de um tópico (ou país): o próprio caderno, com status, marcadores, datas, materiais, Biblioteca e subtópicos. */
export function StudyTopicPage({ id }: { id: string }) {
  const navigate = useNavigate()
  const data = useStudyData()
  const actions = useStudyActions()
  const t = data.topicById.get(id)
  const goBack = useGoBack(() => navigate({ to: t ? AREA_PATHS[t.area] : '/pilares/estudos' } as never))
  if (!t)
    return (
      <ItemPage color={STUDY_COLOR} label="Não encontrado">
        <ItemHero back={{ label: 'Voltar', onClick: goBack }} kind="Estudo" title={data.loading ? 'Carregando…' : 'Não encontrado'} subtitle={data.loading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Sistema.'} />
      </ItemPage>
    )
  return <TopicView key={t.id} t={t} data={data} actions={actions} goBack={goBack} />
}

function TopicView({ t, data, actions, goBack }: { t: StudyTopic; data: StudyData; actions: StudyActions; goBack: () => void }) {
  const navigate = useNavigate()
  const openFull = useOpenFullItem()
  const peek = useInPeek()
  const remove = useRemove('study_topics')
  const note = data.noteOf.get(t.id)
  const [blocks, setBlocks] = useStudyNote(t, note)
  const [session, setSession] = useState(false)
  const [subDlg, setSubDlg] = useState(false)
  const [full, setFull] = useState(false)
  useEffect(() => {
    if (!full) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false)
    window.addEventListener('keydown', onKey)
    document.body.classList.add('es-full-open')
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.classList.remove('es-full-open')
    }
  }, [full])
  const group = t.groupId ? data.groupById.get(t.groupId) : undefined
  const parentGroup = group?.parentId ? data.groupById.get(group.parentId) : undefined
  const color = t.kind === 'pais' ? (t.info.c1 ?? group?.color ?? STUDY_COLOR) : (parentGroup?.color ?? group?.color ?? STUDY_COLOR)
  const path = topicPath(t, data.groups, data.topics)
  const subs = data.topics.filter((x) => x.parentId === t.id)
  const isCountry = t.kind === 'pais'
  const sections = blocks.filter((b) => (b.type === 'h1' || b.type === 'h2') && b.text.trim())

  const createSub = (title: string) => {
    const pos = subs.reduce((m, x) => Math.max(m, x.position), -1) + 1
    return actions.addTopic({ area: t.area, title, groupId: t.groupId ?? null, parentId: t.id, level: t.level ?? null, position: pos })
  }

  const crumbs = (
    <nav className="es-crumbs" aria-label="Onde está este tópico">
      {path.map((c, i) => (
        <span key={i}>
          {i > 0 && <span aria-hidden> › </span>}
          {c.area ? (
            <Link to={AREA_PATHS[c.area] as never}>{c.label}</Link>
          ) : c.groupId ? (
            <Link to={AREA_PATHS[t.area] as never} search={{ g: data.groupById.get(c.groupId)?.parentId ?? c.groupId } as never}>
              {c.label}
            </Link>
          ) : c.topicId ? (
            <button type="button" className="es-link" onClick={() => openFull('estudo', c.topicId!)}>
              {c.label}
            </button>
          ) : (
            <span>{c.label}</span>
          )}
        </span>
      ))}
    </nav>
  )

  return (
    <ItemPage color={color} label={`${isCountry ? 'País' : 'Tópico'}: ${t.title}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: goBack }}
        kind={crumbs}
        title={t.title}
        subtitle={t.description ?? undefined}
        media={<ItemBadge>{isCountry ? <span className="text-4xl">{t.info.flag}</span> : (group?.icon ?? (parentGroup?.meta.flag as string) ?? '📘')}</ItemBadge>}
        facts={[
          { k: 'Início', v: t.startedOn ? updatedLabel(t.startedOn) : '—' },
          { k: 'Atualizado', v: updatedLabel(lastUpdate(t, note)) },
          { k: 'Conclusão', v: t.completedOn ? updatedLabel(t.completedOn) : '—' },
        ]}
        peekInfo={{
          caps: <span className="cap">{STATUS_LABELS[t.status]}</span>,
          facts: [
            { k: 'Início', v: t.startedOn ? updatedLabel(t.startedOn) : null },
            { k: 'Atualizado', v: updatedLabel(lastUpdate(t, note)) },
          ],
          text: t.objective,
        }}
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => setSession(true)}>
              <CalendarPlus /> Sessão de estudo
            </Button>
            <Button size="sm" variant="ghost" aria-pressed={t.favorite} onClick={() => actions.toggle(t, 'favorite')}>
              <Star className={cn(t.favorite && 'fill-current')} /> {t.favorite ? 'Favorito' : 'Favoritar'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                remove.mutate(t, isCountry ? 'País excluído' : 'Tópico excluído')
                if (!peek) goBack()
              }}
            >
              <Trash2 /> Excluir
            </Button>
          </>
        }
      >
        <div className="es-hero-bar">
          <StatusSelect topic={t} actions={actions} />
          {MARKERS.map((m) => (
            <MarkBox key={m.key} topic={t} k={m.key} actions={actions} />
          ))}
        </div>
      </ItemHero>
      <ItemBody
        main={
          <>
            <AboutPanel t={t} actions={actions} />
            {isCountry && <CountryInfo t={t} actions={actions} continent={group?.name ?? ''} />}
            <Panel title="Caderno" className={cn('es-notebook', full && 'is-full')}>
              <div className="es-sections" role="group" aria-label="Seções do caderno">
                {sections.map((s) => (
                  <button key={s.id} type="button" className="es-chip" onClick={() => document.querySelector(`[data-block="${s.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
                    {s.text}
                  </button>
                ))}
                <button type="button" className="es-chip is-add" onClick={() => setBlocks([...blocks, { id: newBlockId(), type: 'h2', text: 'Nova seção' }, { id: newBlockId(), type: 'p', text: '' }])}>
                  <Plus className="h-3.5 w-3.5" /> Seção
                </button>
                <button type="button" className="es-chip es-full-btn" aria-pressed={full} onClick={() => setFull(!full)}>
                  {full ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />} {full ? 'Sair da tela cheia' : 'Tela cheia'}
                </button>
              </div>
              <NoteEditor
                blocks={blocks}
                onChange={setBlocks}
                label={`Caderno de ${t.title}`}
                onCreatePage={async () => {
                  const title = 'Nova página'
                  const sid = createSub(title)
                  return { id: sid, title }
                }}
                pageTitle={(pid) => data.topicById.get(pid)?.title ?? null}
                onOpenPage={(pid) => openFull('estudo', pid)}
              />
            </Panel>
            <Materials t={t} data={data} />
            <Panel title="Subtópicos">
              {subs.length === 0 ? (
                <Empty>Cada subtópico é uma página igual a esta, dentro deste tópico.</Empty>
              ) : (
                <ul className="es-subs">
                  {subs.map((s, i) => (
                    <li key={s.id} className="es-sub">
                      <button type="button" className="es-link flex-1 text-left" onClick={() => openFull('estudo', s.id)}>
                        <FileText className="mr-1 inline h-4 w-4" aria-hidden />
                        {s.title}
                      </button>
                      <span className="text-xs text-muted">{STATUS_LABELS[s.status]}</span>
                      <button type="button" className="icon-btn icon-btn-sm" disabled={i === 0} aria-label={`Subir ${s.title}`} onClick={() => swap(actions, subs, i, i - 1)}>
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button type="button" className="icon-btn icon-btn-sm" disabled={i === subs.length - 1} aria-label={`Descer ${s.title}`} onClick={() => swap(actions, subs, i, i + 1)}>
                        <ArrowDown className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <Button size="sm" variant="secondary" className="self-start" onClick={() => setSubDlg(true)}>
                <Plus /> Subtópico
              </Button>
            </Panel>
          </>
        }
        side={
          <>
            <Panel title="Datas">
              <DateRow label="Início" value={t.startedOn ?? ''} onChange={(v) => actions.patchTopic(t.id, { startedOn: v || null })} />
              <p className="m-0 text-sm">
                <span className="text-muted">Última atualização:</span> {updatedLabel(lastUpdate(t, note))}
              </p>
              <DateRow label="Conclusão" value={t.completedOn ?? ''} onChange={(v) => actions.patchTopic(t.id, { completedOn: v || null })} />
            </Panel>
            <Panel title="Da Biblioteca e ligações">
              <p className="m-0 text-xs text-muted">Livros, filmes, séries e músicas que você já tem no app: ligue aqui e eles aparecem também na Biblioteca de Estudos (sem cópia).</p>
              <LinksPanel me={{ type: 'estudo', id: t.id }} name={`“${t.title}”`} />
            </Panel>
            {t.parentId && (
              <Panel title="Dentro de">
                <button type="button" className="es-link" onClick={() => openFull('estudo', t.parentId!)}>
                  {data.topicById.get(t.parentId)?.title ?? 'tópico excluído'}
                </button>
              </Panel>
            )}
            <Panel title="Área">
              <Button size="sm" variant="ghost" className="self-start" onClick={() => navigate({ to: AREA_PATHS[t.area] } as never)}>
                {AREA_LABELS[t.area]} ›
              </Button>
            </Panel>
          </>
        }
      />
      <StudySessionDialog open={session} onOpenChange={setSession} event={null} draft={{ topicId: t.id }} />
      <SubDialog open={subDlg} onOpenChange={setSubDlg} onCreate={(title) => openFull('estudo', createSub(title))} />
    </ItemPage>
  )
}

function swap(actions: StudyActions, list: StudyTopic[], i: number, j: number) {
  const a = list[i]
  const b = list[j]
  if (!a || !b) return
  const pa = a.position === b.position ? i : a.position
  const pb = a.position === b.position ? j : b.position
  actions.patchTopic(a.id, { position: pb })
  actions.patchTopic(b.id, { position: pa })
}

function DateRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="es-date">
      <span className="text-muted">{label}</span>
      <input type="date" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
    </label>
  )
}

/** Nome, descrição e objetivo (salvam sozinhos). */
function AboutPanel({ t, actions }: { t: StudyTopic; actions: StudyActions }) {
  const [title, setTitle, flushTitle] = useAutosave(t.title, (v) => v.trim() && actions.patchTopic(t.id, { title: v.trim().slice(0, 200) }))
  const [desc, setDesc] = useAutosave(t.description ?? '', (v) => actions.patchTopic(t.id, { description: v.trim() ? v.slice(0, 4000) : null }))
  const [obj, setObj] = useAutosave(t.objective ?? '', (v) => actions.patchTopic(t.id, { objective: v.trim() ? v.slice(0, 4000) : null }))
  return (
    <Panel title="Sobre">
      <div className="es-about">
        <TextField label="Nome" value={title} onChange={(e) => setTitle(e.target.value)} onBlur={flushTitle} maxLength={200} />
        <TextArea label="Descrição" value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} placeholder="Do que se trata" />
        <TextArea label="Objetivo" value={obj} onChange={(e) => setObj(e.target.value)} rows={2} placeholder="O que você quer aprender aqui" />
      </div>
    </Panel>
  )
}

/** As informações do país (começam vazias: ela preenche). */
function CountryInfo({ t, actions, continent }: { t: StudyTopic; actions: StudyActions; continent: string }) {
  const [info, setInfo] = useAutosave<Record<string, string>>(t.info, (v) => actions.patchTopic(t.id, { info: v }))
  return (
    <Panel title="Informações do país">
      <div className="es-info">
        {COUNTRY_INFO.map((f) => (
          <TextField key={f.key} label={f.label} value={info[f.key] ?? ''} placeholder={f.key === 'localizacao' ? continent : ''} onChange={(e) => setInfo({ ...info, [f.key]: e.target.value.slice(0, 300) })} />
        ))}
        <TextField label="Bandeira (emoji)" value={info.flag ?? ''} onChange={(e) => setInfo({ ...info, flag: e.target.value.slice(0, 20) })} />
      </div>
    </Panel>
  )
}

/* ---------- Materiais ---------- */

function Materials({ t, data }: { t: StudyTopic; data: StudyData }) {
  const list = data.materials.filter((m) => m.topicId === t.id)
  const update = useUpdate('study_materials')
  const remove = useRemove('study_materials')
  const [dlg, setDlg] = useState<StudyMaterial | 'new' | null>(null)
  return (
    <Panel title="Materiais">
      {list.length === 0 ? (
        <Empty>Vídeos, playlists, aulas, documentários, links, PDFs e apostilas deste tópico. Livros, filmes, séries e músicas entram por “Da Biblioteca”.</Empty>
      ) : (
        <ul className="es-mats">
          {list.map((m) => (
            <li key={m.id} className={cn('es-mat', m.done && 'is-done')}>
              <button type="button" className="icon-btn icon-btn-sm" aria-pressed={m.done} aria-label={m.done ? `Desmarcar ${m.title}` : `Marcar ${m.title} como visto`} onClick={() => update.mutate({ id: m.id, patch: { done: !m.done } })}>
                {m.done ? <Check className="h-4 w-4" /> : <span aria-hidden>{MATERIAL_ICONS[m.kind]}</span>}
              </button>
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setDlg(m)}>
                <b className="block truncate">{m.title}</b>
                <small className="text-muted">
                  {MATERIAL_LABELS[m.kind]}
                  {m.notes ? ` · ${m.notes}` : ''}
                </small>
              </button>
              <MaterialOpen m={m} />
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Excluir ${m.title}`} onClick={() => remove.mutate(m, 'Material excluído')}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button size="sm" variant="secondary" className="self-start" onClick={() => setDlg('new')}>
        <Plus /> Material
      </Button>
      <Dialog open={!!dlg} onOpenChange={(o) => !o && setDlg(null)} title={dlg === 'new' ? 'Novo material' : 'Editar material'} accent={STUDY_COLOR}>
        {dlg && <MaterialForm key={dlg === 'new' ? 'new' : dlg.id} t={t} m={dlg === 'new' ? null : dlg} position={list.length} onDone={() => setDlg(null)} />}
      </Dialog>
    </Panel>
  )
}

function MaterialOpen({ m }: { m: StudyMaterial }) {
  const fileUrl = useFileUrl(m.file)
  const href = m.url || fileUrl
  if (!href) return null
  return (
    <a className="icon-btn icon-btn-sm" href={href} target="_blank" rel="noreferrer" aria-label={`Abrir ${m.title}`}>
      {m.file && !m.url ? <Paperclip className="h-4 w-4" /> : <ExternalLink className="h-4 w-4" />}
    </a>
  )
}

function MaterialForm({ t, m, position, onDone }: { t: StudyTopic; m: StudyMaterial | null; position: number; onDone: () => void }) {
  const insert = useInsert('study_materials')
  const update = useUpdate('study_materials')
  const [kind, setKind] = useState<StudyMaterialKind>(m?.kind ?? 'video')
  const [title, setTitle] = useState(m?.title ?? '')
  const [url, setUrl] = useState(m?.url ?? '')
  const [file, setFile] = useState<string | null>(m?.file ?? null)
  const [notes, setNotes] = useState(m?.notes ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const name = title.trim() || url.trim()
    if (!name) return setErr('Escreva o nome ou cole o link.')
    if (url.trim() && !/^https?:\/\//i.test(url.trim())) return setErr('O link precisa começar com http:// ou https://')
    const rec = { kind, title: name.slice(0, 300), url: url.trim() || null, file, notes: notes.trim() || null }
    if (m) update.mutate({ id: m.id, patch: rec })
    else insert.mutate({ ...rec, topicId: t.id, done: false, position } as never)
    onDone()
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <SelectField label="Tipo" value={kind} onChange={(e) => setKind(e.target.value as StudyMaterialKind)} options={STUDY_MATERIAL_KINDS.map((k) => ({ value: k, label: `${MATERIAL_ICONS[k]} ${MATERIAL_LABELS[k]}` }))} />
      <TextField label="Nome" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} />
      <TextField label="Link (YouTube, site, aula…)" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="https://" />
      <div className="flex flex-wrap items-center gap-2">
        <label className={cn('btn-file', busy && 'opacity-60')}>
          <Upload className="h-4 w-4" aria-hidden /> {file ? 'Trocar o arquivo' : 'Enviar PDF ou arquivo'}
          <input
            type="file"
            accept="application/pdf,image/*,video/*"
            className="sr-only"
            disabled={busy}
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              setBusy(true)
              try {
                const r = await uploadFile(f, 'estudos')
                setFile(r.ref)
                if (!title.trim()) setTitle(f.name.replace(/\.\w+$/, ''))
                if (r.kind === 'pdf' && kind === 'video') setKind('pdf')
              } catch (x) {
                toast({ message: x instanceof MediaError ? x.message : 'Não deu para enviar o arquivo.', tone: 'error' })
              } finally {
                setBusy(false)
              }
            }}
          />
        </label>
        {file && (
          <button type="button" className="chip chip-sm" onClick={() => setFile(null)}>
            Tirar o arquivo
          </button>
        )}
        {busy && <span className="text-xs text-muted">Enviando…</span>}
      </div>
      <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      {err && <p className="m-0 text-sm text-[color:var(--v-status-atrasado)]">{err}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={busy}>
          Salvar
        </Button>
      </div>
    </form>
  )
}

function SubDialog({ open, onOpenChange, onCreate }: { open: boolean; onOpenChange: (o: boolean) => void; onCreate: (title: string) => void }) {
  const [title, setTitle] = useState('')
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Novo subtópico" accent={STUDY_COLOR}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!title.trim()) return
          onCreate(title.trim())
          setTitle('')
          onOpenChange(false)
        }}
      >
        <TextField label="Nome do subtópico" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus maxLength={200} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit">
            <Plus /> Criar e abrir
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

