import { beforeEach, expect, test } from 'vitest'
import { isStalePart, markRetry, mayRetry } from './recover'

beforeEach(() => sessionStorage.clear())

test('reconhece um pedaço do app que não carregou, e não confunde com outro erro', () => {
  expect(isStalePart(new TypeError('Failed to fetch dynamically imported module: https://x/assets/a.js'))).toBe(true)
  expect(isStalePart(new Error('Unable to preload CSS for /assets/a.css'))).toBe(true)
  expect(isStalePart(new TypeError('Importing a module script failed.'))).toBe(true)
  expect(isStalePart(new TypeError("Cannot read properties of undefined (reading 'map')"))).toBe(false)
})

test('tenta sozinho só uma vez a cada 2 minutos', () => {
  expect(mayRetry(1_000_000)).toBe(true)
  markRetry(1_000_000)
  expect(mayRetry(1_060_000)).toBe(false)
  expect(mayRetry(1_130_000)).toBe(true)
})
