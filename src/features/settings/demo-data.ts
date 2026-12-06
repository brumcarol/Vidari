import { getAdapter } from '@/data'
import { LocalDevAdapter } from '@/data/local-dev-adapter'
import { addDaysISO, todayISO, weekdayOfISO } from '@/lib/format'
import type { NewRecord } from '@/data/collections'
import type { HouseTask } from '@/domain/entities'
import { routineFieldsOf } from '@/domain/house'

/**
 * EXEMPLOS DE DEMONSTRAÇÃO (apenas no modo local temporário).
 * Servem para ver o Dashboard funcionando. São fictícios, ficam marcados
 * e podem ser apagados a qualquer momento. Nunca são enviados ao Supabase.
 */
const KEY = 'vidari:dev:demo-ids'

export const canUseDemo = () => getAdapter() instanceof LocalDevAdapter

export function hasDemo(): boolean {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]').length > 0
  } catch {
    return false
  }
}

export async function loadDemo() {
  const db = getAdapter()
  if (!(db instanceof LocalDevAdapter)) throw new Error('Exemplos só existem no modo local.')
  const t = todayISO()
  const ids: [string, string][] = []
  const add = async <C extends Parameters<typeof db.insert>[0]>(c: C, data: Parameters<typeof db.insert<C>>[1]) => {
    const r = await db.insert(c, data)
    ids.push([c, (r as { id: string }).id])
    return r as { id: string }
  }
  await add('tasks', { title: 'Revisar orçamento do mês (exemplo)', area: 'pendencias', pillar: 'financas', status: 'pendente', priority: 'alta', dueDate: addDaysISO(t, -2), position: 0 })
  await add('tasks', { title: 'Resumo do capítulo 4 (exemplo)', area: 'pendencias', pillar: 'estudos', status: 'em_andamento', dueDate: addDaysISO(t, 3), position: 1 })
  await add('tasks', { title: 'Marcar exame (exemplo)', area: 'pendencias', pillar: 'saude', status: 'pendente', position: 2 })
  await add('tasks', { title: 'Regar as plantas (exemplo)', area: 'casa', status: 'pendente', dueDate: t, position: 0 })
  await add('tasks', { title: 'Trocar roupa de cama (exemplo)', area: 'casa', status: 'pendente', priority: 'media', dueDate: addDaysISO(t, -weekdayOfISO(t) + 2), recurrence: 'FREQ=WEEKLY;BYDAY=TU', views: ['semana', 'dia'], position: 1 })
  await add('tasks', { title: 'Pagar conta de luz (exemplo)', area: 'financas', pillar: 'financas', status: 'pendente', priority: 'alta', dueDate: t, recurrence: 'FREQ=MONTHLY', position: 1 })
  await add('tasks', { title: 'Hidratação capilar (exemplo)', area: 'beleza', pillar: 'beleza', status: 'pendente', dueDate: t, position: 0 })
  await add('events', { title: 'Aula on-line (exemplo)', pillar: 'estudos', date: t, startTime: '09:30', endTime: '11:00', allDay: false })
  await add('events', { title: 'Reunião do projeto (exemplo)', date: t, startTime: '10:30', endTime: '11:30', allDay: false, views: ['semana', 'dia'] })
  await add('events', { title: 'Consulta de rotina (exemplo)', kind: 'consulta', pillar: 'saude', date: addDaysISO(t, 1), startTime: '15:00', allDay: false })
  await add('events', { title: 'Terapia semanal (exemplo)', kind: 'consulta', pillar: 'saude', date: addDaysISO(t, -7), startTime: '18:00', allDay: false, recurrence: 'FREQ=WEEKLY' })
  await add('events', { title: 'Aniversário da Ana (exemplo)', kind: 'aniversario', date: addDaysISO(t, 3), allDay: true, recurrence: 'FREQ=YEARLY' })
  await add('events', { title: 'Ritual da lua (exemplo)', pillar: 'espiritualidade', date: addDaysISO(t, 4), startTime: '21:00', allDay: false })
  const agua = await add('habits', { name: 'Beber 2 L de água (exemplo)', pillar: 'saude', weekdays: [], archived: false, position: 0 })
  await add('habits', { name: 'Leitura (exemplo)', pillar: 'estudos', weekdays: [], archived: false, position: 1 })
  await add('habits', { name: 'Meditação (exemplo)', pillar: 'espiritualidade', weekdays: [], archived: false, position: 2 })
  const academia = await add('habits', { name: 'Academia (exemplo)', pillar: 'saude', frequency: 'semanal', weekdays: [1, 3, 5], archived: false, position: 3 })
  const ingles = await add('habits', { name: 'Estudar inglês (exemplo)', pillar: 'estudos', frequency: 'semanal', target: 2, weekdays: [], archived: false, position: 4 })
  await add('habits', { name: 'Dia de spa (exemplo)', pillar: 'beleza', frequency: 'mensal', target: 2, weekdays: [], archived: false, position: 5 })
  for (let d = 1; d <= 12; d++) {
    const day = addDaysISO(t, -d)
    if (d % 4 !== 0) await add('habit_logs', { habitId: agua.id, date: day, done: true })
    if ([1, 3, 5].includes(weekdayOfISO(day)) && d % 5 !== 0) await add('habit_logs', { habitId: academia.id, date: day, done: true })
    if (d === 2 || d === 6) await add('habit_logs', { habitId: ingles.id, date: day, done: true })
  }
  const skin = await add('mini_routines', {
    title: 'Skincare da manhã (exemplo)',
    pillar: 'beleza',
    position: 0,
    steps: [
      { id: 'sk1', title: 'Lavar o rosto', product: 'sabonete facial', minutes: 2 },
      { id: 'sk2', title: 'Tônico', product: 'tônico de rosas', minutes: 1 },
      { id: 'sk3', title: 'Hidratante', product: 'gel-creme', minutes: 2 },
      { id: 'sk4', title: 'Protetor solar', product: 'FPS 50', minutes: 1 },
    ],
  })
  await add('routine_blocks', {
    title: 'Rotina matinal (exemplo)',
    startTime: '07:15',
    weekdays: [],
    position: 0,
    pillar: 'beleza',
    spiritual: false,
    steps: [
      { id: 'rm1', title: 'Escovar os dentes', minutes: 3 },
      { id: 'rm2', title: '', miniId: skin.id },
      { id: 'rm3', title: 'Meditar', minutes: 10 },
    ],
  })
  await add('routine_blocks', { title: 'Despertar e alongar (exemplo)', startTime: '07:00', weekdays: [], position: 0, habitId: agua.id, pillar: 'saude', spiritual: false })
  await add('routine_blocks', { title: 'Estudos (exemplo)', startTime: '09:30', weekdays: [], position: 1, pillar: 'estudos', spiritual: false })
  await add('routine_blocks', { title: 'Momento espiritual (exemplo)', startTime: '21:00', weekdays: [], position: 2, pillar: 'espiritualidade', spiritual: true })
  await add('routine_blocks', { title: 'Feira (exemplo)', startTime: '08:00', frequency: 'semanal', weekdays: [6], position: 3, pillar: null, spiritual: false })
  await add('routine_blocks', { title: 'Faxina geral (exemplo)', frequency: 'mensal', weekdays: [], monthDays: [(Number(t.slice(8)) % 28) + 1], position: 4, pillar: null, spiritual: false })
  await add('routine_blocks', { title: 'Cortar o cabelo (exemplo)', frequency: 'mensal', weekdays: [], target: 1, position: 5, pillar: 'beleza', spiritual: false })
  const goal = await add('goals', { title: 'Reserva de emergência (exemplo)', pillar: 'financas', status: 'em_andamento', progress: 0, measure: { kind: 'manual' }, target: 6000, current: 2100, unit: 'reais', why: 'Ter tranquilidade para imprevistos. (exemplo)', targetDate: addDaysISO(t, 180) })
  await add('goals', { title: 'Beber água 20 dias no mês (exemplo)', pillar: 'saude', status: 'em_andamento', progress: 0, measure: { kind: 'habito', refId: agua.id, per: 'mes' }, target: 20, unit: 'dias' })
  const proj = await add('projects', { title: 'Organizar documentos (exemplo)', pillar: 'financas', status: 'em_andamento', goalId: goal.id, dueDate: addDaysISO(t, 20) })
  await add('tasks', { title: 'Separar comprovantes (exemplo)', area: 'projetos', pillar: 'financas', status: 'pendente', projectId: proj.id, dueDate: addDaysISO(t, 5), position: 0 })
  // Casa: cômodos, catálogo (parte na rotina) e wishlist da casa
  const cozinha = await add('house_rooms', { name: 'Cozinha (exemplo)', icon: '🍳', color: '#d0874a', position: 0 })
  const banheiro = await add('house_rooms', { name: 'Banheiro (exemplo)', icon: '🛁', color: '#4a8fb8', position: 1 })
  const houseTask = async (data: NewRecord<'house_tasks'>, onRoutine: boolean) => {
    const r = await add('house_tasks', data)
    if (onRoutine) await add('routine_blocks', { ...routineFieldsOf({ ...data, id: r.id } as HouseTask), spiritual: false, pillar: null, exdates: [], position: 10 })
  }
  const wd = weekdayOfISO(t)
  const houseBase = { weekdays: [], monthDays: [], steps: [], products: [] }
  await houseTask({ ...houseBase, title: 'Lavar a louça (exemplo)', roomId: cozinha.id, frequency: 'diario', period: 'noite', minutes: 15, products: ['detergente', 'esponja'], position: 0 }, true)
  await houseTask(
    {
      ...houseBase,
      title: 'Limpar o fogão (exemplo)',
      roomId: cozinha.id,
      frequency: 'semanal',
      weekdays: [wd],
      minutes: 25,
      effort: 'medio',
      description: 'Tirar as grades e deixar de molho em água quente com detergente.',
      steps: [
        { id: 'f1', title: 'Grades de molho' },
        { id: 'f2', title: 'Bicarbonato na mesa' },
        { id: 'f3', title: 'Esfregar e secar' },
      ],
      products: ['desengordurante', 'bicarbonato'],
      cautions: 'Fogão frio. Não misturar cloro com vinagre.',
      position: 1,
    },
    true,
  )
  if (wd >= 2) await houseTask({ ...houseBase, title: 'Lavar o banheiro (exemplo)', roomId: banheiro.id, frequency: 'semanal', weekdays: [wd - 2], minutes: 40, position: 2 }, true)
  await houseTask({ ...houseBase, title: 'Limpar a geladeira (exemplo)', roomId: cozinha.id, frequency: 'mensal', monthDays: [10], minutes: 40, position: 3 }, false)
  await add('wishlist_items', { title: 'Organizador de gaveta (exemplo)', area: 'casa', roomId: cozinha.id, priority: 'alta', price: 59, status: 'quero', position: 0 })
  // Explorar: um lugar para conhecer, um com visita marcada (no Calendário) e um visitado
  const placeBase = { photos: [], links: [], tags: [], review: {} }
  await add('places', { ...placeBase, name: 'Café com jardim (exemplo)', kind: 'Café', city: 'Centro', price: '$$', tags: ['ótimo de manhã'], status: 'quero', position: 0 })
  const visita = await add('events', { title: 'Visita: Museu de arte (exemplo)', date: addDaysISO(t, 9), startTime: '14:00', endTime: '16:00', allDay: false, notes: 'Explorar' })
  await add('places', { ...placeBase, name: 'Museu de arte (exemplo)', kind: 'Museu', city: 'Centro', hours: 'ter a dom, 10h–18h', price: 'grátis às terças', status: 'planejado', visitEventId: visita.id, position: 1 })
  await add('places', { ...placeBase, name: 'Livraria antiga (exemplo)', kind: 'Livraria', city: 'Bairro Alto', status: 'visitado', visitedOn: addDaysISO(t, -30), rating: 5, review: { liked: 'O café do segundo andar.', again: 'sim' }, position: 2 })
  // Inspirações: Beleza › Cabelo › Penteados (links de exemplo, sem conta de ninguém)
  const cabelo = await add('inspirations', { name: 'Cabelo (exemplo)', pillar: 'beleza', links: {}, favorite: false, position: 0 })
  await add('inspirations', { name: 'Penteados (exemplo)', parentId: cabelo.id, pillar: 'beleza', description: 'Para festas e para o dia a dia.', links: { pinterest: { url: 'https://www.pinterest.com/', label: 'pasta (exemplo)' }, youtube: { url: 'https://www.youtube.com/', label: 'playlist (exemplo)' } }, favorite: true, position: 0 })
  await add('inspirations', { name: 'Cortes (exemplo)', parentId: cabelo.id, pillar: 'beleza', links: {}, favorite: false, position: 1 })
  await add('inspirations', { name: 'Decoração (exemplo)', area: 'casa', links: {}, favorite: false, position: 1 })
  localStorage.setItem(KEY, JSON.stringify(ids))
}

export async function clearDemo() {
  const db = getAdapter()
  const ids = JSON.parse(localStorage.getItem(KEY) ?? '[]') as [Parameters<typeof db.remove>[0], string][]
  for (const [c, id] of ids) await db.remove(c, id).catch(() => undefined)
  localStorage.removeItem(KEY)
}
