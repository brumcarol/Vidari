import { useQuery } from '@tanstack/react-query'
import { newId } from '@/lib/id'
import { supabase } from './supabase-client'

/**
 * Fotos (lugares, pôsteres, capas, hobbies…).
 * Com o Supabase: vão para a pasta privada "midia", em <id da usuária>/<pasta>/<arquivo>, e o registro guarda "midia:<caminho>".
 * No modo local: viram uma imagem pequena guardada no próprio navegador.
 * Antes de enviar, a foto é reduzida no aparelho (lado maior até 1600 px, WebP), para caber no limite de 5 MB.
 */
export const MEDIA_PREFIX = 'midia:'
const MAX_SIDE = 1600
const LOCAL_SIDE = 900
const TYPES = ['image/jpeg', 'image/png', 'image/webp']

export class MediaError extends Error {}

async function shrink(file: File, side: number): Promise<Blob> {
  if (!TYPES.includes(file.type)) throw new MediaError('Use uma foto JPG, PNG ou WebP.')
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, side / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.85))
  if (!blob) throw new MediaError('Não deu para ler esta foto.')
  if (blob.size > 5 * 1024 * 1024) throw new MediaError('A foto ficou maior que 5 MB. Tente outra.')
  return blob
}

const toDataUrl = (b: Blob) =>
  new Promise<string>((ok, fail) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = () => fail(new MediaError('Não deu para ler esta foto.'))
    r.readAsDataURL(b)
  })

/** Envia a foto e devolve o que guardar no registro. */
export async function uploadPhoto(file: File, folder: string): Promise<string> {
  if (!supabase) return toDataUrl(await shrink(file, LOCAL_SIDE))
  const { data } = await supabase.auth.getUser()
  if (!data.user) throw new MediaError('Entre na sua conta para enviar fotos.')
  const path = `${data.user.id}/${folder}/${newId()}.webp`
  const { error } = await supabase.storage.from('midia').upload(path, await shrink(file, MAX_SIDE), { contentType: 'image/webp', upsert: false })
  if (error) throw new MediaError('Não deu para enviar a foto. Tente de novo.')
  return MEDIA_PREFIX + path
}

/** Apaga a foto do armazenamento (só as enviadas para o Supabase). */
export async function deletePhoto(ref: string | null | undefined) {
  if (!supabase || !ref?.startsWith(MEDIA_PREFIX)) return
  await supabase.storage.from('midia').remove([ref.slice(MEDIA_PREFIX.length)])
}

/** Endereço para mostrar a foto: link temporário (1 h) para as da pasta privada; os outros como estão. */
export function usePhotoUrl(ref: string | null | undefined): string | null {
  const isPrivate = !!ref?.startsWith(MEDIA_PREFIX)
  const q = useQuery({
    queryKey: ['midia', ref],
    enabled: isPrivate && !!supabase,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase!.storage.from('midia').createSignedUrl(ref!.slice(MEDIA_PREFIX.length), 3600)
      if (error) throw error
      return data.signedUrl
    },
  })
  if (!ref) return null
  if (isPrivate) return q.data ?? null
  return /^(data:image\/|https:\/\/)/.test(ref) ? ref : null
}

/* ---------- Áudio ("+ Som seu" na página Música) ---------- */
const AUDIO_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/webm']
const AUDIO_MAX = 5 * 1024 * 1024
/** No modo local o áudio fica no próprio navegador, que tem pouco espaço. */
const AUDIO_LOCAL_MAX = 1.5 * 1024 * 1024

/** Envia um áudio (até 5 MB) para a pasta privada e devolve o que guardar no registro. */
export async function uploadAudio(file: File, folder: string): Promise<string> {
  const type = file.type === 'audio/mp3' ? 'audio/mpeg' : file.type
  if (!AUDIO_TYPES.includes(file.type) && !/\.(mp3|m4a|aac|ogg|wav|webm)$/i.test(file.name)) throw new MediaError('Use um áudio MP3, M4A, OGG ou WAV.')
  if (file.size > AUDIO_MAX) throw new MediaError('O áudio passa de 5 MB. Corte um trecho menor (1 a 2 minutos bastam: ele repete sozinho).')
  if (!supabase) {
    if (file.size > AUDIO_LOCAL_MAX) throw new MediaError('No modo local, use um áudio de até 1,5 MB.')
    return toDataUrl(file)
  }
  const { data } = await supabase.auth.getUser()
  if (!data.user) throw new MediaError('Entre na sua conta para enviar sons.')
  const ext = (file.name.match(/\.(\w{2,4})$/)?.[1] ?? 'mp3').toLowerCase()
  const path = `${data.user.id}/${folder}/${newId()}.${ext}`
  const { error } = await supabase.storage.from('midia').upload(path, file, { contentType: AUDIO_TYPES.includes(type) ? type : 'audio/mpeg', upsert: false })
  if (error) throw new MediaError('Não deu para enviar o som. Tente de novo.')
  return MEDIA_PREFIX + path
}

/** Endereço para tocar um arquivo guardado (link temporário de 1 h para os da pasta privada). */
export async function mediaUrl(ref: string): Promise<string> {
  if (!ref.startsWith(MEDIA_PREFIX)) return ref
  if (!supabase) throw new MediaError('Sem conexão com a sua conta.')
  const { data, error } = await supabase.storage.from('midia').createSignedUrl(ref.slice(MEDIA_PREFIX.length), 3600)
  if (error) throw error
  return data.signedUrl
}
