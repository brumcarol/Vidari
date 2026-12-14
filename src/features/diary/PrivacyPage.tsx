import { useMemo, useState } from 'react'
import { FileDown, Trash2 } from 'lucide-react'
import { enqueue } from '@/data/write-queue'
import { Button, Dialog } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { archiveOf } from './archive'
import { exportPdf } from './ArchivePage'
import { useDiaryData } from './data'
import { DiaryPage } from './ui'

/** Diário › Privacidade: como os registros são guardados, exportar tudo e apagar tudo (com confirmação). */
export function PrivacyPage() {
  const data = useDiaryData()
  const [confirm, setConfirm] = useState(false)
  const [word, setWord] = useState('')
  const [busy, setBusy] = useState(false)
  const records = useMemo(() => archiveOf(data), [data])
  const total = data.journeys.length + data.sessions.length + data.entries.length
  const eraseAll = () => {
    for (const r of data.entries) enqueue('therapy_entries', 'remove', r.id, { ...r })
    for (const r of data.sessions) enqueue('therapy_sessions', 'remove', r.id, { ...r })
    for (const r of data.journeys) enqueue('therapy_journeys', 'remove', r.id, { ...r })
    setConfirm(false)
    setWord('')
    toast({ message: 'Tudo do Diário foi para a Lixeira. Lá dá para restaurar por 30 dias; depois some de vez.' })
  }
  return (
    <DiaryPage pageKey="diario-privacidade">
      <section className="card dt-form" aria-labelledby="dt-priv">
        <h2 id="dt-priv" className="dt-h2">
          Como os seus registros são guardados
        </h2>
        <ul className="dt-list">
          <li>Com a sua conta conectada, tudo fica no seu banco do Supabase. As regras do banco (RLS) só deixam a sua conta ler e mudar esses registros: nenhuma outra conta tem acesso.</li>
          <li>Os dados viajam por conexão segura (HTTPS). O Supabase informa que guarda os dados criptografados no disco dos servidores dele.</li>
          <li>O app não acrescenta nenhuma criptografia própria ao Diário (diferente do Cofre). Quem tem acesso à sua conta do VIDARI consegue ler o Diário: proteja a sua senha e o seu aparelho.</li>
          <li>No modo local (sem conta), os registros ficam só neste navegador, neste aparelho.</li>
          <li>Nada do Diário aparece no Dashboard (só a pergunta do dia e o nome da jornada, nos blocos que você escolher), em avisos, nas buscas de outras páginas ou em outros módulos.</li>
          <li>Nada é enviado para inteligência artificial ou serviços de fora. O app não interpreta, não avalia e não diagnostica nada do que você escreve. O PDF é feito no próprio aparelho.</li>
          <li>Excluir sempre pede confirmação. O que é excluído vai para a Lixeira por 30 dias, onde aparece só como “Registro do Diário”, sem o texto.</li>
        </ul>
        <p className="dt-note m-0">O Diário é um espaço de autoconhecimento e não substitui acompanhamento profissional.</p>
      </section>

      <section className="card dt-form" aria-labelledby="dt-exp">
        <h2 id="dt-exp" className="dt-h2">
          Exportar
        </h2>
        <p className="m-0 text-sm text-muted">
          Um PDF com tudo o que você escreveu no Diário ({records.length} {records.length === 1 ? 'registro' : 'registros'}). Para escolher só alguns, use o Arquivo pessoal.
        </p>
        <div>
          <Button
            variant="primary"
            disabled={!records.length || busy}
            onClick={async () => {
              setBusy(true)
              await exportPdf(records, 'Diário terapêutico: tudo')
              setBusy(false)
            }}
          >
            <FileDown aria-hidden /> {busy ? 'Gerando…' : 'Exportar tudo em PDF'}
          </Button>
        </div>
      </section>

      <section className="card dt-form" aria-labelledby="dt-del">
        <h2 id="dt-del" className="dt-h2">
          Apagar tudo do Diário
        </h2>
        <p className="m-0 text-sm text-muted">Leva para a Lixeira todas as jornadas, sessões, respostas, reflexões, registros emocionais, descobertas, revisões e ferramentas. Nada de outras páginas é mexido.</p>
        <div>
          <Button variant="danger" disabled={!total} onClick={() => setConfirm(true)}>
            <Trash2 aria-hidden /> Apagar tudo do Diário…
          </Button>
        </div>
      </section>

      <Dialog open={confirm} onOpenChange={setConfirm} title="Apagar tudo do Diário?" description={`São ${total} registros. Eles vão para a Lixeira e podem ser restaurados por 30 dias; depois somem de vez.`}>
        <div className="flex flex-col gap-3">
          <label className="dt-field">
            <span className="dt-label">Para confirmar, escreva APAGAR</span>
            <input className="input" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              Cancelar
            </Button>
            <Button variant="danger-solid" disabled={word.trim().toUpperCase() !== 'APAGAR'} onClick={eraseAll}>
              Apagar tudo
            </Button>
          </div>
        </div>
      </Dialog>
    </DiaryPage>
  )
}
