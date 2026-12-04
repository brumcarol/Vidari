import { describe, expect, it } from 'vitest'
import { embedUrl, sourceOf } from './embed'

describe('links de música', () => {
  it('reconhece Spotify e YouTube', () => {
    expect(sourceOf('https://open.spotify.com/playlist/37i9dQZF1DX4sWSpwq3LiO')).toBe('spotify')
    expect(sourceOf('https://www.youtube.com/watch?v=jfKfPfyJRdk')).toBe('youtube')
    expect(sourceOf('https://youtu.be/jfKfPfyJRdk')).toBe('youtube')
    expect(sourceOf('https://soundcloud.com/x')).toBe('outro')
    expect(sourceOf('nada')).toBe('outro')
  })
  it('monta o player do Spotify (com ou sem /intl-pt/)', () => {
    expect(embedUrl('https://open.spotify.com/playlist/37i9dQZF1DX4sWSpwq3LiO?si=abc')).toBe('https://open.spotify.com/embed/playlist/37i9dQZF1DX4sWSpwq3LiO')
    expect(embedUrl('https://open.spotify.com/intl-pt/album/4aawyAB9vmqN3uQ7FjRGTy')).toBe('https://open.spotify.com/embed/album/4aawyAB9vmqN3uQ7FjRGTy')
  })
  it('monta o player do YouTube: vídeo, playlist e youtu.be', () => {
    expect(embedUrl('https://www.youtube.com/watch?v=jfKfPfyJRdk')).toBe('https://www.youtube-nocookie.com/embed/jfKfPfyJRdk')
    expect(embedUrl('https://www.youtube.com/playlist?list=PL123abc')).toBe('https://www.youtube-nocookie.com/embed/videoseries?list=PL123abc')
    expect(embedUrl('https://youtu.be/jfKfPfyJRdk')).toBe('https://www.youtube-nocookie.com/embed/jfKfPfyJRdk')
  })
  it('não toca aqui links de outros sites nem sem https', () => {
    expect(embedUrl('https://soundcloud.com/x')).toBeNull()
    expect(embedUrl('http://open.spotify.com/playlist/abc')).toBeNull()
    expect(embedUrl('javascript:alert(1)')).toBeNull()
  })
})
