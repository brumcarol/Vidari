import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import type { NoteBlock, StudyGroup, StudyNote, StudyTopic } from './entities'
import { binderEntries, childPages, insertSubpage, joinPages, movePage, normalizeDepths, pageAncestors, pageDepth, sectionsToPages, splitPages, subtreeEnd, withDepth, blocksToPlain, countryTemplate, currentLevel, excerpt, hasContent, seedRows, stableId, statusPatch, topicPath, topicStats, type NotePage } from './studies'
import { CONTINENTS, flagOf, PERSONAL_CATEGORIES } from './studies-catalog'

const now = '2026-12-17T10:00:00Z'
const withDates = <T extends object>(r: T) => ({ ...r, createdAt: now, updatedAt: now })

describe('Estudos: estrutura inicial', () => {
  const { groups, topics } = seedRows('user-1')
  it('tem os 4 idiomas, as 11 categorias, História e Arte e os continentes', () => {
    expect(groups.filter((g) => g.kind === 'idioma').map((g) => g.name)).toEqual(['Inglês', 'Espanhol', 'Italiano', 'Francês'])
    expect(groups.filter((g) => g.area === 'pessoais')).toHaveLength(11)
    expect(groups.filter((g) => g.area === 'curiosidades').map((g) => g.name)).toEqual(['História', 'Arte'])
    expect(topics.filter((t) => t.area === 'curiosidades').map((t) => t.title)).toEqual(['Novo tópico 1', 'Novo tópico 2', 'Novo tópico 1', 'Novo tópico 2'])
    expect(groups.filter((g) => g.kind === 'continente')).toHaveLength(8)
  })
  it('os países da lista dela, por continente, com bandeira', () => {
    expect(CONTINENTS.map((c) => [c.name, c.countries.length])).toEqual([
      ['América do Norte', 3],
      ['América Central', 7],
      ['Caribe', 13],
      ['América do Sul', 12],
      ['Europa', 43],
      ['África', 54],
      ['Ásia', 47],
      ['Oceania', 14],
    ])
    expect(topics.filter((t) => t.kind === 'pais')).toHaveLength(193)
    expect(flagOf('BR')).toBe('🇧🇷')
    const japao = topics.find((t) => t.title === 'Japão')!
    expect(japao.info).toMatchObject({ flag: '🇯🇵', iso: 'JP' })
    // E2: capital, idiomas, moeda e população começam vazios
    expect(japao.info.capital).toBeUndefined()
    const isos = CONTINENTS.flatMap((c) => c.countries.map((x) => x.iso))
    expect(new Set(isos).size).toBe(isos.length)
  })
  it('os níveis de cada idioma, com o Phrasal verbs só no Inglês', () => {
    const en = groups.find((g) => g.name === 'Inglês')!
    const fr = groups.find((g) => g.name === 'Francês')!
    const titles = (lang: typeof en) => topics.filter((t) => groups.find((g) => g.id === t.groupId)?.parentId === lang.id).map((t) => t.title)
    expect(titles(en)).toContain('Phrasal verbs')
    expect(titles(fr)).toContain('Verbos pronominais e locuções verbais')
    expect(titles(fr)).not.toContain('Phrasal verbs')
    expect(titles(en)).toHaveLength(titles(fr).length)
    expect(topics.filter((t) => t.title === 'Alfabeto' && t.level === 'A1')).toHaveLength(4)
  })
  it('os repetidos foram juntados (E5)', () => {
    const neuro = PERSONAL_CATEGORIES.find((c) => c.key === 'neurociencia')!.topics
    expect(neuro).toContain('Cérebro e hábitos')
    expect(neuro).not.toContain('Hábitos e cérebro')
    expect(neuro).not.toContain('Tomada de decisão')
    const fin = PERSONAL_CATEGORIES.find((c) => c.key === 'financas')!.topics
    expect(fin).toContain('Tipos de investimentos')
    expect(fin).not.toContain('Investimentos')
    for (const c of PERSONAL_CATEGORIES) expect(new Set(c.topics).size).toBe(c.topics.length)
  })
  it('ids fixos, válidos e diferentes para cada pessoa', () => {
    const ids = [...groups, ...topics].map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const i of ids.slice(0, 50)) expect(z.string().uuid().safeParse(i).success).toBe(true)
    expect(seedRows('user-1').topics[0]!.id).toBe(topics[0]!.id)
    expect(seedRows('user-2').topics[0]!.id).not.toBe(topics[0]!.id)
    expect(stableId('a')).not.toBe(stableId('b'))
    // todos os campos preenchidos (o envio em lote precisa das mesmas colunas em todas as linhas)
    const keys = Object.keys(topics[0]!).sort().join()
    expect(topics.every((t) => Object.keys(t).sort().join() === keys)).toBe(true)
  })
})

