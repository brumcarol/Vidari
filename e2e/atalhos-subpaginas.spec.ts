import { expect, test } from '@playwright/test'

/** Páginas com subpáginas: cartões coloridos de atalho, com cor e símbolo escolhidos pela usuária. */
test('cartões das subpáginas: abrem a subpágina e trocam cor e símbolo', async ({ page }) => {
  for (const [url, label, names] of [
    ['/casa', 'Partes da Casa', ['Catálogo de cômodos', 'Rotina da casa', 'Montar a rotina']],
    ['/assistir', 'Partes de Assistir', ['Filmes', 'Séries', 'Avaliações']],
    ['/biblioteca', 'Partes da Biblioteca', ['Livros', 'Estante', 'Diário de leitura']],
    ['/explorar', 'Partes de Explorar', ['Avaliações']],
    ['/ouvir', 'Partes de Ouvir', ['Música', 'Sons', 'Avaliações']],
    ['/pilares/espiritualidade', 'Partes de Espiritualidade', ['Bruxaria', 'Pombagira', 'Calendário espiritual', 'Conexão espiritual']],
  ] as const) {
    await page.goto(url)
    const hub = page.getByRole('navigation', { name: label })
    for (const n of names) await expect(hub.getByRole('link', { name: new RegExp(`^${n}`) })).toBeVisible()
  }

  await page.goto('/casa')
  const hub = page.getByRole('navigation', { name: 'Partes da Casa' })
  const card = page.locator('nav.sub-hub .sub-hub-card').nth(1)
  await hub.getByRole('button', { name: 'Trocar a cor e o símbolo de Rotina da casa' }).click()
  const d = page.getByRole('dialog', { name: 'Ícone e cor de Rotina da casa' })
  await d.getByRole('radio', { name: 'Cor #3c8a5c' }).click()
  await expect(card).toHaveAttribute('style', /--c: #3c8a5c/)
  await d.getByLabel('Buscar ícone').fill('vassoura')
  await d.getByRole('group', { name: 'Ícones', exact: true }).getByRole('button').first().click()
  await expect(d).toBeHidden()

  await hub.getByRole('link', { name: /^Rotina da casa/ }).click()
  await expect(page).toHaveURL(/\/casa\/rotina/)
})
