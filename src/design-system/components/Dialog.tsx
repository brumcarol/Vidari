import * as RD from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

export function Dialog({ open, onOpenChange, title, description, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; children: ReactNode }) {
  return (
    <RD.Root open={open} onOpenChange={onOpenChange}>
      <RD.Portal>
        <RD.Overlay className="dialog-overlay" />
        <RD.Content className="dialog-content">
          <div className="mb-3 flex items-start justify-between gap-4">
            <RD.Title className="font-display text-2xl font-semibold leading-tight">{title}</RD.Title>
            <RD.Close className="icon-btn" aria-label="Fechar">
              <X className="h-4 w-4" />
            </RD.Close>
          </div>
          {description && <RD.Description className="mb-4 text-sm text-muted">{description}</RD.Description>}
          {children}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}