describe('Estudos: status e progresso', () => {
  const base = withDates(seedRows('u').topics[0]!) as StudyTopic
  it('as datas acompanham o status', () => {
    expect(statusPatch(base, 'em_andamento', '2026-12-17')).toEqual({ status: 'em_andamento', startedOn: '2026-12-17' })
    expect(statusPatch({ startedOn: '2026-12-01', completedOn: null }, 'concluido', '2026-12-17')).toEqual({ status: 'concluido', completedOn: '2026-12-17' })
    expect(statusPatch({ startedOn: '2026-12-01', completedOn: '2026-12-10' }, 'em_andamento', '2026-12-17')).toEqual({ status: 'em_andamento', completedOn: null })
    expect(statusPatch({ startedOn: '2026-12-01', completedOn: '2026-12-10' }, 'revisado', '2026-12-17')).toEqual({ status: 'revisado', reviewed: true })
  })
  it('conta os principais (sem os subtópicos)', () => {
    const ts: StudyTopic[] = [
      { ...base, id: 'a', status: 'concluido', studied: true },
      { ...base, id: 'b', status: 'em_andamento' },
      { ...base, id: 'c', status: 'revisado', reviewed: true },
      { ...base, id: 'd', parentId: 'a', status: 'concluido' },
      { ...base, id: 'e' },
    ]
    expect(topicStats(ts)).toMatchObject({ total: 4, started: 3, doing: 1, done: 2, reviewed: 1, studied: 1, pct: 50 })
  })
  it('nível atual: o escolhido, ou o mais alto começado', () => {
    const lang = withDates(seedRows('u').groups[0]!) as StudyGroup
    expect(currentLevel(lang, [])).toBeNull()
    expect(currentLevel(lang, [{ ...base, level: 'A2', status: 'ja_iniciei' }, { ...base, level: 'A1', status: 'concluido' }])).toBe('A2')
    expect(currentLevel({ ...lang, meta: { level: 'B1' } }, [])).toBe('B1')
  })
})

describe('Estudos: caderno e Fichário', () => {
  const b = (type: NoteBlock['type'], text: string, extra: Partial<NoteBlock> = {}): NoteBlock => ({ id: Math.random().toString(36), type, text, ...extra })
  it('texto puro, trecho e “tem conteúdo”', () => {
    const blocks = [b('h1', 'Título'), b('p', 'Primeiro parágrafo'), b('todo', 'Fazer exercício', { checked: true }), b('link', 'Site', { url: 'https://exemplo.org' })]
    expect(blocksToPlain(blocks)).toBe('Título\nPrimeiro parágrafo\nFazer exercício\nSite https://exemplo.org')
    expect(excerpt(blocks)).toBe('Primeiro parágrafo · Fazer exercício · Site')
    expect(hasContent(countryTemplate())).toBe(false)
    expect(hasContent([...countryTemplate(), b('p', 'Tóquio')])).toBe(true)
    expect(hasContent([b('divider', '')])).toBe(false)
  })
  it('o Fichário junta os cadernos escritos, com o caminho de origem, sem cópia', () => {
    const { groups: g0, topics: t0 } = seedRows('u')
    const groups = g0.map(withDates) as StudyGroup[]
    const topics = t0.map(withDates) as StudyTopic[]
    const alf = topics.find((t) => t.title === 'Alfabeto')!
    const japao = topics.find((t) => t.title === 'Japão')!
    const notes: StudyNote[] = [
      { id: 'n1', topicId: alf.id, blocks: [b('p', 'A, B, C')], plain: 'A, B, C', createdAt: now, updatedAt: '2026-12-17T11:00:00Z' },
      { id: 'n2', topicId: japao.id, blocks: countryTemplate(), plain: '', createdAt: now, updatedAt: '2026-12-17T12:00:00Z' },
    ]
    const e = binderEntries(groups, topics, notes)
    expect(e).toHaveLength(1)
    expect(e[0]!.note).toBe(notes[0])
    expect(e[0]!.path.map((c) => c.label)).toEqual(['Idiomas', 'Inglês', 'A1', 'Vocabulário básico'])
    expect(topicPath(japao, groups, topics).map((c) => c.label)).toEqual(['Países', 'Ásia'])
  })
})

