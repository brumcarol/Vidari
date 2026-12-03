/**
 * Erro de aplicação com mensagem amigável em português.
 * kind:
 *  - 'network'  → falha de conexão/servidor indisponível: pode tentar de novo sozinho
 *  - 'rejected' → o servidor recusou (dado inválido, permissão): precisa de atenção
 */
export class AppError extends Error {
  constructor(
    public readonly userMessage: string,
    public readonly kind: 'network' | 'rejected' = 'rejected',
    options?: { cause?: unknown },
  ) {
    super(userMessage, options)
    this.name = 'AppError'
  }
}

export function isNetworkError(err: unknown): boolean {
  if (err instanceof AppError) return err.kind === 'network'
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  return err instanceof TypeError && /fetch|network|load failed/i.test(err.message)
}

export function toUserMessage(err: unknown): string {
  if (err instanceof AppError) return err.userMessage
  if (isNetworkError(err)) return 'Sem conexão com o servidor. Verifique sua internet.'
  return 'Algo deu errado. Tente novamente.'
}
