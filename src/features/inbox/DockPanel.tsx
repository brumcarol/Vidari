import type { ReactNode } from 'react'
import * as RD from '@radix-ui/react-dialog'
import { X } from 'lucide-react'

/** O painel dos botões do canto (27/12): o mesmo cabeçalho do botão de Sons, com desenho, título e o x redondo. */
export function DockPanel({ open, onOpenChange, trigger, name, art, eyebrow, title, sub, children }: { open: boolean; onOpenChange: (o: boolean) => void; trigger: ReactNode; /** o nome lido pelo leitor de tela */ name: string; art: ReactNode; eyebrow: string; title: string; sub: string; children: ReactNode }) {
  return (
    <RD.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <RD.Trigger asChild>{trigger}</RD.Trigger>
      <RD.Portal>
        <RD.Content className="chat-panel qc" aria-describedby={undefined} onFocusOutside={(e) => e.preventDefault()}>
          <RD.Title className="sr-only">{name}</RD.Title>
          <header className="mp-now">
            <span className="mp-now-pic" aria-hidden>
              {art}
            </span>
            <div className="min-w-0">
              <small>{eyebrow}</small>
              <h2>{title}</h2>
              <small>{sub}</small>
            </div>
            <span className="mp-now-acts">
              <RD.Close className="mp-x" aria-label="Fechar">
                <X aria-hidden />
              </RD.Close>
            </span>
          </header>
          {open && children}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}

export const PurseArt = () => (
  <svg viewBox="0 0 84 66" preserveAspectRatio="xMidYMid slice">
    <rect width="84" height="66" fill="#2f5b4b" />
    <circle cx="66" cy="13" r="17" fill="#3d7561" />
    <rect x="24" y="14" width="34" height="22" rx="3" fill="#a9d2b2" transform="rotate(-9 41 25)" />
    <circle cx="41" cy="24" r="5.5" fill="#6fa884" />
    <rect x="15" y="25" width="50" height="31" rx="7" fill="#8a5a78" />
    <path d="M15 33h50" stroke="#6d4260" strokeWidth="2.4" />
    <rect x="51" y="36" width="19" height="11" rx="5.5" fill="#6d4260" />
    <circle cx="57.5" cy="41.5" r="2.4" fill="#f3dfc0" />
    <ellipse cx="22" cy="58" rx="8" ry="3" fill="#e8c9a0" />
    <ellipse cx="22" cy="55" rx="8" ry="3" fill="#f3dfc0" />
  </svg>
)
export const NotebookArt = () => (
  <svg viewBox="0 0 84 66" preserveAspectRatio="xMidYMid slice">
    <rect width="84" height="66" fill="#4a3a78" />
    <circle cx="17" cy="14" r="1.2" fill="#fff" />
    <circle cx="69" cy="21" r="1" fill="#fff" />
    <circle cx="33" cy="8" r="1" fill="#fff" />
    <path d="M12 53L42 47L72 53V29Q56 23 42 30Q28 23 12 29Z" fill="#efe8f7" />
    <path d="M42 30V48" stroke="#b9a9d6" strokeWidth="1.6" />
    <path d="M19 35q9-3 17 0M19 41q9-3 17 0M49 41q8-3 15 0" stroke="#b9a9d6" strokeWidth="1.6" fill="none" />
    <path d="M48 36Q50 14 68 7Q69 25 52 33Z" fill="#e7a9bd" />
    <path d="M47 40Q54 23 66 10" stroke="#a8335f" strokeWidth="1.6" fill="none" />
  </svg>
)
export const QuillArt = () => (
  <svg viewBox="0 0 84 66" preserveAspectRatio="xMidYMid slice">
    <rect width="84" height="66" fill="#33506e" />
    <circle cx="66" cy="12" r="16" fill="#456a8f" />
    <path d="M14 20h38v36H14z" fill="#efe8f7" transform="rotate(-5 33 38)" />
    <path d="M20 29q12-3 24-2M20 36q10-2 20-2M21 43q7-2 13-1" stroke="#9db0cc" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    <path d="M42 45Q46 22 70 9Q71 32 48 41Z" fill="#c9aef0" />
    <path d="M38 53Q50 30 67 13" stroke="#6b4ea0" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    <path d="M66 40l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6zM22 9l1.1 2.6 2.6 1.1-2.6 1.1L22 16.4l-1.1-2.6-2.6-1.1 2.6-1.1z" fill="#fff" />
  </svg>
)
