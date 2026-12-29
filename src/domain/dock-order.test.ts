import { expect, it } from 'vitest'
import { DOCK_IDS, dockOrder, dockSpots } from './dock-order'

it('a ordem guardada vale, sem repetidos, e o que faltar entra no fim', () => {
  expect(dockOrder(undefined)).toEqual([...DOCK_IDS])
  expect(dockOrder(['captura', 'x', 'captura', 'vela'])).toEqual(['captura', 'vela', 'musica', 'escrever', 'gasto'])
})
it('a vela numa ponta fica solta; no meio entra na cápsula', () => {
  const top = dockSpots([...DOCK_IDS], true)
  expect([top.spots.captura, top.spots.musica, top.spots.vela, top.height, top.loose]).toEqual([0, 9.75, 13.35, 13, true])
  const mid = dockSpots(['musica', 'vela', 'escrever', 'gasto', 'captura'], true)
  expect([mid.spots.vela, mid.height, mid.loose, mid.base]).toEqual([9.75, 16.25, false, 0])
  const low = dockSpots(['musica', 'escrever', 'gasto', 'captura', 'vela'], true)
  expect([low.spots.vela, low.spots.captura, low.height]).toEqual([0, 4.225, 13])
  // sem a vela (escondida na página inicial) a coluna desce
  expect(dockSpots(['musica', 'escrever', 'gasto', 'captura', 'vela'], false).spots.captura).toBe(0)
})
