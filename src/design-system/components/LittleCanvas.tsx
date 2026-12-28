import { useEffect, useRef } from 'react'
import { paintLittle, type Little } from './little'

export default function LittleCanvas({ name, width }: { name: Little; width: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (ref.current?.getContext('2d')) paintLittle(ref.current, name, width, Math.min(3, Math.max(2, window.devicePixelRatio || 1)))
  }, [name, width])
  return <canvas ref={ref} data-little={name} style={{ width, height: width * 0.7, display: 'block' }} />
}
