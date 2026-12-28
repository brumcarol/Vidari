import { useRef, useState, type CSSProperties } from 'react'
import { Check, Download, Upload } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Button, Checkbox, Dialog } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useUpdate } from '@/data/hooks'
import { supabase } from '@/data/supabase-client'
import { dateShort, localDayOf, todayISO } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { usePreference } from '../prefs/usePreference'
import { formatBytes } from '../settings/dataTools'
import { bringBack, makeCopy, planLines, readCopy, type Plan } from './copy'
import { COPY_PREFS, reminderId, type CopyPrefs } from './state'
import '../central/central.css'

const many = (n: number, one: string, more: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : more}`

/** Configurações › Cópia de segurança (28/12): baixar tudo, o lembrete do mês e trazer de volta só o que falta. */
export function BackupCard() {
  const today = todayISO()
  const pref = usePreference<CopyPrefs>('copia', COPY_PREFS)
  const p = { ...COPY_PREFS, ...pref.value }
  const tasks = useCollection('tasks').data
  const task = useUpdate('tasks')
  const qc = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [say, setSay] = useState<string | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [vault, setVault] = useState(true)
  const run = async (job: () => Promise<void>) => {
    setSay('Um instante…')
    try {
      await job()
    } catch (e) {
      toast({ message: e instanceof Error && e.message && !('status' in e) ? e.message : 'Não deu agora. Veja a internet e tente de novo.' })
    }
    setSay(null)
  }
  const download = () =>
    run(async () => {
      const { file, records, photos, lost } = await makeCopy(setSay)
      const url = URL.createObjectURL(file)
      const a = document.createElement('a')
      a.href = url
      a.download = `vidari-copia-${today}.zip`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      pref.save({ last: nowISO() })
      // o lembrete do mês já foi cumprido
      const user = (await supabase?.auth.getSession())?.data.session?.user.id
      const id = user && (await reminderId(user, today.slice(0, 7)))
      if (id && tasks?.some((t) => t.id === id && t.status !== 'concluido')) task.mutate({ id, patch: { status: 'concluido', completedAt: nowISO() } })
      toast({ message: `Cópia baixada: ${many(records, 'registro', 'registros')}${photos ? ` e ${many(photos, 'foto', 'fotos')}` : ''} (${formatBytes(file.size)}).${lost ? ` ${many(lost, 'foto não veio', 'fotos não vieram')}, tente de novo depois.` : ''}` })
    })
  const nothing = plan && !plan.total && !plan.photos.length && !plan.vault
  return (
    <section className="vi-card cfg-card ce" aria-label="Cópia de segurança" style={{ '--c': 'var(--v-brand)' } as CSSProperties}>
      <h2>Cópia de segurança</h2>
      <p className="ce-sm">Um arquivo com tudo o que é seu, para guardar fora do app.</p>
      <ul className="ce-li">
        {['Registros de todas as páginas', 'Fotos e imagens', 'Cofre, ainda trancado com a sua senha'].map((x) => (
          <li key={x}>
            <Check aria-hidden /> <span className="ce-t">{x}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2 pt-3">
        <Button size="sm" disabled={!!say} onClick={() => void download()}>
          <Download aria-hidden /> Baixar cópia
        </Button>
        <Button size="sm" variant="secondary" disabled={!!say} onClick={() => input.current?.click()}>
          <Upload aria-hidden /> Trazer de volta
        </Button>
        <span className="ce-sm" role="status">
          {say ?? `Última cópia: ${p.last ? dateShort(localDayOf(p.last), today) : 'nenhuma ainda'}`}
        </span>
      </div>
      <input
        ref={input}
        type="file"
        accept=".zip,.json,application/zip,application/json"
        hidden
        aria-label="Escolher o arquivo da cópia"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void run(async () => (setVault(true), setPlan(await readCopy(f, setSay))))
        }}
      />
      <div className="ce-sw pt-3">
        <span className="ce-t">
          <b>Lembrar uma vez por mês</b>
          <small>aparece nas Pendências</small>
        </span>
        <button type="button" role="switch" className="toggle" aria-checked={p.remind} aria-label="Lembrete mensal" onClick={() => pref.save({ remind: !p.remind })} />
      </div>
      <p className="ce-sm pt-3">O arquivo tem suas coisas íntimas em texto comum (só o Cofre vai trancado). Guarde num lugar só seu. “Trazer de volta” só acrescenta o que falta: nunca apaga nem troca o que você tem.</p>
      <Dialog open={!!plan} onOpenChange={(o) => !o && !say && setPlan(null)} title="Trazer de volta" eyebrow={plan ? `Cópia de ${dateShort(localDayOf(plan.when), today)}` : 'Cópia'}>
        {plan && (
          <div className="ce flex flex-col gap-3">
            {nothing ? (
              <p>Não falta nada: tudo o que está neste arquivo já está no app.</p>
            ) : (
              <>
                <p>
                  Faltam no app <b>{many(plan.total, 'registro', 'registros')}</b>
                  {plan.photos.length > 0 && (
                    <>
                      {' '}
                      e <b>{many(plan.photos.length, 'foto', 'fotos')}</b>
                    </>
                  )}
                  :
                </p>
                <ul className="ce-li" aria-label="O que falta">
                  {planLines(plan).map(([l, n]) => (
                    <li key={l}>
                      <span className="ce-t">{l}</span>
                      <b>{n}</b>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {plan.vault && (
              <label className="flex items-center gap-2.5 text-sm">
                <Checkbox label="Trazer também o Cofre" checked={vault} onChange={setVault} /> {plan.vault.keys ? 'Trazer também o Cofre, com a senha que ele tinha' : `Trazer também ${many(plan.vault.count, 'item do Cofre', 'itens do Cofre')} (o que você apagou de lá de propósito também volta)`}
              </label>
            )}
            {plan.otherVault && <p className="ce-sm">O Cofre deste arquivo é outro, com outra chave, então fica de fora.</p>}
            <p className="ce-sm">
              {many(plan.have, 'já existe e fica', 'já existem e ficam')} como {plan.have === 1 ? 'está' : 'estão'}.{plan.trashed > 0 && ` ${many(plan.trashed, 'está na Lixeira e continua', 'estão na Lixeira e continuam')} lá.`}
            </p>
            {say && (
              <p className="ce-sm" role="status">
                {say}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={!!say} onClick={() => setPlan(null)}>
                {nothing ? 'Fechar' : 'Cancelar'}
              </Button>
              {!nothing && (
                <Button
                  disabled={!!say}
                  onClick={() =>
                    void run(async () => {
                      const r = await bringBack(plan, vault, setSay)
                      setPlan(null)
                      void qc.invalidateQueries()
                      toast({ message: `Voltaram ${many(r.added, 'registro', 'registros')}${r.photos ? ` e ${many(r.photos, 'foto', 'fotos')}` : ''}.${r.left ? ` ${many(r.left, 'não coube e ficou', 'não couberam e ficaram')} de fora.` : ''}` })
                    })
                  }
                >
                  Acrescentar o que falta
                </Button>
              )}
            </div>
          </div>
        )}
      </Dialog>
    </section>
  )
}
