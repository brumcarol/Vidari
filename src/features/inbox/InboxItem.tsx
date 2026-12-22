import { useState } from 'react'
import { Check, FolderInput, Inbox, Pencil, Trash2 } from 'lucide-react'
import { useRemove, useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import type { Task } from '@/domain/entities'
import { pillarVar } from '@/domain/pillars'
import { nowISO } from '@/lib/id'
import { todayISO } from '@/lib/format'
import { PillarChip } from '../common/EditChips'
import { Empty, ItemBadge, ItemHero, ItemPage, Panel } from '../item/ItemShell'
import { useInPeek, useInSide, usePeek } from '../item/peek'
import { capturedLabel, daysBetween } from './captured'
import { EditDialog } from './EditDialog'
import { capturedOn, isStale } from './inbox'
import { OrganizeDialog } from './OrganizeDialog'

/** Uma captura da Caixa de entrada aberta (22/12): o que ela anotou e para onde vai. Ainda não é tarefa: sem prazo, sem “Ver o dia”. */
export function InboxItem({ item, onBack: goBack }: { item: Task; onBack: () => void }) {
  const update = useUpdate('tasks')
  const remove = useRemove('tasks')
  const [organizing, setOrganizing] = useState(false)
  const [editing, setEditing] = useState(false)
  // na página pequena e na lateral, sair é fechar; na página grande, é voltar
  const small = [useInPeek(), useInSide()].some(Boolean)
  const close = usePeek((s) => s.close)
  const onBack = small ? close : goBack
  const today = todayISO()
  const stale = isStale(item, today)
  const resolve = () => {
    update.mutate({ id: item.id, patch: { status: 'concluido', completedAt: nowISO() } })
    toast({ message: 'Marcado como resolvido.', action: { label: 'Desfazer', onClick: () => update.mutate({ id: item.id, patch: { status: item.status, completedAt: null } }) } })
    onBack()
  }
  return (
    <ItemPage color={item.pillar ? pillarVar(item.pillar) : 'var(--v-brand)'} label={`Caixa de entrada: ${item.title}`}>
      <ItemHero
        back={{ label: 'Caixa de entrada', onClick: onBack }}
        kind="Caixa de entrada"
        title={item.title}
        media={
          <ItemBadge>
            <Inbox />
          </ItemBadge>
        }
        facts={[{ k: 'Quando', v: capturedLabel(item, today) }, ...(stale ? [{ k: 'Parado', v: `há ${daysBetween(capturedOn(item), today)} dias` }] : [])]}
        actions={
          <>
            <Button size="sm" onClick={() => setOrganizing(true)}>
              <FolderInput /> Organizar
            </Button>
            <Button size="sm" variant="secondary" onClick={resolve}>
              <Check /> Resolvido
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)} data-edit>
              <Pencil /> Editar
            </Button>
            <Button size="sm" variant="ghost" className="!text-[color:var(--v-status-atrasado)]" onClick={() => (remove.mutate(item, 'Item excluído'), onBack())}>
              <Trash2 /> Excluir
            </Button>
          </>
        }
      />
      <Panel title="O que você anotou">{item.notes ? <p className="item-prose">{item.notes}</p> : <Empty>Só o título. Toque em Editar para escrever mais.</Empty>}</Panel>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted">Pilar</span>
        <PillarChip value={item.pillar} onPick={(pillar) => update.mutate({ id: item.id, patch: { pillar } })} />
      </div>
      <OrganizeDialog item={organizing ? item : null} onOpenChange={setOrganizing} onMoved={onBack} />
      <EditDialog item={editing ? item : null} onOpenChange={setEditing} />
    </ItemPage>
  )
}