describe('páginas do caderno', () => {
  it('dá nome à única página (antes ficava “Página 1”)', () => {
    const blocks: NoteBlock[] = [{ id: 'a', type: 'p', text: 'oi' }]
    const pages = splitPages(blocks).map((p) => ({ ...p, title: 'Vogais' }))
    const back = splitPages(joinPages(pages))
    expect(back.map((p) => p.title)).toEqual(['Vogais'])
    expect(back[0]!.blocks.map((b) => b.text)).toEqual(['oi'])
  })
  it('sem nome novo, uma página só continua sem marcador', () => {
    const blocks: NoteBlock[] = [{ id: 'a', type: 'p', text: 'oi' }]
    expect(joinPages(splitPages(blocks))).toEqual(blocks)
  })
})

describe('país: seções viram páginas', () => {
  it('o modelo novo já vem em páginas, sem nada escrito', () => {
    const pages = splitPages(countryTemplate())
    expect(pages.length).toBe(8)
    expect(pages[0]!.title).toBe('Geografia, regiões e clima')
    expect(hasContent(countryTemplate())).toBe(false)
  })
  it('o caderno antigo passa para páginas levando o texto de cada seção', () => {
    const old: NoteBlock[] = [{ id: 'h', type: 'h2', text: 'História' }, { id: 'a', type: 'p', text: 'Colônia (exemplo)' }, { id: 'g', type: 'h2', text: 'Gastronomia' }, { id: 'b', type: 'p', text: '' }]
    const pages = splitPages(sectionsToPages(old))
    expect(pages.map((p) => p.title)).toEqual(['História', 'Gastronomia'])
    expect(pages[0]!.blocks.map((b) => b.text)).toEqual(['Colônia (exemplo)'])
    expect(pages[1]!.blocks.length).toBe(1)
  })
  it('texto antes da primeira seção vai para “Geral”; com páginas, não mexe', () => {
    const old: NoteBlock[] = [{ id: 'x', type: 'p', text: 'Nota solta' }, { id: 'h', type: 'h2', text: 'História' }]
    expect(splitPages(sectionsToPages(old)).map((p) => p.title)).toEqual(['Geral', 'História'])
    const paged = countryTemplate()
    expect(sectionsToPages(paged)).toBe(paged)
  })
})

describe('páginas dentro de páginas', () => {
  const pg = (id: string, indent = 0): NotePage => ({ id, title: id, blocks: [{ id: `${id}-t`, type: 'p', text: id }], marker: { id, type: 'sheet', text: id, ...(indent ? { indent } : {}) } })
  const shape = (ps: NotePage[]) => ps.map((p) => `${p.id}:${pageDepth(p)}`).join(' ')
  it('acha as de dentro, o fim e o caminho', () => {
    const ps = [pg('a'), pg('b', 1), pg('c', 2), pg('d', 1), pg('e')]
    expect(subtreeEnd(ps, 0)).toBe(4)
    expect(childPages(ps, 0)).toEqual([1, 3])
    expect(pageAncestors(ps, 2)).toEqual([0, 1])
  })
  it('move uma página com as de dentro para dentro de outra', () => {
    const ps = [pg('a'), pg('b'), pg('c', 1), pg('d')]
    const r = movePage(ps, 1, 3, 'inside')
    expect(shape(r.pages)).toBe('a:0 d:0 b:1 c:2')
    expect(r.at).toBe(2)
  })
  it('move para antes de outra, no mesmo nível dela', () => {
    const ps = [pg('a'), pg('b', 1), pg('c')]
    expect(shape(movePage(ps, 2, 1, 'before').pages)).toBe('a:0 c:1 b:1')
  })
  it('não deixa a página entrar nela mesma e arruma os níveis', () => {
    const ps = [pg('a'), pg('b', 1)]
    expect(movePage(ps, 0, 1, 'inside').pages).toBe(ps)
    expect(shape(normalizeDepths([pg('a', 2), pg('b', 3)]))).toBe('a:0 b:1')
  })
  it('subpágina nova entra depois das que já estão dentro', () => {
    const ps = [pg('a'), pg('b', 1), pg('c')]
    const r = insertSubpage(ps, 0, pg('n'))
    expect(shape(r.pages)).toBe('a:0 b:1 n:1 c:0')
    // e o nível vai para o marcador, que o caderno salva
    expect(joinPages(r.pages).find((b) => b.id === 'n')?.indent).toBe(1)
  })
  it('a primeira página sem marcador ganha um ao mudar de nível', () => {
    const p: NotePage = { id: 'p0', title: 'Página 1', blocks: [], marker: null }
    const w = withDepth(p, 1)
    expect(w.marker?.type).toBe('sheet')
    expect(w.marker?.indent).toBe(1)
    expect(w.id).not.toBe('p0')
  })
})
