const KEY = 'vidari:abriu-de-novo'

/** A falha é de um pedaço do app que não carregou (versão trocada no meio)? */
export const isStalePart = (e: unknown) => /dynamically imported module|importing a module script|error loading dynamically|preload css|module script failed|valid javascript mime/i.test(e instanceof Error ? e.message : String(e))

/**
 * Pega a versão nova do app: apaga só os arquivos do app guardados no aparelho e abre de novo.
 * Os registros dela, a entrada e o que espera para ser enviado não são tocados.
 */
export async function openFresh() {
  try {
    const names = await caches.keys()
    await Promise.all(names.filter((n) => n.includes('precache')).map((n) => caches.delete(n)))
    void navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => undefined)
  } catch {
    // sem acesso ao cache: só recarregar já ajuda
  }
  markRetry()
  window.location.reload()
}

/** Uma tentativa sozinha a cada 2 minutos, para nunca ficar recarregando sem parar. Só conta depois que os arquivos antigos saíram. */
export function mayRetry(now = Date.now()) {
  try {
    return now - Number(sessionStorage.getItem(KEY) ?? 0) >= 120_000
  } catch {
    return false
  }
}
export function markRetry(now = Date.now()) {
  try {
    sessionStorage.setItem(KEY, String(now))
    return true
  } catch {
    return false
  }
}
