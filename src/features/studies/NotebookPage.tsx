import { useCallback } from 'react'
import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { STUDY_COLOR, topicPath } from '@/domain/studies'
import { useOpenFullItem } from '../item/useOpenItem'
import { useGoBack } from '../item/ItemShell'
import { useStudyActions, useStudyData } from './data'
import { TopicNotebook } from './TopicPage'
import { groupGlyph, topicGlyph } from './StudyIcons'

type NotebookSearch = { p?: string }

/**
 * /pilares/estudos/caderno/<tópico>: o caderno numa página grande, como no Notion (21/12).
 * A árvore das páginas e subpáginas fica do lado; a página aberta vai para o endereço (?p=), para voltar nela.
 */
export function NotebookRoutePage() {
  const { id } = useParams({ strict: false }) as { id: string }
  const search = useSearch({ strict: false }) as NotebookSearch
  const navigate = useNavigate()
  const openFull = useOpenFullItem()
  const data = useStudyData()
  const actions = useStudyActions()
  const t = data.topicById.get(id)
  const onPageChange = useCallback((p: string) => navigate({ to: '/pilares/estudos/caderno/$id', params: { id }, search: { p }, replace: true } as never), [navigate, id])
  // 22/12: voltar é voltar mesmo (antes abria a página do tópico de novo, e o Voltar dela caía aqui outra vez)
  const goBack = useGoBack(() => openFull('estudo', id))
  if (!t) return <p className="nbp-status">{data.loading ? 'Abrindo o caderno…' : 'Este caderno não existe mais. Pode ter ido para a Lixeira (em Sistema).'}</p>
  const group = t.groupId ? data.groupById.get(t.groupId) : undefined
  const parentGroup = group?.parentId ? data.groupById.get(group.parentId) : undefined
  const color = t.kind === 'pais' ? (t.info.c1 ?? group?.color ?? STUDY_COLOR) : (parentGroup?.color ?? group?.color ?? STUDY_COLOR)
  const path = topicPath(t, data.groups, data.topics)
  const icon = topicGlyph(t) ?? ((group ?? parentGroup) && groupGlyph((group ?? parentGroup)!, 'continent-shape is-hero')) ?? '📘'
  const subs = data.topics.filter((x) => x.parentId === t.id && !x.deletedAt).sort((a, b) => a.position - b.position)
  return (
    <div className="nbp-wrap">
      <button type="button" className="es-back self-start" onClick={goBack}>
        <ArrowLeft className="h-4 w-4" aria-hidden /> Voltar para {t.title}
      </button>
      <TopicNotebook
        key={t.id}
        t={t}
        data={data}
        actions={actions}
        color={color}
        path={path}
        layout="page"
        info={{
          icon,
          crumbs: (
            <>
              {path.map((c) => c.label).join(' › ')}
              <span aria-hidden> › </span>
              <button type="button" className="es-link" onClick={() => openFull('estudo', t.id)}>
                {t.title}
              </button>
            </>
          ),
          subs: subs.map((s) => ({ id: s.id, title: s.title })),
          openSub: (sid) => navigate({ to: '/pilares/estudos/caderno/$id', params: { id: sid } } as never),
          startPage: search.p,
          onPageChange,
        }}
      />
    </div>
  )
}
