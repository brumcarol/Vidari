import { useId } from 'react'

/**
 * A vela da prévia de 23/12 (a que ela escolheu): cera clara num castiçal escuro com alça, sem dourado.
 * Começa o dia apagada (pavio e um fio de fumaça); acende quando há prática espiritual no dia
 * e fica acesa até a meia-noite: a chama balança e o brilho pulsa (CSS; param com "reduzir movimento").
 * Tocar abre o registro da conexão espiritual.
 */
export function Candle({ onClick, lit }: { onClick: () => void; lit: boolean }) {
  const glow = `glw-${useId().replace(/:/g, '')}`
  return (
    <button
      type="button"
      className={`candle${lit ? ' is-lit' : ''}`}
      onClick={onClick}
      aria-label={lit ? 'Registrar conexão espiritual (vela acesa: já houve prática espiritual hoje)' : 'Registrar conexão espiritual (vela apagada: nada espiritual hoje ainda)'}
      title={lit ? 'Acesa hoje · registrar outra conexão espiritual' : 'Acender: registrar conexão espiritual'}
    >
      <svg viewBox="0 0 64 64" width={62} height={62} aria-hidden="true">
        <ellipse cx="30" cy="59" rx="20" ry="3" fill="#2a2135" opacity=".16" />
        {lit ? (
          <>
            <defs>
              <radialGradient id={glow}>
                <stop offset="0" stopColor="#f3a878" stopOpacity=".55" />
                <stop offset="1" stopColor="#f3a878" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle className="candle-glow" cx="30" cy="16" r="16" fill={`url(#${glow})`} />
            <path className="candle-flame" d="M30 5c5.4 7 5.4 14 0 16c-5.4-2-5.4-9 0-16z" fill="#e98b4e" />
            <path className="candle-flame is-inner" d="M30 12c2.6 4 2.6 7.4 0 8.4c-2.6-1-2.6-4.4 0-8.4z" fill="#fff0d8" />
          </>
        ) : (
          <path className="candle-smoke" d="M30 18c-1.6-3.4 2-5 .4-8.4c-1-2.2.6-3.8 0-6" stroke="#a99bb5" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        )}
        <path d="M30 19v4" stroke="#3a2a2a" strokeWidth="1.5" strokeLinecap="round" />
        <rect x="25" y="22" width="10" height="27" rx="2" fill="#f7efe6" />
        <path d="M32.5 22.4q2.5 0 2.5 2v22.4h-2.5z" fill="#e3d5cb" />
        <path d="M49 50q9-3 8 3t-10 2" stroke="#3a2a2a" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M10 48h40q-3 9-20 9t-20-9z" fill="#3a2a2a" />
        <path d="M10 48h40l-.6 1.6H10.6z" fill="#5d4646" />
      </svg>
    </button>
  )
}
