/** Conversão entre camelCase (TypeScript) e snake_case (PostgreSQL), só no 1º nível. */
const snake = (k: string) => k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)
const camel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())

export const toSnake = (o: object): Record<string, unknown> =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [snake(k), v]))
export const toCamel = (o: object): Record<string, unknown> =>
  Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'user_id').map(([k, v]) => [camel(k), v]))
