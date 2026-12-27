import { expect, test } from '@playwright/test'

/** Diário pessoal e Diário de leitura (22/12), no modo local. */
test('Diário: responder uma pergunta, salvar sozinho e ver no Arquivo e no Caderno', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/palavras/meu-diario')
  await expect(page.getByRole('heading', { level: 1, name: 'Diário' })).toBeVisible()
  await page.getByRole('link', { name: 'Começar a escrever' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Caderno' })).toBeVisible()
  const paper = page.getByRole('article', { name: /^Meu dia:/ })
  await paper.getByRole('button', { name: 'Como foi meu dia?' }).click()
  await paper.getByLabel('Como foi meu dia?').fill('Um dia tranquilo de teste.')
  await paper.getByLabel('Título do dia').click()
  await paper.getByLabel('Título do dia').fill('Dia de teste')
  await paper.getByRole('textbox', { name: 'Escrita livre' }).click()
  await page.waitForTimeout(1200)
  await page.reload()
  await expect(paper.getByLabel('Como foi meu dia?')).toHaveValue('Um dia tranquilo de teste.')
  await expect(paper.getByLabel('Título do dia')).toHaveValue('Dia de teste')

  // emocional: o mesmo registro aparece no Diário emocional (sem duplicar)
  await paper.getByRole('button', { name: 'Registrar como me senti' }).click()
  const form = page.getByRole('region', { name: 'Novo registro' })
  await form.getByRole('group', { name: 'Emoções (a primeira é a principal)' }).getByRole('button', { name: 'Calma', exact: true }).click()
  await form.getByRole('button', { name: 'Intensidade 4' }).click()
  await form.getByRole('button', { name: 'Salvar registro' }).click()
  await expect(page.getByRole('article', { name: /^Registro emocional das/ })).toHaveCount(1)
  await page.goto('/palavras/diario/emocional')
  await expect(page.getByRole('button', { name: 'Excluir registro' })).toHaveCount(1)

  // páginas extras
  await page.goto('/palavras/meu-diario/dia?aba=paginas')
  await page.getByRole('button', { name: 'Nova página' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Memória/ }).first().click()
  await page.getByLabel('Nome da página').fill('Uma memória (teste)')
  await page.getByLabel('Nome da página').blur()
  await page.waitForTimeout(1000)
  await page.goto('/palavras/meu-diario/dia?aba=paginas')
  await expect(page.getByRole('button', { name: /^Uma memória \(teste\)/ })).toBeVisible()

  // arquivo e caderno
  await page.goto('/palavras/meu-diario/arquivo')
  await expect(page.getByText('1 dia encontrado')).toBeVisible()
  await page.getByLabel('Mostrar').selectOption('paginas')
  await expect(page.getByText('1 dia encontrado')).toBeVisible()
  await page.getByRole('button', { name: /^Completos/ }).click()
  await expect(page.getByText('0 dias encontrados')).toBeVisible()
  await page.goto('/palavras/meu-diario/caderno')
  // o Caderno e o Hoje são a mesma página: o endereço antigo leva para ela
  await expect(page).toHaveURL(/meu-diario\/dia/)
  const folha = paper
  await expect(folha.getByLabel('Título do dia')).toHaveValue('Dia de teste')
  await expect(folha.getByLabel('Como foi meu dia?')).toHaveValue('Um dia tranquilo de teste.')
  // escreve na própria folha, e ela cresce com o texto (sem rolagem por dentro)
  const livre = folha.getByLabel('Escrita livre')
  await livre.fill(Array.from({ length: 30 }, (_, i) => `linha ${i + 1} do teste`).join('\n'))
  expect(await livre.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
  await page.waitForTimeout(1000)
  // as perguntas não respondidas somem; a próxima página é a das páginas extras
  await expect(folha.getByRole('button', { name: 'O que aconteceu hoje?' })).toBeVisible()
  await folha.getByRole('button', { name: 'Esconder as que não respondi' }).click()
  await expect(folha.getByRole('button', { name: 'O que aconteceu hoje?' })).toHaveCount(0)
  await folha.getByRole('button', { name: 'Próxima página: páginas extras' }).click()
  await expect(page.getByRole('button', { name: /^Uma memória \(teste\)/ })).toBeVisible()
  // um modelo dela: nome e desenho da página
  await page.getByRole('button', { name: 'Nova página' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Criar um modelo/ }).click()
  await page.getByLabel('Nome do modelo').fill('Meu modelo (teste)')
  await page.getByRole('button', { name: 'Salvar modelo' }).click()
  await page.getByRole('button', { name: 'Nova página' }).click()
  await expect(page.getByRole('button', { name: 'Editar o modelo Meu modelo (teste)' })).toBeVisible()
  await page.goto('/palavras/meu-diario/retrospectiva')
  await expect(page.getByText('Um dia tranquilo de teste.')).toBeVisible()
  expect(errors).toEqual([])
})

test('Diário: rotinas Preencher Diário entram na Rotina sem duplicar', async ({ page }) => {
  await page.goto('/palavras/meu-diario')
  // os dois entram sozinhos, sem horário; ela escolhe a hora ali mesmo
  const hora = page.getByLabel('Horário do Diário na Rotina')
  await expect(hora).toHaveValue('')
  await expect(page.getByLabel('Horário do Diário terapêutico na Rotina')).toBeVisible()
  await hora.fill('21:30')
  await page.reload()
  await expect(hora).toHaveValue('21:30')
  await page.goto('/rotina')
  await expect(page.getByText('Preencher Diário', { exact: true })).toHaveCount(1)
})

test('Diário de leitura: Lendo agora, registro, estrelinhas e frase que vai para o livro', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/biblioteca/livros')
  await page.getByRole('button', { name: 'Novo livro' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Nome do livro').fill('Livro do Diário (teste)')
  await d.getByLabel('Páginas', { exact: true }).fill('200')
  await d.getByLabel('Status').selectOption('lendo')
  await d.getByRole('button', { name: 'Criar livro' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Livro do Diário (teste)' })).toBeVisible()

  // Lendo agora, em cima do Diário de leitura (o endereço antigo leva para lá): registro e a página do livro no caderno
  await page.goto('/palavras/diario-de-leitura/lendo-agora')
  await expect(page.getByRole('heading', { level: 1, name: 'Diário de leitura' })).toBeVisible()
  const now = page.getByRole('region', { name: 'Lendo agora' })
  await now.getByRole('button', { name: 'Registrar leitura' }).click()
  const f = page.getByRole('dialog')
  await f.getByLabel('Da página').fill('10')
  await f.getByLabel('Até a página').fill('40')
  await expect(f.getByText('30 páginas lidas neste registro')).toBeVisible()
  await f.getByLabel('Tempo (minutos)').fill('45')
  await f.getByLabel('Comentários sobre o trecho').fill('Começou muito bem (teste).')
  await f.getByRole('button', { name: 'Frase' }).click()
  await f.getByRole('textbox', { name: 'Frase 1', exact: true }).fill('Uma frase guardada (teste).')
  await f.getByRole('textbox', { name: 'Meu comentário sobre a frase 1' }).fill('O que pensei dela (teste).')
  await f.getByRole('button', { name: 'Salvar registro' }).click()
  await expect(now.getByText(/página 40 de 200/)).toBeVisible()

  await now.getByRole('button', { name: 'Abrir Livro do Diário (teste) no Diário de leitura' }).click()
  const area = page.getByRole('article', { name: 'Diário de leitura: Livro do Diário (teste)' })
  await expect(area.getByText('Começou muito bem (teste).')).toBeVisible()
  await area.getByRole('tab', { name: 'Avaliação' }).click()
  // estrelinhas: a nota de Personagens vai para a avaliação
  await area.getByRole('group', { name: 'Avaliação em estrelas' }).getByRole('button').nth(3).click()
  await expect(area.getByRole('button', { name: 'Continuar' })).toBeVisible()
  await area.getByRole('tab', { name: 'Frases' }).click()
  await expect(area.getByText('“Uma frase guardada (teste).”')).toBeVisible()
  await expect(area.getByText('O que pensei dela (teste).')).toBeVisible()

  // a frase é a mesma da página do livro
  await area.getByRole('link', { name: 'Na Biblioteca' }).click()
  await page.getByRole('tab', { name: /^Frases/ }).click()
  await expect(page.getByText('“Uma frase guardada (teste).”')).toBeVisible()
  await page.getByRole('link', { name: 'Diário de leitura ›' }).click()
  await expect(page.getByRole('article', { name: 'Diário de leitura: Livro do Diário (teste)' })).toBeVisible()

  // a antiga Biblioteca › Avaliações leva para o Diário de leitura, na parte das avaliações
  await page.goto('/biblioteca/avaliacoes')
  await expect(page).toHaveURL(/\/biblioteca\/diario-de-leitura\?parte=avaliacoes/)
  await expect(page.getByRole('group', { name: 'Mostrar' })).toBeVisible()

  // o caderno é um só: o fichário passa as páginas, e as capas mostram o que já tem
  await page.goto('/palavras/diario-de-leitura')
  // o caderno mora na subpágina dele (28/12)
  await page.getByRole('button', { name: /Abrir o caderno/ }).click()
  const caderno = page.getByRole('region', { name: 'Meu caderno' })
  await expect(caderno.getByRole('tabpanel', { name: 'Dia a dia' })).toBeVisible()
  await caderno.getByRole('button', { name: 'Próxima página' }).click()
  await expect(caderno.getByRole('tabpanel', { name: 'Avaliação' })).toBeVisible()
  await caderno.getByRole('tab', { name: 'O livro' }).click()
  await expect(caderno.getByRole('button', { name: 'Escolher os dados' })).toBeVisible()
  // as capas ficam na página do Diário, fora do caderno
  await page.goto('/palavras/diario-de-leitura?parte=capas')
  await expect(page.getByRole('region', { name: 'Minhas leituras' }).getByRole('button', { name: 'Abrir Livro do Diário (teste) no Diário de leitura' })).toContainText('1 dia anotado, 1 frase')
  // o endereço antigo do Meu diário leva para o caderno
  await page.goto('/palavras/diario-de-leitura/meu-diario')
  await expect(page).toHaveURL(/\/palavras\/diario-de-leitura(\?|$)/)

  // estatísticas com período
  await page.goto('/palavras/diario-de-leitura?parte=stats')
  await expect(page.getByText('páginas lidas', { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('Estante: filtro de período (lidos em) nas três visualizações', async ({ page }) => {
  await page.goto('/biblioteca/livros')
  await page.getByRole('button', { name: 'Novo livro' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Nome do livro').fill('Lido na estante (teste)')
  await d.getByLabel('Status').selectOption('lido')
  await d.getByRole('button', { name: 'Criar livro' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lido na estante (teste)' })).toBeVisible()
  await page.goto('/biblioteca/estante')
  await page.getByRole('button', { name: /^Lidos em: tudo/ }).click()
  const y = String(new Date().getFullYear())
  await page.getByRole('dialog').getByRole('button', { name: `janeiro de ${y}` }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Pronto' }).click()
  await expect(page.getByText(`Nenhum livro terminado em jan ${y}.`)).toBeVisible()
  await page.getByRole('button', { name: /^Lidos em:/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Limpar' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Pronto' }).click()
  await expect(page.getByText(`Nenhum livro terminado em jan ${y}.`)).toHaveCount(0)
})
