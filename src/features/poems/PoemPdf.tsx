import { useState } from 'react'
import { FileDown } from 'lucide-react'
import type { Poem, PoemCollection } from '@/domain/entities'
import { poemName } from '@/domain/poems'
import { useUpdate } from '@/data/hooks'
import { Button, Dialog, Segmented, TextArea, Toggle } from '@/design-system/components'

type PageSize = 'a5' | 'livro' | 'a4'
const SIZE_OPTIONS: { value: PageSize; label: string }[] = [
  { value: 'a5', label: 'A5' },
  { value: 'livro', label: 'Livro 14×21' },
  { value: 'a4', label: 'A4' },
]
function SizePicker({ value, onChange }: { value: PageSize; onChange: (v: PageSize) => void }) {
  return (
    <div className="pm-field">
      <span className="field-label">Tamanho da folha</span>
      <Segmented label="Tamanho da folha" value={value} onChange={onChange} options={SIZE_OPTIONS} />
    </div>
  )
}

/** O PDF é feito no próprio aparelho; o módulo (pdf-lib e as fontes) só carrega quando ela pede. */
const loadPdf = () => import('./pdf')

function useMaking() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch {
      setError('Não deu para fazer o PDF agora. Confira a internet (as fontes vêm dela na primeira vez) e tente de novo.')
    }
    setBusy(false)
  }
  return { busy, error, run }
}

/** PDF de um poema: com ou sem capa, com a tipografia e o fundo do poema (ou simples). */
export function PoemPdfDialog({ open, onOpenChange, poem }: { open: boolean; onOpenChange: (o: boolean) => void; poem: Poem }) {
  const [cover, setCover] = useState(true)
  const [typography, setTypography] = useState(true)
  const [background, setBackground] = useState(false)
  const [size, setSize] = useState<PageSize>('a5')
  const making = useMaking()
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="PDF do poema" eyebrow={poemName(poem)}>
      <div className="flex flex-col gap-3">
        <SizePicker value={size} onChange={setSize} />
        <p className="m-0 text-sm text-muted">O texto sai igualzinho: os espaços, as quebras de linha e as estrofes. Dá para selecionar e copiar o texto no PDF.</p>
        {poem.cover ? <Toggle label="Com a capa" checked={cover} onChange={setCover} /> : <p className="m-0 text-sm text-muted">Este poema não tem capa (dá para criar uma em Editar › Capa).</p>}
        <Toggle label="Com a fonte, o tamanho e o alinhamento do poema" checked={typography} onChange={setTypography} />
        <Toggle label="Com a cor de fundo do poema" checked={background} onChange={setBackground} />
        {making.error && (
          <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
            {making.error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          <Button
            disabled={making.busy}
            onClick={() =>
              void making.run(async () => {
                const m = await loadPdf()
                m.downloadPdf(await m.poemPdf(poem, { cover: cover && !!poem.cover, typography, background, size }), poemName(poem))
                onOpenChange(false)
              })
            }
          >
            <FileDown /> {making.busy ? 'Fazendo o PDF…' : 'Baixar PDF'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

/** PDF de uma coleção: capa, dedicatória, sumário, os poemas na ordem dela, números de página, abertura e encerramento. */
export function CollectionPdfDialog({ open, onOpenChange, collection, poems }: { open: boolean; onOpenChange: (o: boolean) => void; collection: PoemCollection; poems: Poem[] }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="PDF da coleção" eyebrow={collection.name}>
      {open && <CollectionPdfForm collection={collection} poems={poems} onClose={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function CollectionPdfForm({ collection, poems, onClose }: { collection: PoemCollection; poems: Poem[]; onClose: () => void }) {
  const update = useUpdate('poem_collections')
  const [cover, setCover] = useState(true)
  const [toc, setToc] = useState(true)
  const [typography, setTypography] = useState(true)
  const [background, setBackground] = useState(false)
  const [dedication, setDedication] = useState(collection.dedication ?? '')
  const [opening, setOpening] = useState(collection.opening ?? '')
  const [closing, setClosing] = useState(collection.closing ?? '')
  const [size, setSize] = useState<PageSize>('a5')
  const making = useMaking()
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-muted">
        {poems.length} {poems.length === 1 ? 'poema' : 'poemas'} na ordem da coleção, cada um começando numa página. As páginas são numeradas.
      </p>
      <SizePicker value={size} onChange={setSize} />
      <Toggle label={collection.cover ? 'Com a capa da coleção' : 'Com uma folha de rosto (nome da coleção)'} checked={cover} onChange={setCover} />
      <Toggle label="Com sumário" checked={toc} onChange={setToc} />
      <Toggle label="Com a fonte de cada poema" checked={typography} onChange={setTypography} />
      <Toggle label="Com a cor de fundo de cada poema" checked={background} onChange={setBackground} />
      <TextArea label="Dedicatória (opcional)" rows={2} maxLength={2000} value={dedication} onChange={(e) => setDedication(e.target.value)} />
      <TextArea label="Texto de abertura (opcional)" rows={3} maxLength={20000} value={opening} onChange={(e) => setOpening(e.target.value)} />
      <TextArea label="Texto de encerramento (opcional)" rows={3} maxLength={20000} value={closing} onChange={(e) => setClosing(e.target.value)} />
      <p className="m-0 text-xs text-muted">A dedicatória e os textos ficam guardados na coleção para a próxima vez.</p>
      {making.error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {making.error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Fechar
        </Button>
        <Button
          disabled={making.busy || !poems.length}
          onClick={() =>
            void making.run(async () => {
              const patch = { dedication: dedication.trim() || null, opening: opening.trim() || null, closing: closing.trim() || null }
              if (patch.dedication !== (collection.dedication ?? null) || patch.opening !== (collection.opening ?? null) || patch.closing !== (collection.closing ?? null)) update.mutate({ id: collection.id, patch })
              const m = await loadPdf()
              m.downloadPdf(await m.collectionPdf(collection, poems, { size, cover, toc, typography, background, dedication, opening, closing }), collection.name)
              onClose()
            })
          }
        >
          <FileDown /> {making.busy ? 'Fazendo o PDF…' : 'Baixar PDF'}
        </Button>
      </div>
    </div>
  )
}
