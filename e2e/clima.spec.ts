import { expect, test } from '@playwright/test'

/** Clima (22/12): ela escolhe a cidade uma vez; o topo do início, a previsão e o Calendário usam. As respostas aqui são simuladas. */
test('Clima: escolher a cidade no início, ver os próximos dias e o tempo no Calendário', async ({ page }) => {
  const day = (i: number) => new Date(Date.now() - 3 * 3600_000 + i * 86_400_000).toISOString().slice(0, 10)
  const days = Array.from({ length: 24 }, (_, i) => day(i - 14))
  const hours = days.slice(14).flatMap((d) => Array.from({ length: 24 }, (_, h) => `${d}T${String(h).padStart(2, '0')}:00`))
  const headers = { 'access-control-allow-origin': '*' }
  await page.route('**/geocoding-api.open-meteo.com/**', (r) => r.fulfill({ headers, json: { results: [{ id: 1, name: 'Cidade (exemplo)', admin1: 'Estado (exemplo)', latitude: -10, longitude: -50, country_code: 'BR' }] } }))
  await page.route('**/api.open-meteo.com/**', (r) =>
    r.fulfill({
      headers,
      json: {
        current: { temperature_2m: 24, weather_code: 2, is_day: 1 },
        daily: { time: days, weather_code: days.map(() => 61), temperature_2m_max: days.map(() => 29), temperature_2m_min: days.map(() => 19), precipitation_probability_max: days.map(() => 80), uv_index_max: days.map(() => 5) },
        hourly: { time: hours, temperature_2m: hours.map(() => 24), precipitation_probability: hours.map(() => 10), weather_code: hours.map(() => 61), precipitation: hours.map(() => 1), cloud_cover: hours.map(() => 90) },
      },
    }),
  )
  await page.route('**/api/ceu**', (r) => r.fulfill({ json: {} }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Escolher a cidade do clima' }).click()
  const dlg = page.getByRole('dialog')
  await dlg.getByLabel('Nome da cidade ou do bairro').fill('Cidade')
  await dlg.getByRole('button', { name: 'Procurar' }).click()
  await dlg.getByRole('button', { name: /Cidade \(exemplo\)/ }).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /^Clima em Cidade \(exemplo\): 24°/ }).click()
  await expect(page.getByRole('dialog')).toContainText('80% de chuva')
  await page.keyboard.press('Escape')
  for (const v of ['dia', 'semana', 'mes']) {
    await page.goto(`/calendario?visao=${v}`)
    await expect(page.getByRole('main').getByRole('img', { name: 'chuva, máxima 29°, mínima 19°' }).first()).toBeVisible()
  }
})
