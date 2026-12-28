import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const now = '2026-12-01T12:00:00.000Z'
const base = () => ({ id: randomUUID(), createdAt: now, updatedAt: now, deletedAt: null, position: 0 })

test('o endereço /ver de filme, série, livro e hobby leva para a página grande de cada um', async ({ page }) => {
  const hobby = { ...base(), name: 'Bordado (exemplo)', category: 'Artes', pillar: null, status: 'praticando', links: [], photos: [], journal: [], favorite: false }
  await page.addInitScript((h) => localStorage.setItem('vidari:dev:hobbies', JSON.stringify([h])), hobby)
  await page.goto(`/ver/hobby/${hobby.id}`)
  await expect(page).toHaveURL(new RegExp(`/hobbies\\?h=`))
  await expect(page.getByRole('heading', { name: 'Bordado (exemplo)' })).toBeVisible()
  await page.goto('/ver/livro/x')
  await expect(page).toHaveURL(/\/biblioteca\/livros/)
  await page.goto('/ver/titulo/x')
  await expect(page).toHaveURL(/\/assistir\/filmes/)
})

test('a tarefa com prazo em outro dia diz qual é o prazo', async ({ page }) => {
  const t = { ...base(), title: 'Levar a chave (exemplo)', area: 'pendencias', status: 'pendente', dueDate: '2099-05-04' }
  await page.addInitScript((x) => localStorage.setItem('vidari:dev:tasks', JSON.stringify([x])), t)
  await page.goto(`/ver/tarefa/${t.id}`)
  await expect(page.getByText(/^O prazo é /)).toBeVisible()
})
