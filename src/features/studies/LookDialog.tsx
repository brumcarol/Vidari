import { useMemo, useState } from 'react'
import { Button, Dialog, TextField } from '@/design-system/components'
import { ColorField } from '@/design-system/components/ColorField'
import { usePreference } from '../prefs/usePreference'
import type { StudyData, useStudyActions } from './data'
import { glyphOf, IconPicker } from './StudyIcons'
import type { TreeNode } from './StudyShell'

type Look = { icon?: string; color?: string }

/** As divisórias que não são de tabela nenhuma (as áreas e os níveis dos idiomas) guardam o ícone e a cor aqui. */
export function useLooks() {
  const pref = usePreference<{ looks: Record<string, Look> }>('estudos-divisorias', { looks: {} })
  return { looks: pref.value.looks, setLook: (key: string, l: Look) => pref.save({ looks: { ...pref.value.looks, [key]: l } }) }
}

/** A árvore com o ícone e a cor que ela escolheu para as áreas e os níveis. */
export function useLookedTree(nodes: TreeNode[]) {
  const { looks } = useLooks()
  return useMemo(() => {
    const walk = (ns: TreeNode[]): TreeNode[] => ns.map((n) => ({ ...n, mark: glyphOf(looks[n.key]?.icon) ?? n.mark, color: looks[n.key]?.color ?? n.color, kids: walk(n.kids) }))
    return Object.keys(looks).length ? walk(nodes) : nodes
  }, [nodes, looks])
}

/** Personalizar uma divisória ou um caderno (28/12): o nome, o ícone e a cor. */
export function LookDialog({ node, data, actions, onClose }: { node: Pick<TreeNode, 'key' | 'label'>; data: StudyData; actions: ReturnType<typeof useStudyActions>; onClose: () => void }) {
  const { looks, setLook } = useLooks()
  const topic = node.key.startsWith('t:') ? data.topicById.get(node.key.slice(2)) : undefined
  const group = node.key.startsWith('g:') ? data.groupById.get(node.key.slice(2)) : undefined
  const flagged = group?.meta.flag !== undefined
  const [name, setName] = useState(node.label)
  const [icon, setIcon] = useState<string>((topic ? topic.info.icon : group ? ((flagged ? (group.meta.flag as string) : group.icon) ?? '') : looks[node.key]?.icon) ?? '')
  const [color, setColor] = useState<string | null>((topic ? topic.info.color : group ? group.color : looks[node.key]?.color) ?? null)
  const save = () => {
    const title = name.trim()
    if (topic) {
      const info = { ...topic.info }
      delete info.icon
      delete info.color
      actions.patchTopic(topic.id, { title: title.slice(0, 200) || topic.title, info: { ...info, ...(icon && { icon }), ...(color && { color }) } })
    } else if (group) actions.patchGroup(group.id, { name: title.slice(0, 160) || group.name, color, ...(flagged ? { meta: { ...group.meta, flag: icon } } : { icon: icon || null }) })
    else setLook(node.key, { ...(icon && { icon }), ...(color && { color }) })
    onClose()
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`Personalizar ${node.label}`} accent={color ?? undefined}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="flex items-end gap-3">
          <IconPicker value={icon || undefined} label="Ícone" onPick={(v) => setIcon(v ?? '')}>
            <button type="button" className="es-icon-btn" aria-label={icon ? 'Trocar o ícone' : 'Escolher o ícone'}>
              {glyphOf(icon) ?? <span className="text-muted">＋</span>}
            </button>
          </IconPicker>
          <div className="min-w-0 flex-1">{(topic || group) && <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={160} />}</div>
        </div>
        <ColorField label="Cor" value={color} onChange={setColor} allowNone noneLabel="A cor da divisória" />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit">Salvar</Button>
        </div>
      </form>
    </Dialog>
  )
}
