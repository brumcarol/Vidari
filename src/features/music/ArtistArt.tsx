import { useId } from 'react'
import type { MusicArtist } from '@/domain/entities'
import { Photo } from '../explore/PhotoField'
import { colorOfName } from './ambient'

/** A foto do artista; sem foto, um desenho na cor do nome (três pessoas para banda, uma para quem canta, com a pena para quem escreve). */
export function ArtistArt({ a, className }: { a: Pick<MusicArtist, 'name' | 'photo'> & { kind?: MusicArtist['kind'] | 'autor' }; className?: string }) {
  return (
    <span className={className} style={{ '--c': colorOfName(a.name) } as React.CSSProperties} aria-hidden>
      <Photo src={a.photo ?? null} alt="" fallback={<Figure kind={a.kind} />} />
    </span>
  )
}

function Figure({ kind }: { kind?: MusicArtist['kind'] | 'autor' }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className="at-fig" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={id} x2="1" y2="1">
          <stop className="a" />
          <stop className="b" offset="1" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" fill={`url(#${id})`} />
      <circle cx="100" cy="92" r="62" fill="#fff" opacity=".16" />
      <g className="f">
        {kind === 'cantora' || kind === 'cantor' || kind === 'autor' ? (
          <>
            <circle cx="100" cy="86" r="29" />
            <path d="M42 210v-34q0-48 58-48t58 48v34z" />
            {kind === 'cantora' && <path d="M66 128q-10-78 34-78t34 78q-12 8-15-22-19 6-38 0-3 30-15 22z" />}
          </>
        ) : (
          [[62, 92, 1], [138, 92, 1], [100, 84, 1.25]].map(([x, y, s]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
              <circle r="17" />
              <path d="M-32 100V58q0-34 32-34t32 34v42z" />
            </g>
          ))
        )}
      </g>
      {kind === 'autor' && <path d="M182 116q-34 18-42 72 34-14 42-72z" fill="#fff" opacity=".55" />}
      <path d="M0 0h70L20 200H0zM200 0h-50l40 200h10z" fill="#fff" opacity=".08" />
    </svg>
  )
}
