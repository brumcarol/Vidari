/** Um número do dia (sempre o mesmo no mesmo dia): para a sugestão de hoje mudar só de um dia para o outro. */
export function dayIndex(today: string, n: number) {
  let h = 0
  for (const c of today) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h % n
}
