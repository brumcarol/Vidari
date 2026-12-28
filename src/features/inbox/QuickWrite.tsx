import { lazy, Suspense, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { useOneDock } from '@/features/common/useOneDock'
import { DockPanel, QuillArt } from './DockPanel'

const Form = lazy(() => import('./QuickWriteForm'))

/** Escreva do seu jeito (28/12): o quarto botão do canto. Ela escreve uma frase, o app mostra o que entendeu e guarda na página certa. */
export function QuickWrite() {
  const [open, setOpen] = useState(false)
  useOneDock('escrever', open, () => setOpen(false), () => setOpen(true))
  return (
    <DockPanel
      open={open}
      onOpenChange={setOpen}
      name="Escreva do seu jeito"
      art={<QuillArt />}
      eyebrow="Vai direto para a página certa"
      title="Escreva do seu jeito"
      sub="eu mostro o que entendi antes de guardar"
      trigger={
        <button type="button" aria-label="Escreva do seu jeito" title="Escreva do seu jeito" className="fab fab-mid fab-write fixed right-4 z-40 tablet:right-6">
          <Sparkles className="h-5 w-5" />
        </button>
      }
    >
      <Suspense fallback={<div className="dk-body" />}>
        <Form onDone={() => setOpen(false)} />
      </Suspense>
    </DockPanel>
  )
}
