import type { ReactNode } from 'react'

const W = '#fffdfb'
/** Os desenhos dos modelos das páginas extras (23/12): um adesivo colorido na folha, no lugar dos símbolos. */
const ART: Record<string, ReactNode> = {
  branco: (<><path d="M12 6h18l8 8v28H12z" fill={W} /><path d="M30 6v8h8z" fill="var(--c)" opacity=".45" /><path d="M31 25l9 9-11 5-3-3z" fill="var(--c)" /></>),
  memoria: (<><rect x="8" y="8" width="26" height="30" rx="2" fill={W} transform="rotate(-7 21 23)" /><rect x="12" y="12" width="20" height="17" fill="var(--c)" opacity=".5" transform="rotate(-7 21 23)" /><path d="M35 23c3-5 10-2 8 4-1 4-6 7-8 9-2-2-7-5-8-9-2-6 5-9 8-4z" fill="var(--c)" /></>),
  lugar: (<><path d="M5 34l12-5 14 5 12-5v10l-12 5-14-5-12 5z" fill={W} /><path d="M17 29l14 5v10l-14-5z" fill="var(--c)" opacity=".3" /><path d="M24 5c7 0 12 5 12 12 0 8-12 19-12 19S12 25 12 17c0-7 5-12 12-12z" fill="var(--c)" /><circle cx="24" cy="17" r="4.5" fill={W} /></>),
  pessoas: (<><circle cx="17" cy="17" r="7" fill="var(--c)" /><path d="M4 41c0-9 5-14 13-14s13 5 13 14z" fill="var(--c)" /><circle cx="33" cy="20" r="6" fill={W} /><path d="M23 41c0-8 4-12 10-12s11 4 11 12z" fill={W} /></>),
  passeio: (<><circle cx="34" cy="13" r="7" fill={W} /><path d="M3 41l13-23 9 14 5-7 15 16z" fill="var(--c)" /><path d="M16 18l5 8-4-1-3 3-3-1z" fill={W} /></>),
  fotos: (<><rect x="17" y="5" width="24" height="26" rx="2" fill="var(--c)" opacity=".55" transform="rotate(9 29 18)" /><rect x="6" y="13" width="26" height="29" rx="2" fill={W} transform="rotate(-6 19 27)" /><path d="M10 32l7-9 5 6 3-3 4 5z" fill="var(--c)" transform="rotate(-6 19 27)" /></>),
  poema: (<><path d="M41 6C24 7 13 17 11 34l4 2C31 35 40 24 41 6z" fill="var(--c)" /><path d="M36 11C25 18 17 28 8 43" stroke={W} strokeWidth="2.4" fill="none" strokeLinecap="round" /></>),
  descobertas: (<><circle cx="21" cy="20" r="14" fill="var(--c)" /><circle cx="21" cy="20" r="9.5" fill={W} /><path d="M31 30l11 11" stroke="var(--c)" strokeWidth="6" strokeLinecap="round" /><path d="M21 14l1.8 4.2L27 20l-4.2 1.8L21 26l-1.8-4.2L15 20l4.2-1.8z" fill="var(--c)" /></>),
  lista: (<><rect x="9" y="7" width="30" height="36" rx="3" fill={W} /><rect x="17" y="4" width="14" height="7" rx="2" fill="var(--c)" /><path d="M14 19l2 2 4-4M14 28l2 2 4-4M14 37l2 2 4-4" stroke="var(--c)" strokeWidth="2.4" fill="none" strokeLinecap="round" /><path d="M24 20h10M24 29h10M24 38h7" stroke="var(--c)" strokeWidth="2.4" opacity=".45" strokeLinecap="round" /></>),
  ideias: (<><path d="M24 5c8 0 14 6 14 13 0 6-4 8-6 13H16c-2-5-6-7-6-13C10 11 16 5 24 5z" fill="var(--c)" /><path d="M18 18l4 4v9M30 18l-4 4v9" stroke={W} strokeWidth="2.2" fill="none" strokeLinecap="round" /><rect x="17" y="33" width="14" height="4" rx="2" fill={W} /><rect x="19" y="39" width="10" height="4" rx="2" fill={W} /></>),
  sonho: (<><path d="M30 6a18 18 0 1 0 12 25A15 15 0 0 1 30 6z" fill="var(--c)" /><path d="M36 9l1.6 3.8 3.9 1.6-3.9 1.6L36 20l-1.6-4-3.9-1.6 3.9-1.6z" fill={W} /><path d="M8 38c0-4 5-5 7-2 2-5 10-4 10 1 4-1 6 6 1 6H11c-3 0-4-3-3-5z" fill={W} /></>),
  objetivos: (<><path d="M4 42l16-26 9 14 4-5 11 17z" fill="var(--c)" /><path d="M20 16V4" stroke={W} strokeWidth="2.4" strokeLinecap="round" /><path d="M21 4l12 4-12 5z" fill={W} /></>),
  reflexao: (<><path d="M5 9h27v19H17l-7 7v-7H5z" fill="var(--c)" /><path d="M20 32h7l0-0h9V18h7v19h-4v6l-7-6H20z" fill={W} /><path d="M12 16h13M12 21h9" stroke={W} strokeWidth="2.4" strokeLinecap="round" /></>),
}

export function Sticker({ id, className }: { id: string | null | undefined; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className ?? 'jn-stk'} aria-hidden>
      {ART[id ?? 'branco'] ?? ART.branco}
    </svg>
  )
}
