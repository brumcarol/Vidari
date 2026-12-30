import type { Book, Habit } from './entities'
import { parseQuickExpense, type QuickExpense } from './quick-expense'
import { addDaysISO, weekdayOfISO } from '@/lib/format'
import { fold } from '@/lib/search'

/** Escreva do seu jeito (28/12): o que ela escreveu, já separado para o lugar certo. O que não dá para reconhecer vai para a Caixa de entrada. */
export type QuickKind = 'leitura' | 'gasto' | 'compromisso' | 'rotina' | 'pendencia' | 'habito' | 'compra' | 'caixa'
export interface QuickRead { bookId: string | null; pages: number | null; toPage: number | null }
export interface QuickEvent { title: string; date: string; time: string | null }
/** “lavar roupa toda segunda”, “beber água todo dia às 9h”, “pagar a faxina todo dia 5” */
export interface QuickRepeat { title: string; frequency: 'diaria' | 'semanal' | 'mensal'; weekdays: number[]; monthDays: number[]; time: string | null; label: string }
export interface QuickParse { kind: QuickKind; repeat: QuickRepeat | null; read: QuickRead; expense: QuickExpense; event: QuickEvent; habitId: string | null; buy: string[] }
export interface QuickContext { books: Pick<Book, 'id' | 'title' | 'status'>[]; habits: Pick<Habit, 'id' | 'name'>[]; methods: string[]; today: string }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'a', 'o', 'as', 'os', 'e', 'em', 'no', 'na', 'com', 'para', 'pra', 'um', 'uma', 'hoje', 'ja', 'eu', 'meu', 'minha', 'ao', 'por', 'dia'])
const IRREGULAR: Record<string, string> = { li: 'ler', fiz: 'fazer', fui: 'ir', escrevi: 'escrever', dormi: 'dormir', lavei: 'lavar', orei: 'orar', rezei: 'rezar' }
const words = (s: string) => fold(s).split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w)).map((w) => IRREGULAR[w] ?? w)
/** “bebi” e “beber”, “meditei” e “meditar”: o mesmo começo. */
const alike = (a: string, b: string) => {
  if (a === b) return true
  let n = 0
  while (n < a.length && n < b.length && a[n] === b[n]) n++
  return n >= 3 && n >= Math.min(a.length, b.length) - 3 && n >= Math.ceil(Math.min(a.length, b.length) * 0.6)
}

export function findHabit(text: string, habits: QuickContext['habits']): string | null {
  const t = words(text)
  if (!t.length) return null
  let best: { id: string; n: number } | null = null
  for (const h of habits) {
    const w = words(h.name)
    if (!w.length) continue
    const hit = t.filter((x) => w.some((y) => alike(x, y))).length
    // tudo o que ela escreveu tem de estar no nome do hábito, e pelo menos metade do nome no que ela escreveu
    if (hit === t.length && w.filter((y) => t.some((x) => alike(x, y))).length * 2 >= w.length && (!best || hit > best.n)) best = { id: h.id, n: hit }
  }
  return best?.id ?? null
}

/** terminam como verbo, mas não são */
const NOT_VERB = /^(?:lugar|colar|celular|par|mar|bar|jantar|flor|cor|amor|melhor|maior|menor|pior|calor|valor|valor|senhor|computador|professor|doutor|mulher|talher|qualquer|por|ter|ser|cobertor|ventilador|secador|favor|horror|humor|autor|setor|motor|tambor|sabor|dor|algar|altar|exemplar|familiar|escolar|popular|similar|particular)\b/
const WEEK: [RegExp, number][] = [[/domingo/, 0], [/segunda(?:-feira)?/, 1], [/terca(?:-feira)?/, 2], [/quarta(?:-feira)?/, 3], [/quinta(?:-feira)?/, 4], [/sexta(?:-feira)?/, 5], [/sabado/, 6]]
const pad = (n: number) => String(n).padStart(2, '0')
const valid = (iso: string) => !Number.isNaN(Date.parse(iso)) && new Date(`${iso}T12:00:00Z`).toISOString().slice(0, 10) === iso

