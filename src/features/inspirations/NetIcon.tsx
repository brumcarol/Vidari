import type { InspirationNetwork } from '@/domain/entities'

/** Ícones simples (traço) das redes, do "outro link" e do "+". */
const PATHS: Record<InspirationNetwork | 'outro' | 'mais', React.ReactNode> = {
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r=".6" />
    </>
  ),
  tiktok: (
    <>
      <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
      <path d="M14 3c.5 2.6 2.4 4.4 5 4.6" />
    </>
  ),
  pinterest: (
    <>
      <path d="M10 21l2-8" />
      <path d="M8.5 14.5C6.5 13 6.5 6 12 6c5 0 6 4 5 7-1 3-4 3.5-5 1.5" />
    </>
  ),
  youtube: (
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="M10 9.5l5 2.5-5 2.5z" />
    </>
  ),
  outro: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
  mais: <path d="M12 5v14M5 12h14" />,
}

export function NetIcon({ kind, className = 'h-4 w-4' }: { kind: keyof typeof PATHS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[kind]}
    </svg>
  )
}
