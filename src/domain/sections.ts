/**
 * Seções dentro de um texto livre (as notas das páginas). Cada seção começa com uma linha “## Título”.
 * O texto que vem antes da primeira seção é a seção “Geral” — assim, as notas antigas viram a primeira seção sem mudar nada no banco.
 */
export type TextSection = { title: string; body: string }

const HEAD = /^##\s+(.*)$/

export function splitSections(text: string): TextSection[] {
  const out: { title: string; lines: string[] }[] = [{ title: '', lines: [] }]
  for (const line of text.split('\n')) {
    const m = HEAD.exec(line)
    if (m) out.push({ title: (m[1] ?? '').trim() || 'Seção', lines: [] })
    else out[out.length - 1]!.lines.push(line)
  }
  const list = out.map((s) => ({ title: s.title, body: s.lines.join('\n').replace(/^\n+|\n+$/g, '') }))
  // A “Geral” só aparece quando tem texto ou quando não há outra seção.
  return list.length > 1 && !list[0]!.body.trim() ? list.slice(1) : list
}

export function joinSections(list: TextSection[]): string {
  return list
    .map((s) => (s.title ? `## ${s.title.replace(/\n/g, ' ').trim() || 'Seção'}\n${s.body}` : s.body))
    .join('\n\n')
    .trim()
}
