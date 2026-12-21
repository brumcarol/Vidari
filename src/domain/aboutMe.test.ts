import { describe, expect, it } from 'vitest'
import { colorAxes, colorDistance, compareWithSeason, faceShapeFrom, fitScore, heightBand, lengthOf, linesFrom, proportions, scaleFrom, seasonOf, shapeFromMeasures, shapeFromMirror, SEASON_KEYS, COLOR_ITEMS } from './aboutMe'
import { SEASONS } from '@/features/visual/content/seasons'

describe('coloração', () => {
  it('sem respostas não diz estação', () => {
    expect(colorAxes({})).toEqual({ t: 0, c: 0, d: 0 })
    expect(seasonOf(colorAxes({}))).toBeNull()
  })
  it('tudo quente e suave dá outono', () => {
    const a = colorAxes({ sol: 'a', veias: 'a', branco: 'a', contraste: 'a', metal: 'a', temperatura: 'a', intensidade: 'a', brancos: 'a', escuros: 'a' })
    expect(a.t).toBeGreaterThan(0.8)
    expect(seasonOf(a)).toBe('outono-quente')
  })
  it('tudo frio e vivo dá inverno frio', () => {
    expect(seasonOf({ t: -0.9, c: 0.5, d: 0.2 })).toBe('inverno-frio')
    expect(seasonOf({ t: -0.9, c: -0.3, d: -0.2 })).toBe('verao-frio')
    expect(seasonOf({ t: 0.9, c: 0.4, d: -0.3 })).toBe('primavera-quente')
  })
  it('profundidade e intensidade decidem quando são o eixo mais forte', () => {
    expect(seasonOf({ t: 0.2, c: 0, d: -0.8 })).toBe('primavera-clara')
    expect(seasonOf({ t: -0.2, c: 0, d: -0.8 })).toBe('verao-claro')
    expect(seasonOf({ t: 0.2, c: 0, d: 0.8 })).toBe('outono-escuro')
    expect(seasonOf({ t: -0.2, c: 0, d: 0.8 })).toBe('inverno-escuro')
    expect(seasonOf({ t: 0.1, c: 0.8, d: 0 })).toBe('primavera-viva')
    expect(seasonOf({ t: -0.1, c: 0.8, d: 0 })).toBe('inverno-vivo')
    expect(seasonOf({ t: 0.1, c: -0.8, d: 0 })).toBe('outono-suave')
    expect(seasonOf({ t: -0.1, c: -0.8, d: 0 })).toBe('verao-suave')
  })
  it('"não vejo diferença" não conta', () => {
    expect(colorAxes({ metal: 'igual', temperatura: 'igual' })).toEqual({ t: 0, c: 0, d: 0 })
  })
  it('as 12 estações têm paleta completa e cores válidas', () => {
    for (const k of SEASON_KEYS) {
      const s = SEASONS[k]
      expect(s.best).toHaveLength(16)
      expect(s.neutrals).toHaveLength(4)
      expect(s.makeup).toHaveLength(4)
      for (const c of [...s.best, ...s.neutrals, ...s.makeup, ...s.careful]) expect(c).toMatch(/^#[0-9a-f]{6}$/)
    }
    expect(COLOR_ITEMS).toHaveLength(11)
  })
  it('compara as cores dela com a estação', () => {
    expect(colorDistance('#ffffff', '#ffffff')).toBe(0)
    const s = { best: ['#a3785a', '#7a8b5c'], neutrals: ['#efe3d0'] }
    const r = compareWithSeason(['#A3785B', '#1e90ff'], s)
    expect(r.keep).toEqual(['#a3785b'])
    expect(r.careful).toEqual(['#1e90ff'])
    expect(r.start).toEqual(['#7a8b5c'])
  })
})

describe('meu corpo', () => {
  it('formatos pelas medidas', () => {
    expect(shapeFromMeasures({ ombros: 100, busto: 96, cintura: 70, quadril: 100 })).toBe('ampulheta')
    expect(shapeFromMeasures({ ombros: 92, cintura: 72, quadril: 104 })).toBe('triangulo')
    expect(shapeFromMeasures({ ombros: 110, cintura: 78, quadril: 96 })).toBe('triangulo-invertido')
    expect(shapeFromMeasures({ ombros: 98, cintura: 85, quadril: 99 })).toBe('retangulo')
    expect(shapeFromMeasures({ busto: 100, cintura: 98, quadril: 104 })).toBe('oval')
    expect(shapeFromMeasures({ cintura: 70 })).toBeNull()
  })
  it('formatos pelo espelho', () => {
    expect(shapeFromMirror({ largura: 'iguais', cintura: 'marcada' })).toBe('ampulheta')
    expect(shapeFromMirror({ largura: 'quadril', cintura: 'pouco' })).toBe('triangulo')
    expect(shapeFromMirror({ largura: 'iguais', cintura: 'nada', meio: 'sim' })).toBe('oval')
    expect(shapeFromMirror({ largura: 'iguais' })).toBeNull()
  })
  it('proporções e comprimento', () => {
    const p = proportions({ ombros: 100, cintura: 70, quadril: 100, altura: 165, entrepernas: 78 })
    expect(p.larguras).toBe(0.5)
    expect(p.cintura).toBeGreaterThan(0.8)
    expect(p.comprimento).not.toBeNull()
    expect(proportions({}).larguras).toBeNull()
    expect(lengthOf({ altura: 160, entrepernas: 78 })).toBe('pernas')
    expect(lengthOf({ altura: 160, entrepernas: 68 })).toBe('tronco')
    expect(lengthOf({ altura: 160, entrepernas: 72 })).toBe('iguais')
  })
})

describe('Meu rosto', () => {
  it('precisa do comprimento e do maxilar', () => {
    expect(faceShapeFrom({})).toBeNull()
    expect(faceShapeFrom({ comprimento: 'longo' })).toBeNull()
  })
  it('lê os 6 formatos', () => {
    expect(faceShapeFrom({ comprimento: 'um-pouco', maxilar: 'fino', largo: 'testa' })).toBe('coracao')
    expect(faceShapeFrom({ comprimento: 'um-pouco', maxilar: 'fino', largo: 'macas' })).toBe('diamante')
    expect(faceShapeFrom({ comprimento: 'longo', maxilar: 'angular' })).toBe('longo')
    expect(faceShapeFrom({ comprimento: 'parecido', maxilar: 'angular' })).toBe('quadrado')
    expect(faceShapeFrom({ comprimento: 'parecido', maxilar: 'suave' })).toBe('redondo')
    expect(faceShapeFrom({ comprimento: 'um-pouco', maxilar: 'suave' })).toBe('oval')
  })
})

describe('Escala e linhas', () => {
  it('altura em faixas', () => {
    expect(heightBand(155)).toBe('baixa')
    expect(heightBand(165)).toBe('media')
    expect(heightBand(172)).toBe('alta')
    expect(heightBand(undefined)).toBeUndefined()
  })
  it('escala pela soma de altura, pulso e traços', () => {
    expect(scaleFrom({ pulso: 'fino' })).toBeNull()
    expect(scaleFrom({ altura: 'baixa', pulso: 'fino', tracos: 'medios' })).toBe('delicada')
    expect(scaleFrom({ pulso: 'medio', tracos: 'medios' })).toBe('media')
    expect(scaleFrom({ altura: 'alta', pulso: 'largo', tracos: 'medios' })).toBe('marcante')
    expect(scaleFrom({ altura: 'alta', pulso: 'fino', tracos: 'marcantes' })).toBe('media')
  })
  it('linhas pelo rosto e pelos ombros', () => {
    expect(linesFrom({})).toBeNull()
    expect(linesFrom({ rosto: 'retas' })).toBe('retas')
    expect(linesFrom({ rosto: 'retas', ombros: 'retos' })).toBe('retas')
    expect(linesFrom({ rosto: 'curvas', ombros: 'retos' })).toBe('mistas')
    expect(linesFrom({ rosto: 'curvas', ombros: 'arredondados' })).toBe('curvas')
  })
})

describe('Provador', () => {
  it('conta sim, meio e não', () => {
    expect(fitScore({ a: 'sim', b: 'mais-ou-menos', c: 'nao', d: undefined })).toEqual({ yes: 1.5, of: 3, no: 1 })
  })
})
