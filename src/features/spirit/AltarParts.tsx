import { useEffect, useRef } from 'react'
import { moonTexture } from '../dashboard/sky-paint'

/** A Lua pintada, com as crateras, na fase certa (a mesma da paisagem). */
export function MoonPic({ phase }: { phase: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const x = ref.current?.getContext('2d')
    if (!x) return
    x.clearRect(0, 0, 200, 200)
    x.drawImage(moonTexture(phase, 200), 0, 0)
  }, [phase])
  return <canvas ref={ref} width={200} height={200} aria-hidden="true" />
}
/** A vela com a Lua atrás, no alto da janela da vela. */
export const CandleArt = () => (
  <svg viewBox="0 0 84 66" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="84" height="66" fill="#2b2050" />
    <circle cx="42" cy="21" r="24" fill="#5a4390" />
    <circle cx="42" cy="21" r="14" fill="#8a6fb8" />
    <path d="M42 9c5 6.500 4.600 12.500 0 14.500c-4.600-2-5-8 0-14.500z" fill="#ffc78a" />
    <path d="M42 15c2.200 3.400 2 6.400 0 7.400c-2-1-2.200-4 0-7.400z" fill="#fff4e2" />
    <path d="M42 23v4" stroke="#2a1d2c" strokeWidth="1.300" />
    <path d="M36.500 27q5.500-2 11 0v26h-11z" fill="#f3e9dc" />
    <path d="M44.500 26.400l3 .6v26h-3z" fill="#d8c8bd" />
    <path d="M38.500 27.500v8q1.200 2 2.200 0v-8" fill="#fffaf2" />
    <path d="M24 53h36q-2.500 7.500-18 7.500T24 53z" fill="#17112a" />
    <path d="M60 53q7-2 6 2t-8 1.400" stroke="#17112a" strokeWidth="2.200" fill="none" />
    <g fill="#fff">
      <circle cx="14" cy="14" r="1" />
      <circle cx="70" cy="11" r="1.200" />
      <circle cx="66" cy="34" r=".8" />
      <circle cx="17" cy="38" r=".8" />
    </g>
  </svg>
)
