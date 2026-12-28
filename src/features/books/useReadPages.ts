import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import { toast } from '@/design-system/components/Toaster'
import { logPage } from '@/domain/books'
import type { Book, ReadingEntry } from '@/domain/entities'
import { todayISO } from '@/lib/format'
import { newId } from '@/lib/id'

/** “Li mais 20 páginas” ou “parei na 120”: um registro no Diário de leitura e a página atual do livro, com Desfazer (28/12). */
export function useReadPages() {
  const insert = useInsert('reading_entries')
  const remove = useRemove('reading_entries')
  const update = useUpdate('books')
  return (book: Book, r: { pages?: number | null; toPage?: number | null }) => {
    const today = todayISO()
    const from = book.currentPage ?? 0
    const page = Math.max(0, Math.min(Math.round(r.toPage ?? from + (r.pages ?? 0)), book.pages ?? 30000))
    if (page <= from) return void toast({ message: `Você já está na página ${from} de ${book.title}.` })
    const data = { bookId: book.id, date: today, page, pageFrom: from, minutes: null, topic: null, chapter: null, body: null, feelings: [], liked: null, disliked: null, reflections: null, quotes: [], photos: [] }
    const id = newId()
    insert.mutate({ ...data, id })
    update.mutate({ id: book.id, patch: logPage(book, page, today, newId().slice(0, 8)) })
    toast({
      message: `${page - from} ${page - from === 1 ? 'página' : 'páginas'} em ${book.title}. Agora na ${page}.`,
      action: {
        label: 'Desfazer',
        onClick: () => {
          remove.mutate({ ...data, id } as unknown as ReadingEntry, 'Leitura desfeita')
          update.mutate({ id: book.id, patch: { currentPage: book.currentPage ?? null, readingLog: book.readingLog, status: book.status, startedOn: book.startedOn ?? null } })
        },
      },
    })
  }
}
