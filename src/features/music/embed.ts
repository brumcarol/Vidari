/** De onde é o link e como tocar dentro do app (Spotify e YouTube têm player próprio). */
export type MusicSource = 'spotify' | 'youtube' | 'outro'

export function sourceOf(url: string): MusicSource {
  try {
    const h = new URL(url).hostname.replace(/^www\./, '')
    if (h === 'open.spotify.com') return 'spotify'
    if (h === 'youtube.com' || h === 'm.youtube.com' || h === 'music.youtube.com' || h === 'youtu.be') return 'youtube'
  } catch {
    /* link inválido */
  }
  return 'outro'
}

/** Link do player para pôr na página, ou null quando não dá para tocar aqui (aí abre no site). */
export function embedUrl(url: string): string | null {
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return null
  }
  if (u.protocol !== 'https:') return null
  const h = u.hostname.replace(/^www\./, '')
  if (h === 'open.spotify.com') {
    // /playlist/ID, /album/ID, /track/ID, /episode/ID, /show/ID, /artist/ID (com ou sem /intl-pt/)
    const m = u.pathname.match(/\/(playlist|album|track|episode|show|artist)\/([A-Za-z0-9]+)/)
    return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}` : null
  }
  if (h === 'youtube.com' || h === 'm.youtube.com' || h === 'music.youtube.com') {
    const list = u.searchParams.get('list')
    const v = u.searchParams.get('v')
    if (v && /^[\w-]{6,20}$/.test(v)) return `https://www.youtube-nocookie.com/embed/${v}${list && /^[\w-]+$/.test(list) ? `?list=${list}` : ''}`
    if (list && /^[\w-]+$/.test(list)) return `https://www.youtube-nocookie.com/embed/videoseries?list=${list}`
    return null
  }
  if (h === 'youtu.be') {
    const id = u.pathname.slice(1)
    return /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null
  }
  return null
}
