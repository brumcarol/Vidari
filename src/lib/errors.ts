/** Erro de aplicação com mensagem amigável em português para exibir à usuária. */
export class AppError extends Error {
  constructor(
    public readonly userMessage: string,
    options?: { cause?: unknown },
  ) {
    super(userMessage, options)
    this.name = 'AppError'
  }
}

export function toUserMessage(err: unknown): string {
  if (err instanceof AppError) return err.userMessage
  if (err instanceof TypeError && /fetch/i.test(err.message)) return 'Sem conexão com o servidor. Verifique sua internet.'
  return 'Algo deu errado. Tente novamente.'
}
