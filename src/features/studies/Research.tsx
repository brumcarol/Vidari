import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Check, ExternalLink, NotebookPen, Plus, Search, Trash2, X } from 'lucide-react'
import { Button, Checkbox, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useInsert, useRemove } from '@/data/hooks'
import type { StudyTopic } from '@/domain/entities'
import { addNames, isResearch, namesInfo, openResearch, RESEARCH_KINDS, RESEARCH_STATES, researchLabel, researchLink, researchNames, researchState, waitingLabel } from '@/domain/research'
import { cn } from '@/lib/cn'
import { matchesQuery } from '@/lib/search'
import { BlockIcon } from '../common/Blocks'
import { SearchBox } from '../common/SearchBox'
import { CountChips } from '../common/Toolbar'
import { useArtists } from '../music/useMusicData'
import type { StudyActions, StudyData } from './data'

/** Estudos › Curiosidades › Quero pesquisar (29/12, prévia aprovada): guardar rápido o que viu por aí e voltar depois para descobrir. */
export function ResearchTab({ data, actions, openId, onOpen }: { data: StudyData; actions: StudyActions; openId?: string; onOpen: (id: string) => void }) {
  const [show, setShow] = useState<'abertas' | 'feitas'>('abertas')
  const [q, setQ] = useState('')
  const detail = useRef<HTMLDivElement>(null)
  // no celular o assunto abre embaixo da lista: vai até ele
  const pick = (id: string) => {
    onOpen(id)
    if (window.matchMedia('(max-width: 640px)').matches) setTimeout(() => detail.current?.scrollIntoView({ block: 'start' }), 60)
  }
  const mine = data.topics.filter(isResearch)
  const open = openResearch(mine)
  const done = mine.filter((t) => researchState(t) === 'concluido').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const list = (show === 'abertas' ? open : done).filter((t) => !q.trim() || matchesQuery([t.title, t.info.assunto, ...researchNames(t).map((n) => n.n)].filter(Boolean).join(' '), q))
  const cur = mine.find((t) => t.id === openId) ?? list[0]
  return (
    <div className="qp">
      <div className="qp-col">
        <ResearchForm actions={actions} onCreated={(id) => (setShow('abertas'), setQ(''), pick(id))} />
        {mine.length > 0 && (
          <div className="qp-bar">
            <CountChips label="Mostrar" value={show} onChange={setShow} options={[{ value: 'abertas', label: 'Para pesquisar', n: open.length }, { value: 'feitas', label: 'Já pesquisei', n: done.length }]} />
            {mine.length > 5 && <SearchBox label="Buscar no Quero pesquisar" value={q} onChange={setQ} />}
          </div>
        )}
        {list.length > 0 ? (
          <ul className="qp-list" aria-label="Assuntos">
            {list.map((t) => {
              const names = researchNames(t)
              return (
                <li key={t.id}>
                  <button type="button" aria-pressed={cur?.id === t.id} onClick={() => pick(t.id)}>
                    <b>{t.title}</b>
                    <small>{[t.info.assunto, researchLabel(t), names.length ? `${names.filter((n) => n.ok).length} de ${names.length} vistos` : null, show === 'abertas' ? waitingLabel(t.createdAt) : null].filter(Boolean).join(' · ')}</small>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="item-empty">{q.trim() ? 'Nada com esse nome.' : show === 'feitas' ? 'O que você marcar como “Já pesquisei” fica guardado aqui.' : 'Nada para pesquisar agora. Viu alguma coisa interessante? Escreva ali em cima.'}</p>
        )}
      </div>
      <div ref={detail} className="min-w-0 scroll-mt-16">{cur && <ResearchDetail key={cur.id} t={cur} data={data} actions={actions} />}</div>
    </div>
  )
}

function ResearchForm({ actions, onCreated }: { actions: StudyActions; onCreated: (id: string) => void }) {
  const [title, setTitle] = useState('')
  const [link, setLink] = useState('')
  const [kind, setKind] = useState<string>(RESEARCH_KINDS[0])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const url = link.trim()
    const id = actions.addTopic({ area: 'curiosidades', title, info: { pesquisa: '1', assunto: kind, ...(url ? { link: (/^https?:\/\//i.test(url) || !/^\S+\.\S+$/.test(url) ? url : `https://${url}`).slice(0, 2000) } : {}) } })
    setTitle('')
    setLink('')
    toast({ message: 'Guardado em Quero pesquisar. Também aparece em Estudos e na página inicial.' })
    onCreated(id)
  }
  return (
    <form className="card qp-form" aria-label="Guardar para pesquisar" onSubmit={submit}>
      <TextField label="O que você quer pesquisar?" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="ex.: cantoras de blues" />
      <TextField label="Onde você viu (se quiser)" value={link} maxLength={2000} onChange={(e) => setLink(e.target.value)} placeholder="link do TikTok, YouTube…" />
      <CountChips label="Assunto" value={kind} onChange={setKind} options={RESEARCH_KINDS.map((k) => ({ value: k as string, label: k }))} />
      <Button type="submit" className="justify-self-start" disabled={!title.trim()}>
        Guardar
      </Button>
    </form>
  )
}

/** Um assunto: em que pé está, os nomes para ver um por um, o link e o caderno. */
export function ResearchDetail({ t, data, actions, inPage }: { t: StudyTopic; data: StudyData; actions: StudyActions; /** dentro da página do tópico: sem o título, o status e o caderno, que já estão lá */ inPage?: boolean }) {
  const navigate = useNavigate()
  const remove = useRemove('study_topics')
  const artists = useArtists()
  const insertArtist = useInsert('music_artists')
  const [more, setMore] = useState('')
  const names = researchNames(t)
  const url = researchLink(t)
  const plain = data.noteOf.get(t.id)?.plain?.trim()
  const music = t.info.assunto === 'Música'
  const save = (list: ReturnType<typeof researchNames>) => actions.patchTopic(t.id, { info: { ...t.info, nomes: namesInfo(list) } })
  const isArtist = (n: string) => artists.some((a) => a.name.trim().toLowerCase() === n.trim().toLowerCase())
  const toArtists = (name: string) => {
    insertArtist.mutate({ name, kind: null, photo: null, genreIds: [], members: [], shows: [], favorite: false, position: Date.now() })
    toast({ message: `${name} entrou em Artistas.` })
  }
  return (
    <section className={cn(!inPage && 'card', 'qp-one')} aria-label={inPage ? 'Quero pesquisar' : t.title}>
      {!inPage && (
        <>
          <h2>{t.title}</h2>
          <div className="qp-st" role="group" aria-label="Em que pé está">
            {RESEARCH_STATES.map((s) => (
              <button key={s.value} type="button" className="chip" aria-pressed={researchState(t) === s.value} onClick={() => actions.setStatus(t, s.value)}>
                {s.label}
              </button>
            ))}
          </div>
        </>
      )}
      {t.info.link &&
        (url ? (
          <a className="qp-link" href={url} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden /> Abrir onde eu vi
          </a>
        ) : (
          <p className="m-0 text-sm text-muted">Visto em: {t.info.link}</p>
        ))}
      <h3>Para ver um por um</h3>
      {names.length > 0 && (
        <ul className="qp-names" aria-label="Nomes para ver">
          {names.map((x, i) => (
            <li key={x.n} className={cn(x.ok && 'is-ok')}>
              <Checkbox checked={x.ok} onChange={(ok) => save(names.map((y, j) => (j === i ? { ...y, ok } : y)))} label={`Já vi: ${x.n}`} />
              <span>{x.n}</span>
              {music &&
                (isArtist(x.n) ? (
                  <small>
                    <Check aria-hidden /> em Artistas
                  </small>
                ) : (
                  <button type="button" className="qp-art" onClick={() => toArtists(x.n)} aria-label={`Pôr ${x.n} em Artistas`}>
                    <Plus aria-hidden /> Artistas
                  </button>
                ))}
              <button type="button" className="icon-btn icon-btn-sm" onClick={() => save(names.filter((_, j) => j !== i))} aria-label={`Tirar ${x.n}`}>
                <X aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="qp-add"
        onSubmit={(e) => {
          e.preventDefault()
          if (!more.trim()) return
          save(addNames(names, more))
          setMore('')
        }}
      >
        <input className="input" value={more} maxLength={2000} onChange={(e) => setMore(e.target.value)} placeholder="Um nome, ou vários separados por vírgula" aria-label="Mais um nome" />
        <Button type="submit" size="sm" variant="secondary" disabled={!more.trim()}>
          Pôr
        </Button>
      </form>
      {!inPage && (
        <>
          <div className="qp-note">
            <h3>O que descobri</h3>
            <p>{plain ? `${plain.slice(0, 280)}${plain.length > 280 ? '…' : ''}` : 'Escreva, cole fotos e vídeos no caderno deste assunto.'}</p>
            <Button size="sm" onClick={() => navigate({ to: '/pilares/estudos/caderno/$id', params: { id: t.id } } as never)}>
              <NotebookPen aria-hidden /> Abrir o caderno
            </Button>
          </div>
          <Button size="sm" variant="ghost" className="justify-self-start" onClick={() => remove.mutate(t, `${t.title} foi para a Lixeira`)}>
            <Trash2 aria-hidden /> Excluir
          </Button>
        </>
      )}
    </section>
  )
}

/** O bloco da principal de Estudos: o que está esperando, com o mais antigo na frente. */
export function ResearchCard({ data }: { data: StudyData }) {
  const list = openResearch(data.topics)
  return (
    <section className="card" aria-label="Quero pesquisar">
      <div className="esh-head">
        <BlockIcon icon={Search} color="#a8641c" />
        <h2>Quero pesquisar</h2>
        <Link to={'/pilares/estudos/curiosidades' as never} search={{ v: 'pesquisar' } as never} className="esh-link">
          Ver tudo
        </Link>
      </div>
      {list.length ? (
        <ul className="qp-mini">
          {list.slice(0, 5).map((t) => (
            <li key={t.id}>
              <Link to={'/pilares/estudos/curiosidades' as never} search={{ v: 'pesquisar', t: t.id } as never}>
                <b>{t.title}</b>
                <small>{researchState(t) === 'em_andamento' ? 'pesquisando' : waitingLabel(t.createdAt)}</small>
              </Link>
            </li>
          ))}
          {list.length > 5 && <li className="text-sm text-muted">e mais {list.length - 5}</li>}
        </ul>
      ) : (
        <p className="item-empty">Viu alguma coisa interessante? Guarde aqui para descobrir depois.</p>
      )}
    </section>
  )
}