/** “dentista dia 5 às 14h”, “almoço sábado”, “prova 12/03 9:30”: o dia, a hora e o nome. Sem dia nem hora, null. */
export function parseQuickEvent(text: string, today: string): QuickEvent | null {
  let t = ` ${text.replace(/\s+/g, ' ').trim()} `
  let hit = false
  // procura sem acento, mas corta no texto dela (o fold não muda o tamanho das letras do português)
  const take = (re: RegExp) => {
    const m = fold(t).match(re)
    if (!m || m.index == null) return null
    hit = true
    t = `${t.slice(0, m.index)} ${t.slice(m.index + m[0].length)}`
    return m
  }
  let date: string | null = null
  const full = take(/(?:\s(?:no )?dia)?\s(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?=[\s,.])/)
  if (full) {
    const at = (y: number) => `${y}-${pad(+full[2]!)}-${pad(+full[1]!)}`
    const y = +(full[3] ?? today.slice(0, 4))
    date = !full[3] && at(y) < today ? at(y + 1) : at(y)
  } else if (take(/\sdepois de amanha(?=[\s,.])/)) date = addDaysISO(today, 2)
  else if (take(/\samanha(?=[\s,.])/)) date = addDaysISO(today, 1)
  else if (take(/\shoje(?=[\s,.])/)) date = today
  else {
    const d = take(/\s(?:no )?dia (\d{1,2})(?=[\s,.])/)
    if (d && +d[1]! >= 1 && +d[1]! <= 31) {
      let [y, m] = [Number(today.slice(0, 4)), Number(today.slice(5, 7))]
      if (+d[1]! < Number(today.slice(8))) m++
      for (let i = 0; i < 12; i++) {
        if (m > 12) {
          m = 1
          y++
        }
        date = `${y}-${pad(m)}-${pad(+d[1]!)}`
        if (valid(date)) break
        m++
      }
    } else for (const [re, n] of WEEK) {
      if (!take(new RegExp(`\\s(?:n[oa] |nest[ea] |proxim[oa] )*${re.source}(?=[\\s,.])`))) continue
      date = addDaysISO(today, (n - weekdayOfISO(today) + 7) % 7 || 7)
      break
    }
  }
  if (date && !valid(date)) date = null
  let time: string | null = null
  const h = take(/\s(?:as |a |das )?(\d{1,2})(?:h|:)(\d{2})?(?:min)?(?=[\s,.])/) ?? take(/\sas (\d{1,2})(?=[\s,.])/) ?? (take(/\s(?:ao )?meio[- ]dia(?=[\s,.])/) ? (['', '12', '00'] as string[]) : null)
  if (h && +h[1]! <= 23 && +(h[2] ?? 0) <= 59) time = `${pad(+h[1]!)}:${h[2] ?? '00'}`
  if (!hit || (!date && !time)) return null
  const title = t.replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').trim().replace(/^[,.\s]+|[,.\s]+$/g, '').replace(/^(?:tenho|marcar|marquei|lembrar de|vou ter)\s+/i, '').replace(/\s+(?:as|às|no|na|em)$/i, '').trim()
  return title ? { title: cap(title).slice(0, 300), date: date ?? today, time } : null
}

const WEEK_SAY = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
/** O que se repete: o nome sem a repetição, e quando. */
export function parseQuickRepeat(text: string): QuickRepeat | null {
  let t = ` ${text.replace(/\s+/g, ' ').trim()} `
  const take = (re: RegExp) => {
    const m = fold(t).match(re)
    if (!m || m.index == null) return null
    t = `${t.slice(0, m.index)} ${t.slice(m.index + m[0].length)}`
    return m
  }
  const day = '(?:domingos?|segundas?|tercas?|quartas?|quintas?|sextas?|sabados?)(?:-feiras?)?'
  const end = '(?=[\\s,.])'
  const has = { frequency: 'diaria' as QuickRepeat['frequency'], weekdays: [] as number[], monthDays: [] as number[] }
  const month = take(new RegExp(`\\s(?:todo|cada) dia (\\d{1,2})(?: do mes)?${end}`)) ?? take(new RegExp(`\\stodo mes(?: n?o? ?dia (\\d{1,2}))?${end}`))
  if (month) {
    const n = Number(month[1])
    has.frequency = 'mensal'
    if (n >= 1 && n <= 31) has.monthDays = [n]
  } else {
    const week = take(new RegExp(`\\s(?:tod[ao]s?|cada)(?: [ao]s?)? (${day}(?:(?:,| e|, e) (?:tod[ao]s? )?(?:[ao]s? )?${day})*)${end}`)) ?? take(new RegExp(`\\s[ao]s ((?:domingos|segundas|tercas|quartas|quintas|sextas|sabados)(?:-feiras)?(?:(?:,| e|, e) (?:[ao]s )?${day})*)${end}`))
    if (week) {
      has.frequency = 'semanal'
      has.weekdays = WEEK.filter(([re]) => re.test(week[1]!)).map(([, n]) => n)
    } else if (take(new RegExp(`\\s(?:toda semana|semanalmente|uma vez por semana)${end}`))) has.frequency = 'semanal'
    else if (!take(new RegExp(`\\s(?:todo (?:santo )?dia|todos os dias|diariamente|toda (?:manha|tarde|noite))${end}`))) return null
  }
  const at = parseQuickEvent(t.trim(), '2000-01-01')
  const title = at?.time ? at.title : cap(t.replace(/\s+/g, ' ').trim().replace(/^[,.\s]+|[,.\s]+$/g, ''))
  if (!title) return null
  const label = has.frequency === 'diaria' ? 'todo dia' : has.frequency === 'mensal' ? (has.monthDays[0] ? `todo dia ${has.monthDays[0]}` : 'uma vez por mês') : has.weekdays.length ? has.weekdays.map((d) => WEEK_SAY[d]).join(', ') : 'uma vez por semana'
  return { title: title.slice(0, 200), ...has, time: at?.time ?? null, label }
}

