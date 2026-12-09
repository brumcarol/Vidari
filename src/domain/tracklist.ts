/** Duração de música: "3:58" ⇄ 238 segundos. */
export function parseDuration(s: string | null | undefined): number | null {
  const m = /^\s*(?:(\d{1,2}):)?(\d{1,3}):(\d{2})\s*$/.exec(s ?? '')
  if (!m) return null
  const sec = Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3])
  return Number(m[3]) < 60 && sec > 0 && sec <= 36000 ? sec : null
}
export function fmtDuration(sec: number | null | undefined): string {
  if (!sec) return ''
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = String(sec % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}
/** O total de um álbum ou playlist ("38 min" ou "1 h 12 min"), somando as músicas que têm duração. */
export function fmtTotal(secs: (number | null | undefined)[]): string {
  const t = secs.reduce<number>((n, s) => n + (s ?? 0), 0)
  if (!t) return ''
  const min = Math.round(t / 60)
  return min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min` : `${Math.max(1, min)} min`
}

export interface PastedTrack {
  title: string
  artist: string | null
  durationSec: number | null
}

/**
 * "Colar a lista de músicas": uma por linha. Aceita o número na frente (1. 01 - 1) 1-), a duração no fim
 * (3:58, (3:58), [3:58]) e o artista depois de " - " ou " — " (ou antes, quando a linha é "Artista - Música" e o artista do álbum é esse).
 */
export function parseTrackList(text: string, albumArtist?: string | null): PastedTrack[] {
  const out: PastedTrack[] = []
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.replace(/\t+/g, ' ').trim()
    if (!line) continue
    line = line.replace(/^(?:\d{1,3}|[a-d]\d{1,2})\s*[.)\-–—:]?\s+(?=\S)/i, '')
    let durationSec: number | null = null
    const d = /[\s([]*(\d{1,2}:)?\d{1,3}:\d{2}[)\]]?\s*$/.exec(line)
    if (d) {
      durationSec = parseDuration(d[0].replace(/[()[\]]/g, ''))
      if (durationSec) line = line.slice(0, d.index).replace(/[\s\-–—·|]+$/, '').trim()
    }
    let artist: string | null = null
    const parts = line.split(/\s+[-–—]\s+/)
    if (parts.length >= 2) {
      const [a, ...rest] = parts
      const b = rest.join(' - ')
      if (albumArtist && a!.trim().toLowerCase() === albumArtist.trim().toLowerCase()) {
        artist = a!.trim()
        line = b
      } else {
        line = a!.trim()
        artist = b.trim() || null
      }
    }
    const title = line.replace(/^["“]|["”]$/g, '').trim().slice(0, 200)
    if (title) out.push({ title, artist: artist ? artist.slice(0, 200) : (albumArtist?.trim() || null), durationSec })
  }
  return out.slice(0, 300)
}
