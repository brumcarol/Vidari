import { expect, test, type Page } from '@playwright/test'

const BODY = 'quando a água vai embora\nfica o desenho dela na areia,\n    um mapa de tudo que foi fundo\n\neu também\nrecuo devagar'

async function writePoem(page: Page, body: string, title?: string) {
  await page.goto('/palavras/poemas/poema/novo?modo=escrever')
  const sheet = page.getByLabel('Poema', { exact: true })
  await sheet.fill(body)
  // o poema é criado e o endereço muda para o dele, sem trocar a folha
  await expect(page).toHaveURL(/\/palavras\/poemas\/poema\/[0-9a-f-]{36}\?modo=escrever/)
  if (title) await page.getByLabel('Título (opcional)').fill(title)
  await expect(page.locator('.pm-save')).toHaveText('Salvo')
}

test('Poemas: escrever, salvar sozinho, ler com versos favoritos e versões com comparação e restauração', async ({ page }) => {
  await page.goto('/palavras/poemas')
  await expect(page.getByRole('heading', { level: 1, name: 'Poemas' })).toBeVisible()
  await expect(page.getByText('Nenhum poema ainda.')).toBeVisible()

  await writePoem(page, BODY, 'Maré baixa (exemplo)')
  // o texto fica exatamente como foi escrito (o recuo do verso e a linha em branco)
  await page.reload()
  await expect(page.getByLabel('Poema', { exact: true })).toHaveValue(BODY)
  await expect(page.getByLabel('Título (opcional)')).toHaveValue('Maré baixa (exemplo)')

  // versão 1 e uma mudança
  await page.getByRole('button', { name: 'Salvar versão' }).click()
  await page.getByRole('dialog').getByLabel('Observação (opcional)').fill('primeira ideia')
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar versão' }).click()
  await page.getByLabel('Poema', { exact: true }).fill(`${BODY}\ne deixo conchas`)
  await expect(page.locator('.pm-save')).toHaveText('Salvo')

  // ler: verso favorito
  await page.getByRole('button', { name: 'Ler' }).click()
  const poem = page.getByRole('article', { name: 'Poema' })
  await expect(poem.getByRole('heading', { name: 'Maré baixa (exemplo)' })).toBeVisible()
  await poem.getByRole('button', { name: 'e deixo conchas' }).click()
  await expect(poem.getByRole('button', { name: 'e deixo conchas' })).toHaveAttribute('aria-pressed', 'true')

  // versões: comparar mostra o que entrou; restaurar pergunta e guarda o texto de agora antes
  const versions = page.getByRole('group', { name: 'Versões do poema' })
  await expect(versions.getByText(/Versão 1/)).toBeVisible()
  await versions.getByRole('button', { name: 'comparar com agora' }).click()
  await expect(versions.getByLabel('Diferenças').locator('ins')).toHaveText('e deixo conchas')
  page.once('dialog', (d) => void d.accept())
  await versions.getByRole('button', { name: 'restaurar' }).click()
  await expect(poem.getByRole('button', { name: 'e deixo conchas' })).toHaveCount(0)
  await expect(versions.getByText(/Versão 2/)).toBeVisible()

  // Minha leitura fica guardada à parte
  await page.getByLabel('O que me levou a escrever este poema?').fill('uma tarde na praia (exemplo)')
  await page.getByLabel('O que me levou a escrever este poema?').blur()
  await page.reload()
  await expect(page.getByLabel('O que me levou a escrever este poema?')).toHaveValue('uma tarde na praia (exemplo)')

  // modo leitura
  await page.getByRole('button', { name: 'Modo leitura' }).click()
  const reader = page.getByRole('dialog', { name: /Lendo: Maré baixa/ })
  await expect(reader).toBeVisible()
  await reader.getByRole('button', { name: 'Aumentar a letra' }).click()
  await reader.getByRole('button', { name: 'Esconder' }).click()
  await expect(reader.getByRole('toolbar')).toHaveCount(0)
  await reader.getByRole('button', { name: 'Mostrar os controles' }).click()
  await reader.getByRole('button', { name: 'Fechar o modo leitura' }).click()

  // o PDF sai de verdade
  await page.getByRole('button', { name: 'PDF', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('dialog').getByRole('button', { name: 'Baixar PDF' }).click()
  expect((await download).suggestedFilename()).toBe('mare-baixa-exemplo.pdf')

  // o início mostra o poema para continuar escrevendo
  await page.goto('/palavras/poemas')
  await expect(page.getByRole('link', { name: 'Continuar escrevendo Maré baixa (exemplo)' }).first()).toBeVisible()
})

test('Poemas: Biblioteca (busca no texto, seleção, arquivar), Coleções na ordem e Fragmento que vira poema', async ({ page }) => {
  await writePoem(page, 'tenho um quintal\ndentro do peito')
  await writePoem(page, 'a lua de agosto\nno telhado', 'Lua (exemplo)')

  await page.goto('/palavras/poemas/biblioteca')
  const list = page.getByRole('list', { name: 'Poemas' })
  await expect(list.getByRole('listitem')).toHaveCount(2)
  await page.getByRole('searchbox', { name: 'Buscar no título e no texto' }).fill('peito')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(list.locator('.pm-card-name', { hasText: 'tenho um quintal' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar no título e no texto' }).fill('')
  await page.getByRole('checkbox', { name: 'Selecionar tenho um quintal' }).check()
  await page.getByRole('toolbar', { name: 'Ações nos poemas selecionados' }).getByRole('button', { name: 'Arquivar' }).click()
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await page.getByRole('button', { name: /^Arquivados/ }).click()
  await expect(list.locator('.pm-card-name', { hasText: 'tenho um quintal' })).toBeVisible()
  await page.getByRole('button', { name: /^Arquivados/ }).click()

  // coleção com os dois poemas, na ordem escolhida
  await page.goto('/palavras/poemas/colecoes')
  await page.getByRole('button', { name: 'Nova coleção' }).click()
  await page.getByRole('dialog').getByLabel('Nome').fill('Noite (exemplo)')
  await page.getByRole('dialog').getByRole('button', { name: 'Criar coleção' }).click()
  await page.getByRole('button', { name: 'Pôr poemas' }).click()
  for (const cb of await page.getByRole('dialog').getByRole('checkbox').all()) await cb.check()
  await page.getByRole('dialog').getByRole('button', { name: /^Pôr 2/ }).click()
  const order = page.getByRole('list', { name: 'Poemas da coleção em ordem' })
  await expect(order.getByRole('listitem')).toHaveCount(2)
  const first = (await order.getByRole('link').first().textContent())!
  await page.getByRole('button', { name: `Descer ${first}` }).click()
  await expect(order.getByRole('link').last()).toHaveText(first)

  // fragmento: guardar e transformar (o fragmento continua e aponta para o poema)
  await page.goto('/palavras/poemas/fragmentos')
  await page.getByRole('textbox', { name: 'Novo fragmento' }).fill('silêncio de geladeira (exemplo)')
  await page.getByRole('button', { name: 'Guardar fragmento' }).click()
  await page.getByRole('button', { name: 'Transformar em poema' }).click()
  await expect(page.getByLabel('Poema', { exact: true })).toHaveValue('silêncio de geladeira (exemplo)')
  await page.goto('/palavras/poemas/fragmentos')
  await expect(page.getByRole('textbox', { name: 'Fragmento', exact: true })).toHaveValue('silêncio de geladeira (exemplo)')
  await expect(page.getByRole('combobox', { name: 'Situação do fragmento' })).toHaveValue('transformado')
  await expect(page.getByRole('link', { name: /→ silêncio de geladeira/ })).toBeVisible()
})

test('Poemas: Laboratório salva o exercício, Oficina analisa sem mudar e o Mapa conta', async ({ page }) => {
  await page.goto('/palavras/poemas/laboratorio')
  await expect(page.getByRole('heading', { name: 'Metáfora' })).toBeVisible()
  await page.getByRole('radio', { name: 'Anáfora' }).click()
  await expect(page.getByRole('heading', { name: 'Anáfora' })).toBeVisible()
  await page.getByRole('textbox', { name: /^Escrever:/ }).fill('lembro da rua\nlembro do pão (exemplo)')
  await page.getByRole('button', { name: 'Salvar como poema' }).click()
  await expect(page.getByText('Poema salvo na Biblioteca (como rascunho).')).toBeVisible()
  await page.getByRole('radio', { name: 'Experimentar' }).click()
  await expect(page.getByText('Palavras para usar')).toBeVisible()

  await page.goto('/palavras/poemas/oficina')
  await expect(page.getByText('O que reparar')).toBeVisible()
  await expect(page.getByText(/“lembro” 2 vezes/)).toBeVisible()
  await page.getByRole('button', { name: 'Reconstruir o verso: lembro da rua' }).click()
  await expect(page.getByLabel('Rascunho do verso')).toHaveValue('lembro da rua')
  await page.getByRole('button', { name: 'Escrever', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Texto do poema' })).toHaveValue('lembro da rua\nlembro do pão (exemplo)')

  await page.goto('/palavras/poemas/mapa')
  const nums = page.locator('.pm-nums')
  await expect(nums.getByText('Poemas')).toBeVisible()
  await expect(nums.locator('dd').first()).toHaveText('1')
  await expect(page.getByText('Começou “lembro da rua”')).toBeVisible()
})
