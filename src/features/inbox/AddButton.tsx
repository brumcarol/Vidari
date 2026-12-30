import { lazy, Suspense, useEffect, useState } from 'react'
import { Feather, Flame, Music, Plus, Wallet } from 'lucide-react'
import { askDock, useOneDock } from '@/features/common/useOneDock'
import { useMusic } from '../music/store'
import { useAltar } from '../spirituality/altarState'
import { DockPanel, QuillArt } from './DockPanel'

const Form = lazy(() => import('./QuickWriteForm'))

/** No celular a coluna do canto vira um + só (31/12): dentro, a caixa de escrever, a vela, a música, o gasto rápido e a Caixa de entrada. */
export function AddButton() {
  const [open, setOpen] = useState(false)
  useOneDock('adicionar', open, () => setOpen(false))
  const playing = useMusic((s) => s.sounds.length > 0 || s.tones.length > 0 || !!s.playing)
  const openVela = useAltar((s) => s.openVela)
  // os botões da coluna saem da tela, mas os painéis deles continuam os mesmos
  useEffect(() => {
    document.body.toggleAttribute('data-dock-one', true)
    return () => void document.body.toggleAttribute('data-dock-one', false)
  }, [])
  const go = (act: () => void) => {
    setOpen(false)
    act()
  }
  return (
    <DockPanel
      open={open}
      onOpenChange={setOpen}
      name="Adicionar"
      art={<QuillArt />}
      eyebrow="Escreva do seu jeito"
      title="O que você quer anotar?"
      sub="eu mostro o que entendi antes de guardar"
      trigger={
        <button type="button" className="add-one" aria-label="Adicionar">
          <Plus aria-hidden />
          {playing && <i aria-hidden />}
        </button>
      }
    >
      <Suspense fallback={<div className="dk-body" />}>
        <Form onDone={() => setOpen(false)} />
      </Suspense>
      <div className="add-tools" role="group" aria-label="Outros botões">
        <button type="button" onClick={() => go(() => openVela())}>
          <Flame aria-hidden /> Vela
        </button>
        <button type="button" onClick={() => go(() => askDock('musica'))}>
          <Music aria-hidden /> {playing ? 'Tocando' : 'Música'}
        </button>
        <button type="button" onClick={() => go(() => askDock('gasto'))}>
          <Wallet aria-hidden /> Gasto
        </button>
        <button type="button" onClick={() => go(() => askDock('captura'))}>
          <Feather aria-hidden /> Caixa
        </button>
      </div>
    </DockPanel>
  )
}
