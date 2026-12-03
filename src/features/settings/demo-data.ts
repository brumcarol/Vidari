import { getAdapter } from '@/data'
import { LocalDevAdapter } from '@/data/local-dev-adapter'
import { addDaysISO, todayISO } from '@/lib/format'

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
  await add('tasks', { title: 'Revisar orçamento do mês (exemplo)', area: 'pendencias', pillar: 'financas', status: 'pendente', dueDate: addDaysISO(t, -2), position: 0 })
  await add('tasks', { title: 'Resumo do capítulo 4 (exemplo)', area: 'pendencias', pillar: 'estudos', status: 'em_andamento', dueDate: addDaysISO(t, 3), position: 1 })
  await add('tasks', { title: 'Marcar exame (exemplo)', area: 'pendencias', pillar: 'saude', status: 'pendente', position: 2 })
  await add('tasks', { title: 'Regar as plantas (exemplo)', area: 'casa', status: 'pendente', dueDate: t, position: 0 })
  await add('tasks', { title: 'Trocar roupa de cama (exemplo)', area: 'casa', status: 'pendente', dueDate: addDaysISO(t, 2), position: 1 })
  await add('tasks', { title: 'Hidratação capilar (exemplo)', area: 'beleza', pillar: 'beleza', status: 'pendente', dueDate: t, position: 0 })
  await add('events', { title: 'Aula on-line (exemplo)', pillar: 'estudos', date: t, startTime: '09:30', endTime: '11:00', allDay: false })
  await add('events', { title: 'Consulta de rotina (exemplo)', pillar: 'saude', date: addDaysISO(t, 1), startTime: '15:00', allDay: false })
  await add('events', { title: 'Terapia semanal (exemplo)', pillar: 'saude', date: addDaysISO(t, -7), startTime: '18:00', allDay: false, recurrence: 'FREQ=WEEKLY' })
  await add('events', { title: 'Ritual da lua (exemplo)', pillar: 'espiritualidade', date: addDaysISO(t, 4), startTime: '21:00', allDay: false })
  const agua = await add('habits', { name: 'Beber 2 L de água (exemplo)', pillar: 'saude', weekdays: [], archived: false, position: 0 })
  await add('habits', { name: 'Leitura (exemplo)', pillar: 'estudos', weekdays: [], archived: false, position: 1 })
  await add('habits', { name: 'Meditação (exemplo)', pillar: 'espiritualidade', weekdays: [], archived: false, position: 2 })
  await add('routine_blocks', { title: 'Despertar e alongar (exemplo)', startTime: '07:00', weekdays: [], position: 0, habitId: agua.id, pillar: 'saude', spiritual: false })
  await add('routine_blocks', { title: 'Estudos (exemplo)', startTime: '09:30', weekdays: [], position: 1, pillar: 'estudos', spiritual: false })
  await add('routine_blocks', { title: 'Momento espiritual (exemplo)', startTime: '21:00', weekdays: [], position: 2, pillar: 'espiritualidade', spiritual: true })
  const goal = await add('goals', { title: 'Reserva de emergência (exemplo)', pillar: 'financas', status: 'em_andamento', progress: 35 })
  const proj = await add('projects', { title: 'Organizar documentos (exemplo)', pillar: 'financas', status: 'em_andamento', goalId: goal.id, dueDate: addDaysISO(t, 20) })
  await add('tasks', { title: 'Separar comprovantes (exemplo)', area: 'projetos', pillar: 'financas', status: 'pendente', projectId: proj.id, dueDate: addDaysISO(t, 5), position: 0 })
  localStorage.setItem(KEY, JSON.stringify(ids))
}

export async function clearDemo() {
  const db = getAdapter()
  const ids = JSON.parse(localStorage.getItem(KEY) ?? '[]') as [Parameters<typeof db.remove>[0], string][]
  for (const [c, id] of ids) await db.remove(c, id).catch(() => undefined)
  localStorage.removeItem(KEY)
}
