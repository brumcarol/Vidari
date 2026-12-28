import { expect, test } from '@playwright/test'

/** O botão de mostrar e esconder as atrasadas existe em Casa, Beleza e na página inicial, e a escolha fica. */
test('Casa e Beleza: o botão das atrasadas aparece em todas as páginas e na inicial, e a escolha fica guardada', async ({ page }) => {
  const now = '2026-12-01T12:00:00.000Z'
  const rec = (id: string, x: object) => ({ id, createdAt: now, updatedAt: now, deletedAt: null, position: 0, ...x })
  await page.addInitScript((r) => { if (!localStorage.getItem('vidari:dev:house_rooms')) for (const [k, v] of r) localStorage.setItem(`vidari:dev:${k}`, JSON.stringify([v])) }, [
    ['house_rooms', rec('00000000-0000-4000-8000-000000000001', { name: 'Sala (exemplo)', icon: null, color: null })],
    ['beauty_areas', rec('00000000-0000-4000-8000-000000000002', { name: 'Rosto (exemplo)', icon: null, color: null })],
  ] as const)
  for (const [url, name] of [
    ['/casa', 'atrasadas'],
    ['/casa/rotina', 'atrasadas'],
    ['/casa/catalogo', 'atrasadas'],
    ['/pilares/beleza', 'atrasados'],
    ['/pilares/beleza/rotina', 'atrasados'],
  ] as const) {
    await page.goto(url)
    await expect(page.getByRole('button', { name: new RegExp(`^(Mostrar|Esconder) ${name}`) }).first()).toBeVisible()
  }
  await page.goto('/casa/rotina')
  const b = page.getByRole('button', { name: /^(Mostrar|Esconder) atrasadas/ }).first()
  await b.click()
  await expect(b).toHaveAccessibleName(/^Mostrar atrasadas/)
  await page.goto('/')
  for (const t of ['Casa', 'Beleza']) {
    const card = page.locator('.card', { has: page.getByRole('radiogroup', { name: `Período: ${t}` }) })
    if (!(await card.count())) continue
    await expect(card.getByRole('button', { name: /^(Mostrar|Esconder) atrasad/ })).toBeVisible()
    await card.getByRole('radio', { name: 'Semanal' }).click()
    await expect(card.getByRole('button', { name: /^(Mostrar|Esconder) atrasad/ })).toBeVisible()
  }
  await page.goto('/casa/rotina')
  await expect(page.getByRole('button', { name: /^Mostrar atrasadas/ }).first()).toBeVisible()
})