const read = (f: string, books: QuickContext['books']): QuickRead | null => {
  const to = f.match(/(?:ate|estou|parei|cheguei|na|pagina)\D{0,18}\bpag(?:ina)?s?\.?\s*(\d{1,5})/) ?? f.match(/(?:parei|cheguei|estou) na (\d{1,5})\b/)
  const n = f.match(/(\d{1,4})\s*(?:pag|pg)/)
  const verb = /\b(li|lendo|leitura)\b/.test(f)
  if (!to && !n) return null
  if (!verb && !/\bpag|\bpg/.test(f)) return null
  const reading = books.filter((b) => b.status === 'lendo')
  // o livro que ela citou; sem citar, o único que está lendo (ou ela escolhe)
  const named = [...reading, ...books].find((b) => { const t = fold(b.title); return t.length > 2 && f.includes(t) }) ?? reading.find((b) => words(b.title).filter((w) => w.length > 4).some((w) => words(f).includes(w)))
  return { bookId: named?.id ?? (reading.length === 1 ? reading[0]!.id : null), pages: to ? null : Number(n![1]), toPage: to ? Number(to[1]) : null }
}

export function parseQuick(text: string, ctx: QuickContext): QuickParse {
  const raw = text.replace(/\s+/g, ' ').trim()
  const f = fold(raw)
  const expense = parseQuickExpense(raw.replace(/\b(?:gastei|paguei|custou|deu)\s+(?=\d)/i, 'R$$ '), ctx.methods, ctx.today)
  const r = read(f, ctx.books)
  const habitId = findHabit(raw, ctx.habits)
  const event = parseQuickEvent(raw, ctx.today)
  const want = raw.match(/^(?:preciso |tenho que |tem que |lembrar de )?(?:comprar|repor)\s+(.+)$/i) ?? raw.match(/^(?:acabou|acabaram|falta|faltam|esta acabando|está acabando)\s+(?:[oa]s?\s+)?(.+)$/i)
  const buy = (want?.[1] ?? raw).split(/,|\s+e\s+/i).map((x) => x.replace(/^(?:mais |[oa]s? )/i, '').trim()).filter(Boolean).map(cap).slice(0, 20)
  const paid = expense.amount != null && (/\b(gastei|paguei|comprei|custou|reais|conto|contos|pix|credito|debito)\b/.test(f) || /r\$/.test(f) || /\d+[.,]\d{2}(?!\d)/.test(f))
  const repeat = parseQuickRepeat(raw)
  // uma coisa para fazer (começa com um verbo): “renovar a carteirinha”. O resto que não reconheço fica na Caixa de entrada
  const todo = /^(?:preciso |tenho que |tenho de |tem que |lembrar de )?[a-z]{2,}(?:ar|er|ir|or)(?:-l[ao]s?)?\s+\S/.test(f) && !NOT_VERB.test(f)
  const kind: QuickKind = r ? 'leitura' : want && !paid ? 'compra' : paid ? 'gasto' : repeat ? (repeat.frequency === 'diaria' && !repeat.time ? 'habito' : 'rotina') : habitId && !(event && event.date > ctx.today) ? 'habito' : event ? 'compromisso' : todo ? 'pendencia' : 'caixa'
  return { kind, repeat, read: r ?? { bookId: null, pages: null, toPage: null }, expense, event: event ?? { title: cap(raw).slice(0, 300), date: ctx.today, time: null }, habitId, buy }
}
