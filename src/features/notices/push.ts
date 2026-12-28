import { supabase } from '@/data/supabase-client'
import type { Notice } from '@/domain/notices'

/** O que este aparelho consegue fazer com avisos. */
export type PushState = 'local' | 'sem-suporte' | 'instalar' | 'bloqueado' | 'desligado' | 'ligado'
const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const installed = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const registration = async () => (await navigator.serviceWorker.getRegistration()) ?? null
const raw = (b: ArrayBuffer | null) => btoa(String.fromCharCode(...new Uint8Array(b!))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export async function pushState(): Promise<PushState> {
  if (!supabase) return 'local'
  if (ios() && !installed()) return 'instalar'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'sem-suporte'
  if (Notification.permission === 'denied') return 'bloqueado'
  const sub = await (await registration())?.pushManager.getSubscription()
  if (!sub) return 'desligado'
  const { data } = await supabase.from('push_subscriptions').select('id').eq('endpoint', sub.endpoint).maybeSingle()
  return data ? 'ligado' : 'desligado'
}
const call = async <T>(acao: string): Promise<T> => {
  const { data, error } = await supabase!.functions.invoke('avisos', { body: { acao } })
  if (error) throw new Error('A parte dos avisos no Supabase ainda não respondeu. Se acabou de configurar, espere um minuto e tente de novo.')
  return data as T
}
export async function turnOn() {
  // a pergunta do navegador precisa vir logo depois do toque dela
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('O navegador não deixou mostrar avisos. Libere nas permissões do Vidari e tente de novo.')
  const reg = await registration()
  if (!reg) throw new Error('O app ainda está terminando de instalar. Feche, abra de novo e tente.')
  const { chave } = await call<{ chave: string }>('chave')
  const key = Uint8Array.from(atob(chave.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
  const old = await reg.pushManager.getSubscription()
  // ligado antes com outra chave: refaz
  if (old && raw(old.options.applicationServerKey) !== chave) await old.unsubscribe()
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  const { error } = await supabase!.from('push_subscriptions').upsert({ endpoint: sub.endpoint, p256dh: raw(sub.getKey('p256dh')), auth: raw(sub.getKey('auth')), device: (/iphone|ipad|android|windows|mac/i.exec(navigator.userAgent)?.[0] ?? 'aparelho').slice(0, 80) }, { onConflict: 'endpoint' })
  if (error) {
    await sub.unsubscribe()
    throw new Error('Não deu para guardar este aparelho. Tente de novo.')
  }
}
export async function turnOff() {
  const sub = await (await registration())?.pushManager.getSubscription()
  if (!sub) return
  await supabase?.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe()
}
export const testPush = async () => (await call<{ enviados: number }>('teste')).enviados
/** Algum aparelho dela recebe avisos? (o computador também atualiza a lista que o celular vai receber) */
export async function anyDevice(): Promise<boolean> {
  if (!supabase) return false
  const { count, error } = await supabase.from('push_subscriptions').select('id', { count: 'exact', head: true })
  return !error && !!count
}
export async function sendQueue(list: Notice[]) {
  const { error } = await supabase!.rpc('push_replace', { items: list })
  if (error) throw error
}
