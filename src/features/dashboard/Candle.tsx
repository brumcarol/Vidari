import { useId } from 'react'

/**
 * Vela de cera num castiçal de ferro simples, com alça e filete dourado.
 * Começa o dia apagada (pavio e um fio de fumaça); acende quando há prática espiritual no dia
 * e fica acesa até a meia-noite: a chama balança e o brilho pulsa (CSS; param com "reduzir movimento").
 * Tocar abre o registro da conexão espiritual.
 */
export function Candle({ onClick, lit, small = false }: { onClick: () => void; lit: boolean; small?: boolean }) {
  const id = useId().replace(/:/g, '')
  const g = (n: string) => `${n}-${id}`
  return (
    <button
      type="button"
      className={`candle${lit ? ' is-lit' : ''}${small ? ' is-small' : ''}`}
      onClick={onClick}
      aria-label={lit ? 'Registrar conexão espiritual (vela acesa: já houve prática espiritual hoje)' : 'Registrar conexão espiritual (vela apagada: nada espiritual hoje ainda)'}
      title={lit ? 'Acesa hoje · registrar outra conexão espiritual' : 'Acender: registrar conexão espiritual'}
    >
      <svg viewBox="0 0 80 120" width={small ? 40 : 54} height={small ? 50 : 68} aria-hidden="true">
        <defs>
          <radialGradient id={g('glw')} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#ffd98a" stopOpacity=".7" />
            <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={g('flm')} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#e2611a" />
            <stop offset=".45" stopColor="#ffb43b" />
            <stop offset="1" stopColor="#fff1b8" />
          </linearGradient>
          <linearGradient id={g('wax')} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#efe3cf" />
            <stop offset=".45" stopColor="#fffaf0" />
            <stop offset="1" stopColor="#dccbb0" />
          </linearGradient>
          <linearGradient id={g('iron')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5a4652" />
            <stop offset="1" stopColor="#2c2129" />
          </linearGradient>
        </defs>
        {lit ? (
          <>
            <circle className="candle-glow" cx="40" cy="30" r="30" fill={`url(#${g('glw')})`} />
            <path className="candle-flame" d="M40 6C47 17 50 25 46 33C44 37 36 37 34 33C30 25 33 17 40 6Z" fill={`url(#${g('flm')})`} />
            <path className="candle-flame is-inner" d="M40 19C43 25 44 29 42 33C41 35 39 35 38 33C36 29 37 25 40 19Z" fill="#fffbe9" />
          </>
        ) : (
          <path className="candle-smoke" d="M40 33C38 27 43 24 40 18C38 14 41 10 39 6" stroke="#b9adb8" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        )}
        <path d="M40 34V41" stroke="#2e2219" strokeWidth="2" strokeLinecap="round" />
        <path d="M33 42Q40 39 47 42V86H33Z" fill={`url(#${g('wax')})`} />
        <path d="M33 42Q35 41 37 42V53Q35 56 33.5 53Z" fill="#fbf3e3" />
        <path d="M44 41Q46 41 47 42V60Q45.5 63 44.5 59Z" fill="#f4e9d6" />
        <path d="M24 86H56L53 94H27Z" fill={`url(#${g('iron')})`} />
        <path d="M24 86H56" stroke="#c9a55a" strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="40" cy="98" rx="30" ry="6" fill={`url(#${g('iron')})`} />
        <path d="M10 98Q40 106 70 98" stroke="#c9a55a" strokeWidth="1.2" fill="none" />
        <path d="M68 96C78 94 78 82 69 83" stroke="#3b2d36" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M34 104L30 112H50L46 104" fill="#2c2129" />
      </svg>
    </button>
  )
}
