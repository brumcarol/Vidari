import { expect, test, type Page } from '@playwright/test'

/** Busca de livro simulada (o teste não depende do Google Livros nem do Open Library). */
async function mockLookup(page: Page) {
  await page.route('https://www.googleapis.com/books/v1/volumes**', (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: 'abc',
            volumeInfo: {
              title: 'O Livro de Teste',
              authors: ['Autora Teste'],
              publisher: 'Editora Exemplo',
              publishedDate: '2019-05-01',
              pageCount: 320,
              language: 'pt',
              description: 'Uma sinopse de teste.',
              industryIdentifiers: [{ type: 'ISBN_13', identifier: '9788535914849' }],
            },
          },
        ],
      },
    }),
  )
  await page.route('https://openlibrary.org/**', (route) => route.fulfill({ json: { docs: [] } }))
}

async function newBook(page: Page, title: string, status = 'quero', pages = '200') {
  await page.goto('/biblioteca/livros')
  await page.getByRole('button', { name: 'Novo livro' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Nome do livro').fill(title)
  await d.getByLabel('Páginas', { exact: true }).fill(pages)
  await d.getByLabel('Status').selectOption(status)
  await d.getByRole('button', { name: 'Criar livro' }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
}

test('Livros: busca pelo ISBN, leitura, diário, citação e avaliação guiada', async ({ page }) => {
  await mockLookup(page)
  await page.goto('/biblioteca/livros')
  await expect(page.getByRole('heading', { level: 1, name: 'Livros' })).toBeVisible()
  await expect(page.getByText('Nenhum livro ainda')).toBeVisible()
  await page.getByRole('button', { name: 'Novo livro' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('ISBN ou título do livro').fill('978-85-359-1484-9')
  await d.getByRole('button', { name: 'Buscar' }).click()
  await d.getByRole('list', { name: 'Resultados' }).getByRole('button', { name: /O Livro de Teste/ }).click()
  await expect(d.getByLabel('Nome do livro')).toHaveValue('O Livro de Teste')
  await expect(d.getByLabel('Autora ou autor')).toHaveValue('Autora Teste')
  await expect(d.getByLabel('Páginas', { exact: true })).toHaveValue('320')
  await expect(d.getByLabel('Ano', { exact: true })).toHaveValue('2019')
  await expect(d.getByLabel('Idioma')).toHaveValue('Português')
  await d.getByRole('button', { name: 'Criar livro' }).click()

  // página do livro: estou na página → vira Lendo e entra no diário
  await expect(page.getByRole('heading', { level: 1, name: 'O Livro de Teste' })).toBeVisible()
  await page.getByLabel('Página em que estou').fill('80')
  await page.getByLabel('Página em que estou').press('Enter')
  await expect(page.getByLabel('Status')).toHaveValue('lendo')
  await expect(page.getByText('25%', { exact: true }).first()).toBeVisible()
  await page.getByRole('tab', { name: 'Diário de leitura' }).click()
  const diary = page.getByRole('region', { name: 'Diário de leitura' })
  await expect(diary.getByText('p. 80 (25%)')).toBeVisible()
  await expect(diary.getByText('anotação antiga')).toBeVisible()
  // escrever mais: a anotação vira uma entrada do diário, com o que li e um trecho
  await diary.getByRole('button', { name: 'Escrever mais' }).click()
  const dd = page.getByRole('dialog')
  await expect(dd.getByRole('textbox', { name: /^Até a página/ })).toHaveValue('80')
  await dd.getByLabel('Comentários sobre o trecho').fill('Capítulo da viagem, gostei muito.')
  await dd.getByRole('button', { name: 'Salvar registro' }).click()
  await expect(diary.getByText('Capítulo da viagem, gostei muito.')).toBeVisible()
  await expect(diary.getByText('anotação antiga')).toHaveCount(0)

  // citação
  await page.getByRole('tab', { name: /^Frases/ }).click()
  await page.getByRole('button', { name: 'Citação' }).click()
  await page.getByRole('dialog').getByLabel('O trecho', { exact: true }).fill('Uma frase bonita.')
  await page.getByRole('dialog').getByLabel('Página', { exact: true }).fill('112')
  await page.getByRole('dialog').getByRole('button', { name: 'Adicionar' }).click()
  await expect(page.getByText('“Uma frase bonita.”')).toBeVisible()
  await expect(page.getByText('pág. 112')).toBeVisible()

  // a aba Notas saiu (22/12): o livro tem o botão para o Diário de leitura
  await expect(page.getByRole('link', { name: 'Diário de leitura ›' })).toBeVisible()

  // na Biblioteca: lendo agora, anotar e terminar
  await page.goto('/biblioteca')
  const reading = page.getByRole('region', { name: 'Lendo agora' })
  await reading.getByLabel('Página em que estou em O Livro de Teste').fill('160')
  await reading.getByRole('button', { name: 'Anotar' }).click()
  await expect(reading.getByText('de 320 páginas · 50%')).toBeVisible()
  await reading.getByRole('button', { name: 'Terminei' }).click()
  await expect(reading.getByText('Nenhum livro em andamento.', { exact: false })).toBeVisible()

  // lembrete na página principal e escrita guiada
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Livros: 1 para avaliar' })).toBeVisible()
  await page.goto('/biblioteca/avaliacoes')
  await page.getByRole('group', { name: 'Escritas ou para escrever' }).getByRole('button', { name: /para escrever/ }).click()
  const todo = page.getByRole('region', { name: 'Para escrever' })
  await todo.getByRole('button', { name: /^Escrever: / }).click()
  const w = page.getByRole('dialog')
  await w.getByRole('button', { name: /Etapa \d+: Primeira impressão/ }).click()
  await w.getByLabel('Em uma frase: o que achou?', { exact: true }).fill('Lindo e triste.')
  await w.getByRole('button', { name: /Etapa \d+: História/ }).click()
  await expect(w.getByLabel('Como é a escrita?', { exact: true })).toBeVisible()
  await w.getByRole('button', { name: /Etapa \d+: Fechamento/ }).click()
  await w.getByRole('group', { name: 'Sua nota' }).getByRole('button', { name: '4 estrelas' }).click()
  await w.getByRole('button', { name: 'Concluir avaliação' }).click()
  await expect(todo.getByText('Nada pendente.', { exact: false })).toBeVisible()
  await page.getByRole('group', { name: 'Escritas ou para escrever' }).getByRole('button', { name: /já escrita/ }).click()
  await expect(page.getByRole('region', { name: 'Escritas' }).getByText('“Lindo e triste.”')).toBeVisible()
  // a nota vai para o livro
  await page.goto('/biblioteca/livros')
  await page.getByRole('tab', { name: 'Planilha' }).click()
  await expect(page.getByRole('img', { name: 'nota 4 de 5' })).toBeVisible()
})

test('Página do livro: saga, links e a avaliação pequena', async ({ page }) => {
  await newBook(page, 'Livro da saga', 'lido', '240')
  const hero = page.locator('.bk-hero')
  await hero.getByRole('button', { name: 'Editar', exact: true }).click()
  let d = page.getByRole('dialog')
  await d.getByRole('combobox', { name: /^Saga/ }).fill('Minha Saga')
  await d.getByLabel('Número na saga').fill('2')
  await d.getByRole('button', { name: 'Link', exact: true }).click()
  await d.getByLabel('Nome do link 1').fill('Skoob')
  await d.getByLabel('Endereço do link 1').fill('skoob')
  await d.getByRole('button', { name: 'Salvar' }).click()
  await expect(d.getByRole('alert')).toContainText('precisa começar com https://')
  await d.getByLabel('Endereço do link 1').fill('https://www.skoob.com.br/livro')
  await d.getByRole('button', { name: 'Salvar' }).click()
  await expect(hero.getByText('Livro · Minha Saga, 2º')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Onde ler e ouvir' }).getByRole('link', { name: /Skoob/ })).toHaveAttribute('href', 'https://www.skoob.com.br/livro')

  // a saga ficou guardada: o livro novo encontra a mesma, sem ligar para maiúsculas
  await hero.getByRole('button', { name: 'Editar', exact: true }).click()
  d = page.getByRole('dialog')
  await expect(d.getByRole('combobox', { name: /^Saga/ })).toHaveValue('Minha Saga')
  await d.getByRole('button', { name: 'Cancelar' }).click()

  // avaliação pequena
  const mine = page.getByRole('region', { name: 'Minha avaliação' })
  await expect(mine.getByRole('button', { name: 'Fazer a avaliação guiada' })).toBeVisible()
  await expect(hero.getByRole('button', { name: 'Escrever avaliação' })).toHaveCount(0)
  const bookUrl = page.url()
  // a avaliação se escreve no Diário de leitura, na própria página
  await mine.getByRole('button', { name: 'Fazer a avaliação guiada' }).click()
  await expect(page).toHaveURL(/diario-de-leitura/)
  const w = page.getByRole('tabpanel', { name: 'Avaliação' })
  await w.getByRole('button', { name: /Etapa \d+: Primeira impressão/ }).click()
  await w.getByLabel('Em uma frase: o que achou?', { exact: true }).fill('Curto e bom.')
  // me lembra: escolher uma coisa que já está no app
  await w.getByRole('button', { name: /^Me lembra: ligar algo a/ }).first().click()
  await w.getByLabel('Nome do que me lembra').fill('livro da saga')
  await w.getByRole('list', { name: 'O que já está no app' }).getByRole('button').first().click()
  await expect(w.getByRole('list', { name: 'Me lembra' }).getByRole('button', { name: 'Livro da saga', exact: true })).toBeVisible()
  await w.getByRole('button', { name: /Etapa \d+: Personagens/ }).click()
  await w.getByLabel('Personagens favoritos, e por quê?', { exact: true }).fill('A irmã mais nova.')
  await w.getByRole('button', { name: /Etapa \d+: Fechamento/ }).click()
  await w.getByRole('button', { name: 'Concluir avaliação' }).click()
  await page.goto(bookUrl)
  await expect(mine.getByText('Curto e bom.')).toBeVisible()
  await expect(mine.getByText('A irmã mais nova.')).toBeVisible()
  await mine.getByRole('button', { name: 'Ver completa ›' }).click()
  await expect(page.getByRole('tab', { name: 'Avaliação completa' })).toHaveAttribute('aria-selected', 'true')
  // a completa é a mesma do Diário de leitura, com o que ela ligou
  const full = page.getByRole('article', { name: 'Diário de leitura: Livro da saga' })
  await expect(full.getByText('A irmã mais nova.')).toBeVisible()
  await expect(full.getByRole('list', { name: 'Me lembra' }).getByRole('button', { name: 'Livro da saga', exact: true })).toBeVisible()
})

async function setSaga(page: Page, saga: string, n: string) {
  await page.locator('.bk-hero').getByRole('button', { name: 'Editar', exact: true }).click()
  const d = page.getByRole('dialog')
  await d.getByRole('combobox', { name: /^Saga/ }).fill(saga)
  await d.getByLabel('Número na saga').fill(n)
  await d.getByRole('button', { name: 'Salvar' }).click()
  await expect(d).toHaveCount(0)
}

test('Página da saga: progresso, trocar o livro, editar, lugar vazio e abrir o livro', async ({ page }) => {
  await newBook(page, 'Volume um', 'lido', '300')
  await setSaga(page, 'Saga Teste', '1')
  await newBook(page, 'Volume dois', 'lendo', '200')
  await setSaga(page, 'saga teste', '2')
  await page.locator('.bk-hero').getByRole('button', { name: 'Ver a saga' }).click()

  const saga = page.getByRole('article', { name: 'Saga: Saga Teste' })
  await expect(page).toHaveURL(/\/ver\/saga\//)
  await expect(saga.getByRole('heading', { level: 1, name: 'Saga Teste' })).toBeVisible()
  await expect(saga.getByText('Saga · 2 livros · 1 lido')).toBeVisible()
  await expect(saga.getByText('1 de 2 livros lidos · 300 de 500 páginas')).toBeVisible()
  const about = saga.getByRole('region', { name: 'Sobre a saga' })
  await expect(about).toContainText('300 de 500')
  // os livros em cartões, na ordem; o que está sendo lido fica marcado
  const vols = saga.getByRole('list', { name: 'Os livros da saga em ordem' })
  await expect(vols.getByRole('button')).toHaveText([/Volume um/, /Volume dois/])
  await expect(vols.getByRole('button', { name: 'Livro 2: Volume dois' })).toContainText('Lendo agora')
  // tocar num livro abre a paginazinha dele
  await vols.getByRole('button', { name: 'Livro 1: Volume um' }).click()
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Volume um' })).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click()

  // editar a saga
  await saga.getByRole('button', { name: 'Editar a saga' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Sinopse da saga').fill('Uma sinopse da saga.')
  // a saga tem 3 livros: o que falta aparece como um lugar vazio
  await d.getByLabel('Quantos livros a saga tem').fill('3')
  await d.getByRole('button', { name: 'Salvar' }).click()
  await expect(saga.getByText('Uma sinopse da saga.')).toBeVisible()
  await expect(saga.getByText('Ainda não está na sua Biblioteca')).toBeVisible()
  await expect(saga.getByText('1 de 3 livros lidos')).toBeVisible()

  // a avaliação da saga só abre quando todos os livros estão lidos
  await expect(saga.getByRole('region', { name: 'Minha avaliação da saga' })).toContainText('quando você terminar todos os livros')

  // notas da saga: salvam ao sair do campo
  await saga.getByRole('tablist', { name: 'Partes da saga' }).getByRole('tab', { name: 'Notas' }).click()
  await saga.getByLabel('Notas da saga').fill('Lembrar do final do 1.')
  await saga.getByRole('tablist', { name: 'Partes da saga' }).getByRole('tab', { name: /^Livros/ }).click()
  await saga.getByRole('tablist', { name: 'Partes da saga' }).getByRole('tab', { name: 'Notas' }).click()
  await expect(saga.getByLabel('Notas da saga')).toHaveValue('Lembrar do final do 1.')

  // seções nas notas: o texto antigo vira “Geral” e a seção nova ganha nome e texto
  await saga.getByRole('group', { name: 'Seções destas notas' }).getByRole('button', { name: 'Seção' }).click()
  await saga.getByLabel('Nome da seção').fill('Teorias')
  await saga.getByLabel('Notas da saga: Teorias').fill('O vilão é o irmão.')
  await saga.getByRole('tablist', { name: 'Partes da saga' }).getByRole('tab', { name: /^Livros/ }).click()
  await saga.getByRole('tablist', { name: 'Partes da saga' }).getByRole('tab', { name: 'Notas' }).click()
  const secs = saga.getByRole('group', { name: 'Seções destas notas' })
  await expect(secs.getByRole('button', { name: 'Geral' })).toBeVisible()
  await secs.getByRole('button', { name: 'Teorias' }).click()
  await expect(saga.getByLabel('Notas da saga: Teorias')).toHaveValue('O vilão é o irmão.')

  // Continuar abre a página do livro que está sendo lido
  await saga.getByRole('button', { name: 'Continuar: livro 2' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Volume dois' })).toBeVisible()

})

test('Estante: lidos na estante, arrumar em pilha, enfeite e abrir o livro', async ({ page }) => {
  await newBook(page, 'Primeiro lido', 'lido', '300')
  await newBook(page, 'Segundo lido', 'lido', '150')
  await newBook(page, 'Ainda vou ler', 'quero')
  await page.goto('/biblioteca/estante')
  const shelf = page.getByRole('list', { name: 'Prateleira 1' })
  await expect(shelf.getByRole('button', { name: 'Primeiro lido', exact: true })).toBeVisible()
  await expect(shelf.getByRole('button', { name: 'Segundo lido', exact: true })).toBeVisible()
  // Todos: os lidos primeiro, depois os que quer ler; o filtro Lidos tira o resto
  const filters = page.getByRole('group', { name: 'Filtrar a estante' })
  await expect(filters.getByRole('button', { name: 'Todos (3)' })).toHaveAttribute('aria-pressed', 'true')
  await expect(shelf.getByRole('button', { name: 'Ainda vou ler', exact: true })).toBeVisible()
  await filters.getByRole('button', { name: 'Quero ler (1)' }).click()
  await expect(shelf.getByRole('button', { name: 'Primeiro lido', exact: true })).toHaveCount(0)
  await filters.getByRole('button', { name: 'Lidos (2)' }).click()
  await expect(page.getByRole('button', { name: 'Ainda vou ler', exact: true })).toHaveCount(0)
  await expect(shelf.getByRole('button', { name: 'Segundo lido', exact: true })).toBeVisible()

  // arrumar: os dois deitados, o segundo em cima do primeiro (pela ferramenta da estante)
  await page.getByRole('button', { name: 'Ferramentas da estante' }).click()
  await page.getByRole('button', { name: 'Arrumar a estante' }).click()
  const arrange = page.getByRole('region', { name: 'Arrumar a estante' })
  await arrange.getByRole('group', { name: 'Posição de Primeiro lido' }).getByRole('button', { name: 'Deitado' }).click()
  await arrange.getByRole('group', { name: 'Posição de Segundo lido' }).getByRole('button', { name: 'Deitado' }).click()
  await arrange.getByLabel('Segundo lido fica em cima de').selectOption({ label: 'em cima de: Primeiro lido' })
  await expect(shelf.getByRole('group', { name: 'Pilha com 2 livros' })).toBeVisible()
  await arrange.getByRole('button', { name: 'Pronto' }).click()

  // enfeite
  await page.getByRole('button', { name: 'Ferramentas da estante' }).click()
  await page.getByRole('button', { name: 'Enfeite', exact: true }).click()
  const d = page.getByRole('dialog')
  await d.getByRole('button', { name: 'Vela' }).click()
  await d.getByRole('button', { name: 'No começo' }).click()
  await d.getByRole('button', { name: 'Pôr na estante' }).click()
  await expect(shelf.getByRole('button', { name: 'Enfeite: Vela' })).toBeVisible()
  // mover pelo teclado: desce para a prateleira 2 e continua lá depois de recarregar
  await shelf.getByRole('button', { name: 'Enfeite: Vela' }).focus()
  await page.keyboard.press('ArrowDown')
  const shelf2 = page.getByRole('list', { name: 'Prateleira 2' })
  await expect(shelf2.getByRole('button', { name: 'Enfeite: Vela' })).toBeVisible()
  await page.reload()
  await expect(shelf2.getByRole('button', { name: 'Enfeite: Vela' })).toBeVisible()
  await shelf2.getByRole('button', { name: 'Enfeite: Vela' }).focus()
  await page.keyboard.press('ArrowUp')
  await expect(shelf.getByRole('button', { name: 'Enfeite: Vela' })).toBeVisible()
  await shelf.getByRole('button', { name: 'Enfeite: Vela' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Tirar da estante' }).click()
  await expect(shelf.getByRole('button', { name: 'Enfeite: Vela' })).toHaveCount(0)

  // madeira e abrir o livro
  await page.getByRole('button', { name: 'Ferramentas da estante' }).click()
  await page.getByLabel('Madeira').selectOption('escura')
  await page.keyboard.press('Escape')
  await expect(page.locator('.shelf-case.wood-escura')).toBeVisible()
  await shelf.getByRole('button', { name: 'Primeiro lido', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Primeiro lido' })).toBeVisible()
  await page.getByRole('tab', { name: 'Na estante' }).click()
  await expect(page.getByRole('group', { name: 'Posição na estante' }).getByRole('button', { name: 'Deitado' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('group', { name: 'Letra do título' }).getByRole('button', { name: 'Romana' }).click()
  await expect(page.getByRole('group', { name: 'Letra do título' }).getByRole('button', { name: 'Romana' })).toHaveAttribute('aria-pressed', 'true')
  // a cor da lombada pela paleta fica guardada no livro
  const pal = page.getByRole('group', { name: 'Cor da lombada de Primeiro lido' })
  await pal.getByRole('button', { name: 'Lombada #2f5b36' }).click()
  await expect(pal.getByRole('button', { name: 'Lombada #2f5b36' })).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await page.getByRole('tab', { name: 'Na estante' }).click()
  await expect(page.getByRole('group', { name: 'Cor da lombada de Primeiro lido' }).getByRole('button', { name: 'Lombada #2f5b36' })).toHaveAttribute('aria-pressed', 'true')
})

test('Livros: visualizações, colunas da tabela e meta que conta livros lidos', async ({ page }) => {
  await newBook(page, 'Livro A', 'lido')
  await newBook(page, 'Livro B', 'lendo')
  await page.goto('/biblioteca/livros')
  await expect(page.getByRole('button', { name: /Lidos/ })).toContainText('1')
  await page.getByRole('button', { name: /Quero ler/ }).click()
  await expect(page.getByText('Nada aqui com este filtro')).toBeVisible()
  await page.getByRole('button', { name: /Todos os livros/ }).click()

  // Livro: capa dura; a fitinha só no que está lendo
  await page.getByRole('tab', { name: 'Livro', exact: true }).click()
  const hard = page.getByRole('list', { name: 'Livros de capa dura' })
  await expect(hard.getByRole('button', { name: 'Abrir Livro B' })).toBeVisible()
  await expect(hard.locator('.hc-rib')).toHaveCount(1)
  await expect(hard.getByRole('listitem').filter({ hasText: 'Livro B' }).locator('.hc-rib')).toHaveCount(1)

  await page.getByRole('tab', { name: 'Planilha' }).click()
  await page.getByRole('button', { name: 'Propriedades' }).click()
  await page.getByRole('checkbox', { name: 'Editora' }).check()
  await expect(page.getByRole('columnheader', { name: 'Editora' })).toBeVisible()

  await page.getByRole('tab', { name: 'Kanban' }).click()
  await page.getByRole('region', { name: 'Lendo' }).getByRole('button', { name: /^Status de Livro B/ }).click()
  await page.getByRole('menuitemradio', { name: 'Lido' }).click()
  await expect(page.getByRole('region', { name: 'Lido' }).getByRole('button', { name: 'Livro B', exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Lidos por ano' }).click()
  const year = new Date().getFullYear().toString()
  await expect(page.getByRole('region', { name: `Lidos em ${year}` }).getByText('2 livros lidos')).toBeVisible()

  // meta que conta sozinha
  await page.goto('/metas-e-projetos')
  await page.getByRole('button', { name: 'Nova meta' }).first().click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Meta', { exact: true }).fill('Ler 12 livros')
  await d.getByRole('radio', { name: 'Conta sozinho' }).click()
  await d.getByLabel('O que conta').selectOption('livros')
  await d.getByLabel('Meta (número)').fill('12')
  await d.getByLabel('Unidade').fill('livros')
  await d.getByRole('button', { name: 'Criar meta' }).click()
  await expect(page.getByText('2 de 12 livros').first()).toBeVisible()
})
