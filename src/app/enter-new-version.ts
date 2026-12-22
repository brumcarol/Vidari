/**
 * Versão nova do app (22/12): se já estava baixada e esperando, ela entra na hora de abrir o VIDARI, antes de desenhar
 * qualquer coisa. Assim nada recarrega no meio do uso. Se algo demorar, o app abre normalmente com a versão que já tem.
 */
export async function enterNewVersion(timeout = 1500): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false
  const wait = <T,>(p: Promise<T>) => Promise.race([p, new Promise<undefined>((r) => setTimeout(() => r(undefined), timeout))])
  try {
    const waiting = (await wait(navigator.serviceWorker.getRegistration()))?.waiting
    if (!waiting) return false
    const changed = new Promise<true>((r) => navigator.serviceWorker.addEventListener('controllerchange', () => r(true), { once: true }))
    waiting.postMessage({ type: 'SKIP_WAITING' })
    if (!(await wait(changed))) return false
    window.location.reload()
    return true
  } catch {
    return false
  }
}
