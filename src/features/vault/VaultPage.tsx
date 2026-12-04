import { KeyRound, ShieldCheck } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Card } from '@/design-system/components'
import { PageHeader } from '../common/PageHeader'

/**
 * Cofre de acesso — reservado. Será implementado com criptografia no
 * próprio dispositivo (senha-mestra → Argon2id/PBKDF2 → AES-GCM via WebCrypto).
 * O servidor guardará apenas dados cifrados. Nenhuma senha é aceita aqui ainda.
 */
export function VaultPage() {
  return (
    <>
      <PageHeader page={pageByKey('cofre')!} />
      <div className="mx-auto max-w-2xl px-4 pt-8 pb-48 tablet:px-8 tablet:pb-36">
        <Card>
          <div className="flex gap-4">
            <ShieldCheck className="h-8 w-8 shrink-0 text-ornament" aria-hidden="true" />
            <div className="text-sm">
              <h2 className="mb-2 mt-0 text-2xl font-semibold">Em construção, com segurança</h2>
              <p>O Cofre será ativado depois que o Supabase e o login estiverem funcionando. Ele vai usar:</p>
              <ul className="pl-5">
                <li>uma senha-mestra só sua, que nunca sai do seu dispositivo;</li>
                <li>criptografia feita no próprio aparelho antes de qualquer envio;</li>
                <li>armazenamento apenas do conteúdo cifrado, ilegível até para o servidor;</li>
                <li>bloqueio automático por inatividade.</li>
              </ul>
              <p className="mb-0 flex items-center gap-2 text-muted">
                <KeyRound className="h-4 w-4" aria-hidden="true" /> Por segurança, nenhuma senha pode ser guardada aqui por enquanto.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </>
  )
}
